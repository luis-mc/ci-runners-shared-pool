package repos

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// How the runs-on change reaches a repository (Part 4 port, CRSP607).
const (
	// RunsOnChangePR lets crsp open a pull request with the change.
	RunsOnChangePR = "pr"
	// RunsOnChangeCopy shows the change to copy by hand. The default.
	RunsOnChangeCopy = "copy"
)

// States of the runs-on pull request.
const (
	PRStateOpened = "opened"
	PRStateMerged = "merged"
	PRStateClosed = "closed"
)

// Ids of the phases of the runs-on pull request, in order (the contract's
// RunsOnPullRequestPhase). Reading the workflows comes before the branch and
// has no id: a repository whose workflows cannot be read fails the open call.
const (
	PhaseBranch = "branch" // the branch exists
	PhaseCommit = "commit" // the runs-on lines are changed on it
	PhaseOpen   = "open"   // the pull request is open
	PhaseMerge  = "merge"  // the pull request is merged
)

// RunsOnPRPhase is one phase of the pull request.
type RunsOnPRPhase struct {
	ID      string
	Done    bool
	Message string
}

// RunsOnPRState is the pull request crsp opened on a repository.
type RunsOnPRState struct {
	State  string
	Number int
	URL    string
	Phases []RunsOnPRPhase
}

// RunsOnSettings is what is kept per repository for the runs-on change.
type RunsOnSettings struct {
	// Mode is RunsOnChangePR or RunsOnChangeCopy.
	Mode string
	// Chosen is true once somebody chose; false means the default holds.
	Chosen bool
	// PR is the pull request crsp opened, nil before one.
	PR        *RunsOnPRState
	UpdatedAt time.Time
}

// RunsOnStore keeps RunsOnSettings per repository id. A repository with no row
// has the default (copy, not chosen, no pull request).
type RunsOnStore interface {
	GetRunsOn(ctx context.Context, repoID int64) (RunsOnSettings, error)
	PutRunsOn(ctx context.Context, repoID int64, s RunsOnSettings) error
	// OpenRunsOnPRs lists the ids of the repositories whose pull request is open.
	OpenRunsOnPRs(ctx context.Context) ([]int64, error)
}

// SetRunsOnStore sets where the runs-on change settings live. The wiring calls
// it once; without it they live in memory.
func (s *Service) SetRunsOnStore(st RunsOnStore) { s.cfg.RunsOn = st }

func (s *Service) runsOnStore() RunsOnStore {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.cfg.RunsOn == nil {
		// The repository store keeps them with the rest of the repository
		// state; a store that cannot gets a memory copy.
		if rs, ok := s.cfg.Store.(RunsOnStore); ok {
			s.cfg.RunsOn = rs
		} else {
			s.cfg.RunsOn = &memRunsOn{m: map[int64]RunsOnSettings{}}
		}
	}
	return s.cfg.RunsOn
}

type memRunsOn struct {
	mu sync.Mutex
	m  map[int64]RunsOnSettings
}

func (m *memRunsOn) GetRunsOn(_ context.Context, id int64) (RunsOnSettings, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.m[id], nil
}

func (m *memRunsOn) PutRunsOn(_ context.Context, id int64, s RunsOnSettings) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.m[id] = s
	return nil
}

func (m *memRunsOn) OpenRunsOnPRs(_ context.Context) ([]int64, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []int64
	for id, s := range m.m {
		if s.PR != nil && s.PR.State == PRStateOpened {
			out = append(out, id)
		}
	}
	return out, nil
}

// RunsOnMode is the mode of a repository: the stored one, copy by default.
func (s *Service) RunsOnMode(ctx context.Context, repoID int64) (string, error) {
	st, err := s.runsOnStore().GetRunsOn(ctx, repoID)
	if err != nil {
		return "", err
	}
	if st.Mode == RunsOnChangePR {
		return RunsOnChangePR, nil
	}
	return RunsOnChangeCopy, nil
}

// SetRunsOnChange chooses how the runs-on change reaches a repository. Any
// admin of the repository may; the owner role is not needed. One audit row.
func (s *Service) SetRunsOnChange(ctx context.Context, p auth.Principal, repoID int64, mode string) (RepositoryView, error) {
	if mode != RunsOnChangePR && mode != RunsOnChangeCopy {
		return RepositoryView{}, auth.Invalid("the runs-on change is pr or copy")
	}
	r, err := s.cfg.Store.GetRepository(ctx, repoID)
	if err != nil {
		return RepositoryView{}, err
	}
	if err := s.requireGitHubAdmin(ctx, p, r); err != nil {
		return RepositoryView{}, err
	}
	st, err := s.runsOnStore().GetRunsOn(ctx, repoID)
	if err != nil {
		return RepositoryView{}, err
	}
	was := st.Mode
	if was == "" {
		was = RunsOnChangeCopy
	}
	st.Mode, st.Chosen, st.UpdatedAt = mode, true, s.cfg.Now()
	if err := s.runsOnStore().PutRunsOn(ctx, repoID, st); err != nil {
		return RepositoryView{}, err
	}
	s.cfg.Audit.Audit(ctx, p, "repository.runs_on_change", "repository", r.FullName,
		fmt.Sprintf("the runs-on change reaches %s by %s (was %s)", r.FullName, modeWords(mode), modeWords(was)))
	return s.view(ctx, p, r)
}

func modeWords(mode string) string {
	if mode == RunsOnChangePR {
		return "a pull request"
	}
	return "copying it by hand"
}

// Actions settings (Part 4 port): what the repository's Actions settings say
// about self-hosted runners.
const (
	ActionsOK         = "ok"
	ActionsNotAllowed = "not_allowed"
	ActionsCannotRead = "cannot_read"
)

// ActionsSettings is the answer.
type ActionsSettings struct {
	State             string
	SelfHostedAllowed bool
	// MissingPermission is the GitHub permission that blocks the read.
	MissingPermission string
	// OrgPolicy is what the organization's own policy says about the
	// repository: OrgAllowed, OrgBlocked or OrgGroupNotGranted. Empty for a
	// personal account and when the organization's policy could not be read
	// (CRSP614).
	OrgPolicy string
	// Organization and GroupName name the organization and its pool runner
	// group when OrgPolicy is set.
	Organization string
	GroupName    string
}

// Organization policy answers (CRSP614).
const (
	OrgAllowed         = "allowed"
	OrgBlocked         = "blocked"
	OrgGroupNotGranted = "group_not_granted"
)

// actionsTTL is how long an answer is kept: the setting changes rarely and the
// page reads it often.
const actionsTTL = 5 * time.Minute

type actionsEntry struct {
	at  time.Time
	val ActionsSettings
}

// readActions asks GitHub with the App's existing permissions (Administration
// read is held by the App since R5.23); no new permission is asked for. A
// refused read is cannot_read and names the permission, never an error: the
// page still opens.
func (s *Service) readActions(ctx context.Context, r Repository) ActionsSettings {
	rd, ok := s.cfg.GitHub.(github.ActionsPermissionsReader)
	if !ok {
		return ActionsSettings{State: ActionsCannotRead, MissingPermission: "administration"}
	}
	perm, err := rd.GetActionsPermissions(github.Background(ctx), r.InstallationID, r.Owner, r.Name)
	if err != nil {
		if github.IsForbiddenOrMissing(err) {
			return ActionsSettings{State: ActionsCannotRead, MissingPermission: "administration"}
		}
		return ActionsSettings{State: ActionsCannotRead}
	}
	// With Actions off no job runs, self-hosted or not. Every allowed-actions
	// policy still lets a self-hosted runner take a job.
	if !perm.Enabled {
		return ActionsSettings{State: ActionsNotAllowed}
	}
	out := ActionsSettings{State: ActionsOK, SelfHostedAllowed: true}
	s.readOrgPolicy(ctx, r, &out)
	return out
}

// readOrgPolicy adds what the organization says to an Actions answer for an
// organization repository (CRSP614): whether the organization lets the
// repository use GitHub Actions at all, and whether the pool's runner group is
// open to it. It reads with the App's existing permissions and says nothing
// when a read is refused or the owner is a personal account.
func (s *Service) readOrgPolicy(ctx context.Context, r Repository, a *ActionsSettings) {
	in, err := s.installation(ctx, r.InstallationID)
	if err != nil || in.AccountType != "Organization" {
		return
	}
	rd, ok := s.cfg.GitHub.(github.OrgActionsPolicyReader)
	if !ok {
		return
	}
	bg := github.Background(ctx)
	pol, err := rd.GetOrgActionsPolicy(bg, r.InstallationID, in.AccountLogin)
	if err != nil {
		return
	}
	a.Organization, a.GroupName = in.AccountLogin, s.groupName()
	if !pol.Allows(r.ID) {
		a.OrgPolicy, a.State, a.SelfHostedAllowed = OrgBlocked, ActionsNotAllowed, false
		return
	}
	a.OrgPolicy = OrgAllowed
	// Only a repository on the pool needs the group; crsp opens it when the
	// pool is turned on. A group that does not exist yet is made then.
	if !r.PoolOn {
		return
	}
	groups, err := s.cfg.GitHub.ListRunnerGroups(bg, r.InstallationID, in.AccountLogin)
	if err != nil {
		return
	}
	for _, g := range groups {
		if !strings.EqualFold(g.Name, a.GroupName) {
			continue
		}
		granted := g.Visibility == "all"
		if g.Visibility == github.VisibilitySelected {
			ids, err := s.cfg.GitHub.ListRunnerGroupRepositories(bg, r.InstallationID, in.AccountLogin, g.ID)
			if err != nil {
				return
			}
			for _, id := range ids {
				granted = granted || id == r.ID
			}
		}
		if !granted {
			a.OrgPolicy, a.State, a.SelfHostedAllowed = OrgGroupNotGranted, ActionsNotAllowed, false
		}
		return
	}
}

// ActionsSettingsOf returns the Actions settings of a repository. With fresh
// false it returns only what is cached (nil when nothing is); with fresh true
// it reads GitHub when the cache is older than actionsTTL.
func (s *Service) ActionsSettingsOf(ctx context.Context, r Repository, fresh bool) *ActionsSettings {
	s.mu.Lock()
	e, ok := s.actions[r.ID]
	s.mu.Unlock()
	if ok && (!fresh || s.cfg.Now().Sub(e.at) < actionsTTL) {
		v := e.val
		return &v
	}
	if !fresh {
		return nil
	}
	v := s.readActions(ctx, r)
	// A transient failure is not cached: the next read asks again.
	if v.State != ActionsCannotRead || v.MissingPermission != "" {
		s.mu.Lock()
		if s.actions == nil {
			s.actions = map[int64]actionsEntry{}
		}
		s.actions[r.ID] = actionsEntry{at: s.cfg.Now(), val: v}
		s.mu.Unlock()
	}
	return &v
}

// phasesFor builds the phases of a pull request in a state.
func phasesFor(state string) []RunsOnPRPhase {
	merged := state == PRStateMerged
	return []RunsOnPRPhase{
		{ID: PhaseBranch, Done: true},
		{ID: PhaseCommit, Done: true},
		{ID: PhaseOpen, Done: true},
		{ID: PhaseMerge, Done: merged, Message: closedMessage(state)},
	}
}

func closedMessage(state string) string {
	if state == PRStateClosed {
		return "The pull request was closed without a merge."
	}
	return ""
}

// recordPROpened keeps a pull request that was just opened or found.
func (s *Service) recordPROpened(ctx context.Context, r Repository, number int, url string) error {
	st, err := s.runsOnStore().GetRunsOn(ctx, r.ID)
	if err != nil {
		return err
	}
	if st.PR != nil && st.PR.Number == number && st.PR.State != PRStateOpened {
		return nil // a finished pull request is not reopened by a repeat call
	}
	st.PR = &RunsOnPRState{State: PRStateOpened, Number: number, URL: url, Phases: phasesFor(PRStateOpened)}
	st.UpdatedAt = s.cfg.Now()
	return s.runsOnStore().PutRunsOn(ctx, r.ID, st)
}

// PullRequestEvent applies a pull_request webhook to the stored state: closed
// with merged is merged, closed without is closed. A pull request that is not
// the one crsp opened is ignored.
func (s *Service) PullRequestEvent(ctx context.Context, ev github.PullRequestEvent) error {
	r, ok, err := s.byFullName(ctx, ev.Repository)
	if err != nil || !ok {
		return err
	}
	st, err := s.runsOnStore().GetRunsOn(ctx, r.ID)
	if err != nil {
		return err
	}
	if st.PR == nil || st.PR.Number != ev.Number {
		return nil
	}
	switch {
	case ev.Closed && ev.Merged:
		return s.setPRState(ctx, r, st, PRStateMerged)
	case ev.Closed:
		return s.setPRState(ctx, r, st, PRStateClosed)
	case st.PR.State != PRStateOpened: // reopened
		return s.setPRState(ctx, r, st, PRStateOpened)
	}
	return nil
}

func (s *Service) setPRState(ctx context.Context, r Repository, st RunsOnSettings, state string) error {
	if st.PR.State == state {
		return nil
	}
	st.PR.State, st.PR.Phases = state, phasesFor(state)
	st.UpdatedAt = s.cfg.Now()
	if err := s.runsOnStore().PutRunsOn(ctx, r.ID, st); err != nil {
		return err
	}
	s.cfg.Audit.Audit(ctx, System, "runs_on_pr."+state, "repository", r.FullName,
		fmt.Sprintf("pull request #%d is %s", st.PR.Number, state))
	if state == PRStateMerged || state == PRStateClosed {
		// The workflow files changed (or crsp's PR was dropped): the stored needs are
		// stale now, so read them again at once instead of waiting for Scan (CRSP709).
		// A failed read is stored with the record and shown on the page; the state
		// change above stands.
		_ = s.ScanNeeds(ctx, r.ID)
	}
	return nil
}

func (s *Service) byFullName(ctx context.Context, full string) (Repository, bool, error) {
	rs, err := s.cfg.Store.ListRepositories(ctx, ListFilter{Query: full})
	if err != nil {
		return Repository{}, false, err
	}
	for _, r := range rs {
		if strings.EqualFold(r.FullName, full) {
			return r, true, nil
		}
	}
	return Repository{}, false, nil
}

// PollRunsOnPRs is the fallback for a missed webhook (the owner may not have
// added the pull_request event): it reads each open runs-on pull request from
// GitHub and applies what it says. A read that fails leaves the state as it is.
func (s *Service) PollRunsOnPRs(ctx context.Context) error {
	rd, ok := s.cfg.GitHub.(github.PullRequestReader)
	if !ok {
		return nil
	}
	ids, err := s.runsOnStore().OpenRunsOnPRs(ctx)
	if err != nil {
		return err
	}
	var errs []error
	for _, id := range ids {
		r, err := s.cfg.Store.GetRepository(ctx, id)
		if err != nil {
			continue
		}
		st, err := s.runsOnStore().GetRunsOn(ctx, id)
		if err != nil || st.PR == nil || st.PR.State != PRStateOpened {
			continue
		}
		info, err := rd.GetPullRequest(github.Background(ctx), r.InstallationID, r.Owner, r.Name, st.PR.Number)
		if err != nil {
			if errors.Is(err, github.ErrRateLimited) {
				return err
			}
			errs = append(errs, fmt.Errorf("%s: %w", r.FullName, err))
			continue
		}
		switch {
		case info.State == "closed" && info.Merged:
			err = s.setPRState(ctx, r, st, PRStateMerged)
		case info.State == "closed":
			err = s.setPRState(ctx, r, st, PRStateClosed)
		}
		if err != nil {
			errs = append(errs, err)
		}
	}
	return errors.Join(errs...)
}
