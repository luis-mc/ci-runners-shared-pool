package repos

import (
	"context"
	"errors"
	"fmt"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/addresses"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"golang.org/x/sync/errgroup"
)

// Config builds a Service.
type Config struct {
	// Addresses are GitHub's addresses for the pages linked to the owner; the
	// zero value takes the github.com defaults.
	Addresses addresses.Set
	Store     Store
	GitHub    GitHub
	Tokens    TokenSource
	Audit     Auditor
	Capacity  Capacity
	// Sizes lists the machines with their pool size, for the size variables
	// such as CRSP_RUNS_ON_LINUX_LARGE (scheduling R5.67); nil writes none.
	Sizes SizeCapacity
	// SizeFloors is the owner's map of size name to floor; nil or empty means
	// the size class table (DefaultSizeFloors).
	SizeFloors func() map[string]SizeFloor
	// Ephemeral says whether the pool can make an ephemeral runner now; nil
	// means unknown and the repository view claims nothing (R5.60).
	Ephemeral EphemeralCapacity
	// Registrar keeps the hidden registrations of the pool runners; nil means
	// none are kept.
	Registrar PoolRegistrar
	// PoolName names the runner group of the pool per organization (R5.21);
	// empty means "crsp".
	PoolName string
	// Fleet removes job runners of a repository that stops being served (CRSP82); nil means none.
	Fleet Fleet
	// Up says which OSes have a machine that is online and accepting jobs; nil
	// turns the hosted fallback off for the whole controller (R5.43).
	Up UpSource
	// FallbackGrace is how long no machine of an OS must have been up before an
	// opted-in repository falls back; 0 means DefaultFallbackGrace.
	FallbackGrace func() time.Duration
	// OverflowLabel is the one cloud label (any provider) an opted-in
	// repository falls back to when its policy names none for the OS; nil or
	// empty means DefaultHostedLabels (CRSP261).
	OverflowLabel func() string
	// OverflowTargets are the owner's enabled priority rules, first first
	// (R5.114, CRSP281); nil or empty means the OverflowLabel rule.
	OverflowTargets func() []OverflowTarget
	// Rate is the price in US dollars of one minute of a target's kind on an OS,
	// the rate savings already keeps (R5.115); false means no rate, so the
	// target's money budget is not enforced. Nil means no rate for any kind.
	Rate func(ctx context.Context, kind, os string) (float64, bool)
	Now  func() time.Time
	// FactsReported says whether every machine that was online has reported its
	// facts since this start; nil means unknown, so only the settle period
	// (CapacitySettle) makes capacity known.
	FactsReported func(ctx context.Context) (bool, error)
	// PublicRepositories reads the setting Public repositories (R5.54); nil
	// means off. A read error refuses a public repository.
	PublicRepositories func(ctx context.Context) (bool, error)
	// RegistrationNeeds counts the runner registrations of each repository that
	// need the person (CRSP837); nil means none.
	RegistrationNeeds RegistrationNeeds
	// OnPoolOn, when set, runs after the pool is turned on for a repository: the
	// routing service scans the default branch and writes the per-job
	// variables (R5.106). Its error never stops the opt-in; the next push or
	// reconcile tries again.
	OnPoolOn func(ctx context.Context, r Repository)
	// OnProgress, when set, is called with the plan after each step and when
	// the plan ends or is stopped (the plan.progress event).
	OnProgress func(Plan)
	// NeedsPool gives the machines and runners the needs of a repository are
	// matched against (R5.119); nil matches against an empty pool.
	NeedsPool NeedsPool
	// ProfileServices reads the services of the profile of a repository (CRSP651).
	ProfileServices ProfileServices
	// RunsOnPR builds and opens the runs-on pull request (R5.113); nil means
	// the feature is off.
	RunsOnPR RunsOnPullRequests
	// RunsOn keeps the runs-on change mode and the pull request state per
	// repository (CRSP607); nil keeps them in memory.
	RunsOn RunsOnStore
	// RunnerOS says, per lowercase OS, whether the pool has any runner record
	// for it, in any state: an offline, starting or restarting runner counts.
	// An OS that has one never loses its CRSP_RUNS_ON variable (CRSP388). Nil
	// means unknown: only the capacity hold (DeleteHold) guards the delete.
	RunnerOS func(ctx context.Context) (map[string]bool, error)
}

// Service is the pool switch, policy, variables and runs-on check.
type Service struct {
	cfg Config

	mu     sync.Mutex
	admin  map[int64]map[int64]bool // user id -> repository id -> GitHub admin, from the last sync; a missing repository is unknown
	synced map[int64]time.Time
	// syncErr is why the last background sync of a user failed; nil after one that worked (CRSP410).
	syncErr map[int64]error
	syncing map[int64]*syncCall
	etags   map[int64]map[string]string // repository id -> workflow path -> etag
	cache   map[int64]map[string][]byte // repository id -> workflow path -> content

	fb fallbackState

	actions map[int64]actionsEntry // repository id -> last Actions settings read (CRSP607)

	needsMem *memNeeds    // needs records when the Store keeps none
	turnOn   TurnOnPlacer // LOOK433: the runners Turn on sets up; nil plans none
	layers   layerDeps    // CRSP522: the layer adder and the setting Layers from job needs
	layerSt  layerStates  // CRSP657: the last layer states read from the machines, for list rows

	started time.Time
	absent  map[string]absence // repository/variable -> when its OS capacity was first and last seen absent

	stopMu  sync.Mutex
	stops   map[string]bool // plan id -> a stop was asked while it applies
	running map[string]bool // plan id -> ApplyPlan is running it in this process
}

// New returns a Service.
func New(cfg Config) *Service {
	if cfg.Now == nil {
		cfg.Now = time.Now
	}
	if cfg.Addresses == (addresses.Set{}) {
		cfg.Addresses = addresses.Defaults()
	}
	return &Service{cfg: cfg, admin: map[int64]map[int64]bool{}, synced: map[int64]time.Time{}, syncErr: map[int64]error{}, syncing: map[int64]*syncCall{},
		etags: map[int64]map[string]string{}, cache: map[int64]map[string][]byte{}, stops: map[string]bool{}, running: map[string]bool{}, fb: newFallbackState(), started: cfg.Now(), absent: map[string]absence{}}
}

// absence is a run of syncs that all saw an OS without capacity.
type absence struct{ first, last time.Time }

// SetRunnerOS sets who says which operating systems have a runner record. The
// wiring calls it once the runners service exists.
func (s *Service) SetRunnerOS(f func(ctx context.Context) (map[string]bool, error)) {
	s.cfg.RunnerOS = f
}

// SetRegistrar sets who keeps the registrations of the pool runners. The
// wiring calls it once the runners service exists.
func (s *Service) SetRegistrar(r PoolRegistrar) { s.cfg.Registrar = r }

// EphemeralCapacity says whether an ephemeral pool ceiling slot exists on an
// online machine. (*runners.Service).EphemeralCapacity implements it.
type EphemeralCapacity interface {
	EphemeralCapacity(ctx context.Context) (bool, error)
}

// SetEphemeral sets who answers whether the pool has ephemeral capacity. The
// wiring calls it once the runners service exists.
func (s *Service) SetEphemeral(e EphemeralCapacity) { s.cfg.Ephemeral = e }

// HasEphemeralCapacity reports whether the pool can make an ephemeral runner
// now. known is false when no source is wired or it failed.
func (s *Service) HasEphemeralCapacity(ctx context.Context) (has, known bool) {
	if s.cfg.Ephemeral == nil {
		return false, false
	}
	ok, err := s.cfg.Ephemeral.EphemeralCapacity(ctx)
	if err != nil {
		return false, false
	}
	return ok, true
}

// ErrNotAdmin: the user lacks the GitHub admin permission on the repository.
type ErrNotAdmin struct{ Repo string }

func (e *ErrNotAdmin) Error() string {
	return fmt.Sprintf("you do not have admin rights on %s in GitHub", e.Repo)
}

// Is lets errors.Is(err, auth.ErrForbidden) match.
func (e *ErrNotAdmin) Is(target error) bool { return target == auth.ErrForbidden }

// syncOnce lists the installations and repositories the App can reach and keeps
// them in the store. It reads them with the App's own key (an installation
// token), so it needs no personal sign-in and survives a restart (R5.17,
// R5.18). When the user's GitHub token is still in memory it also refreshes
// the user's admin flags; without it the flags stay as they were and the
// admin check (requireGitHubAdmin) still reads the permission fresh. A failed
// App call is returned as it is, so the page shows the real reason.
func (s *Service) syncOnce(ctx context.Context, p auth.Principal) error {
	if err := auth.Require(p, auth.RoleViewer); err != nil {
		return err
	}
	bg := github.Background(ctx)
	ins, err := s.cfg.GitHub.ListAppInstallations(bg)
	if err != nil {
		return err
	}
	for _, in := range ins {
		if err := s.cfg.Store.UpsertInstallation(ctx, toInstallation(in)); err != nil {
			return err
		}
		if in.Suspended {
			continue
		}
		repos, err := s.cfg.GitHub.ListAppRepositories(bg, in.ID)
		if err != nil {
			return err
		}
		for _, r := range repos {
			if err := s.cfg.Store.UpsertRepository(ctx, toRepository(r, in.ID)); err != nil {
				return err
			}
		}
	}
	flags, ok := s.userAdminFlags(ctx, p)
	if !ok {
		flags = s.appAdminFlags(ctx, p, ins)
	}
	s.mu.Lock()
	if flags != nil {
		s.admin[p.UserID] = flags
	}
	s.synced[p.UserID] = s.cfg.Now()
	s.mu.Unlock()
	return nil
}

// userAdminFlags reads which repositories the user administers, with the
// user's own token. ok is false when the token is gone or GitHub refuses: the
// list does not depend on it, and the caller asks the App instead.
func (s *Service) userAdminFlags(ctx context.Context, p auth.Principal) (flags map[int64]bool, ok bool) {
	tok, err := s.cfg.Tokens.GitHubToken(p.UserID)
	if err != nil {
		return nil, false
	}
	ins, err := s.cfg.GitHub.ListUserInstallations(ctx, tok)
	if err != nil {
		return nil, false
	}
	flags = map[int64]bool{}
	for _, in := range ins {
		repos, err := s.cfg.GitHub.ListInstallationRepositories(ctx, tok, in.ID)
		if err != nil {
			return nil, false
		}
		for _, r := range repos {
			flags[r.ID] = r.Admin
		}
	}
	return flags, true
}

// appAdminFlags reads the user's admin rights with the App, the way
// requireGitHubAdmin does when the user's token is gone (OPS15): the owner of
// a user-account installation is admin, any other repository is asked with
// CollaboratorPermission. A repository whose answer is not a clear yes or no
// (a GitHub error) is left out of the map: its flag is unknown, never false.
func (s *Service) appAdminFlags(ctx context.Context, p auth.Principal, ins []github.Installation) map[int64]bool {
	if p.Login == "" {
		return nil
	}
	flags := map[int64]bool{}
	var mu sync.Mutex
	// One GitHub question per repository, a few at a time: asked one after the other, an organisation with many
	// repositories kept the first page load waiting for minutes (CRSP410).
	var g errgroup.Group
	g.SetLimit(adminFlagWorkers)
	for _, in := range ins {
		if in.Suspended {
			continue
		}
		repos, err := s.cfg.Store.ListRepositories(ctx, ListFilter{InstallationID: in.ID})
		if err != nil {
			continue
		}
		ownsAccount := in.AccountType != "Organization" && strings.EqualFold(in.AccountLogin, p.Login)
		for _, r := range repos {
			if ownsAccount {
				mu.Lock()
				flags[r.ID] = true
				mu.Unlock()
				continue
			}
			g.Go(func() error {
				perm, err := s.cfg.GitHub.CollaboratorPermission(ctx, in.ID, r.Owner, r.Name, p.Login)
				mu.Lock()
				defer mu.Unlock()
				switch {
				case err == nil:
					flags[r.ID] = strings.EqualFold(perm, "admin")
				case errors.Is(err, github.ErrNotFound):
					flags[r.ID] = false
				}
				return nil
			})
		}
	}
	_ = g.Wait()
	return flags
}

// adminFlagWorkers is how many permission questions go to GitHub at once.
const adminFlagWorkers = 8

// syncCall is one sync in flight for a user; callers that arrive meanwhile wait for it instead of asking GitHub again.
type syncCall struct {
	done chan struct{}
	err  error
}

// Sync refreshes the user's listing from GitHub and waits for it. One sync runs per user at a time: a second caller
// shares the first one's answer, so the page's several calls (repositories, installations) cost GitHub one pass.
func (s *Service) Sync(ctx context.Context, p auth.Principal) error {
	c := s.startSync(ctx, p)
	select {
	case <-c.done:
		return c.err
	case <-ctx.Done():
		return ctx.Err()
	}
}

// startSync returns the sync in flight for the user, starting one when none runs. The sync is registered before this
// returns, so SyncRunning is true from the moment a caller has asked for it (a background start used to register
// inside its goroutine, and a reader right after could see no sync at all).
func (s *Service) startSync(ctx context.Context, p auth.Principal) *syncCall {
	s.mu.Lock()
	defer s.mu.Unlock()
	if c, running := s.syncing[p.UserID]; running {
		return c
	}
	c := &syncCall{done: make(chan struct{})}
	s.syncing[p.UserID] = c
	go func() {
		// The sync does not stop when the first caller's page is closed: the others wait on it too.
		bg, cancel := context.WithTimeout(context.WithoutCancel(ctx), syncTimeout)
		defer cancel()
		err := s.syncOnce(bg, p)
		s.mu.Lock()
		c.err = err
		if err == nil {
			delete(s.syncErr, p.UserID)
		} else {
			s.syncErr[p.UserID] = err
		}
		delete(s.syncing, p.UserID)
		s.mu.Unlock()
		close(c.done)
	}()
	return c
}

// syncTimeout bounds one sync with GitHub, however many pages wait on it.
const syncTimeout = 2 * time.Minute

// SyncInBackground starts a refresh and returns at once: a page that already has stored rows shows them first and
// the refreshed rows come with the next read (CRSP410, owner decision: stored data may be shown only while it is
// under a minute old, otherwise the stored part is shown first and the refresh runs beside it).
func (s *Service) SyncInBackground(ctx context.Context, p auth.Principal) {
	s.startSync(ctx, p)
}

// SyncRunning says whether a refresh from GitHub runs now for any user.
func (s *Service) SyncRunning() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.syncing) > 0
}

// SyncError is why the last refresh of the user's listing failed, nil when it worked or none ran yet.
func (s *Service) SyncError(userID int64) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.syncErr[userID]
}

// HasStored says whether the store already holds at least one repository to show.
func (s *Service) HasStored(ctx context.Context) bool {
	rs, err := s.cfg.Store.ListRepositories(ctx, ListFilter{Limit: 1})
	return err == nil && len(rs) > 0
}

// LastSync is when the user's listing was last refreshed from GitHub.
func (s *Service) LastSync(userID int64) time.Time {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.synced[userID]
}

func toInstallation(i github.Installation) Installation {
	return Installation{ID: i.ID, AccountLogin: i.AccountLogin, AccountType: i.AccountType,
		Selection: i.RepositorySelection, Permissions: i.Permissions, Suspended: i.Suspended}
}

func toRepository(r github.Repository, installationID int64) Repository {
	return Repository{ID: r.ID, InstallationID: installationID, FullName: r.FullName, Owner: r.Owner, Name: r.Name,
		Visibility: r.Visibility, DefaultBranch: r.DefaultBranch, Archived: r.Archived}
}

// missingFor names what an installation lacks. The organization runner
// permission only exists on an organization account, so a personal account is
// never asked for it (R5.24, R5.86).
func missingFor(i Installation) []string {
	var out []string
	for _, n := range github.MissingPermissions(i.Permissions) {
		if n == orgPermission && i.AccountType != "Organization" {
			continue
		}
		out = append(out, n)
	}
	return out
}

// Installations lists the stored installations with the permissions they lack
// (R5.17, R5.24).
type InstallationView struct {
	Installation
	MissingPermissions []string
}

// Installations returns the known installations and what each lacks.
func (s *Service) Installations(ctx context.Context, p auth.Principal) ([]InstallationView, error) {
	if err := auth.Require(p, auth.RoleViewer); err != nil {
		return nil, err
	}
	ins, err := s.cfg.Store.ListInstallations(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]InstallationView, 0, len(ins))
	for _, i := range ins {
		out = append(out, InstallationView{Installation: i, MissingPermissions: missingFor(i)})
	}
	return out, nil
}

// RepositoryView is a repository with its policy, variables and the user's
// GitHub admin flag.
type RepositoryView struct {
	Repository
	Policy      Policy
	Variables   []ManagedVariable
	UserIsAdmin bool
	// AdminKnown is false when the flag was not read (no token and the App
	// could not say): the page must not claim the user lacks admin rights (OPS15).
	AdminKnown     bool
	FindingsFail   int
	FindingsWarn   int
	VariablesDrift bool
	// Routing is where the repository's jobs go now and why (R5.44).
	Routing Routing
	// EphemeralCapacity is false when the repository's jobs go to ephemeral
	// runners only and the pool cannot make one, so its jobs would wait. Nil
	// while the pool is off for the repository or the answer is unknown (R5.60).
	EphemeralCapacity *bool
	// Problem is a fault the owner can fix, or nil (R5.56).
	Problem *Problem
	// NeedsStatus is whether the repository's jobs have runners: the status
	// of its needs (R5.119).
	NeedsStatus string
	// NeedsWhy is why the repository is not ready, or nil (OPS99).
	NeedsWhy *NeedsWhy
	// RunsOnChange is how the runs-on change reaches the repository: pr or
	// copy (CRSP607).
	RunsOnChange string
	// ActionsSettings is the last read of the repository's Actions settings;
	// nil when none was read yet (a list never asks GitHub).
	ActionsSettings *ActionsSettings
	// RunsOnPR is the runs-on pull request crsp opened, nil before one.
	RunsOnPR *RunsOnPRState
}

func (s *Service) view(ctx context.Context, p auth.Principal, r Repository) (RepositoryView, error) {
	return s.viewWith(ctx, p, r, false)
}

// viewWith is view; with fresh the Actions settings are read from GitHub when
// the cached answer is old (one repository's page, not a list).
func (s *Service) viewWith(ctx context.Context, p auth.Principal, r Repository, fresh bool) (RepositoryView, error) {
	v := RepositoryView{Repository: r, Policy: DefaultPolicy(), RunsOnChange: RunsOnChangeCopy}
	ro, err := s.runsOnStore().GetRunsOn(ctx, r.ID)
	if err != nil {
		return v, err
	}
	if ro.Mode == RunsOnChangePR {
		v.RunsOnChange = RunsOnChangePR
	}
	v.RunsOnPR = ro.PR
	v.ActionsSettings = s.ActionsSettingsOf(ctx, r, fresh)
	if pol, err := s.cfg.Store.GetPolicy(ctx, r.ID); err == nil {
		v.Policy = pol
	} else if !errors.Is(err, auth.ErrNotFound) {
		return v, err
	}
	vars, err := s.cfg.Store.ListManagedVariables(ctx, r.ID)
	if err != nil {
		return v, err
	}
	v.Variables = vars
	for _, mv := range vars {
		if mv.Status != VarOK {
			v.VariablesDrift = true
		}
	}
	fs, _, err := s.cfg.Store.ListFindings(ctx, r.ID)
	if err != nil {
		return v, err
	}
	for _, f := range fs {
		if f.Severity() == SeverityFail {
			v.FindingsFail++
		} else {
			v.FindingsWarn++
		}
	}
	if rt, err := s.routing(ctx, r, v.Policy); err == nil {
		v.Routing = rt
	}
	if r.PoolOn && v.Policy.EphemeralOnly(r.Visibility) {
		if has, known := s.HasEphemeralCapacity(ctx); known {
			v.EphemeralCapacity = &has
		}
	}
	v.Problem = s.problemOf(ctx, r)
	v.NeedsStatus, v.NeedsWhy = s.NeedsSummary(ctx, r)
	s.mu.Lock()
	v.UserIsAdmin, v.AdminKnown = s.admin[p.UserID][r.ID]
	s.mu.Unlock()
	return v, nil
}

// List returns one page of repositories from the store, after the last full
// name in f.AfterName. The listing was filled by Sync; the page's age is
// LastSync (R6.11).
func (s *Service) List(ctx context.Context, p auth.Principal, f ListFilter) ([]RepositoryView, error) {
	if err := auth.Require(p, auth.RoleViewer); err != nil {
		return nil, err
	}
	rs, err := s.cfg.Store.ListRepositories(ctx, f)
	if err != nil {
		return nil, err
	}
	out := make([]RepositoryView, 0, len(rs))
	for _, r := range rs {
		v, err := s.view(ctx, p, r)
		if err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, nil
}

// Get returns one repository view.
func (s *Service) Get(ctx context.Context, p auth.Principal, id int64) (RepositoryView, error) {
	if err := auth.Require(p, auth.RoleViewer); err != nil {
		return RepositoryView{}, err
	}
	r, err := s.cfg.Store.GetRepository(ctx, id)
	if err != nil {
		return RepositoryView{}, err
	}
	return s.viewWith(ctx, p, r, true)
}

// requireGitHubAdmin reads the user's GitHub admin permission fresh, at the
// moment of the change (R5.19). With the user's own token it asks GitHub as the
// user; when that token is gone it asks as the App for the user's permission,
// which answers the same question. GitHub errors fail closed.
func (s *Service) requireGitHubAdmin(ctx context.Context, p auth.Principal, r Repository) error {
	if err := auth.Require(p, auth.RoleAdmin); err != nil {
		return err
	}
	if p.Source == "controller" {
		return nil
	}
	if tok, err := s.cfg.Tokens.GitHubToken(p.UserID); err == nil {
		ok, err := s.cfg.GitHub.UserCanAdmin(ctx, tok, r.Owner, r.Name)
		if err != nil {
			if errors.Is(err, github.ErrNotFound) || errors.Is(err, github.ErrForbidden) {
				return &ErrNotAdmin{Repo: r.FullName}
			}
			return err
		}
		if !ok {
			return &ErrNotAdmin{Repo: r.FullName}
		}
		return nil
	} else if !errors.Is(err, auth.ErrGitHubSessionExpired) {
		return err
	}
	perm, err := s.cfg.GitHub.CollaboratorPermission(ctx, r.InstallationID, r.Owner, r.Name, p.Login)
	if err != nil {
		if errors.Is(err, github.ErrNotFound) {
			return &ErrNotAdmin{Repo: r.FullName}
		}
		return err
	}
	if !strings.EqualFold(perm, "admin") {
		return &ErrNotAdmin{Repo: r.FullName}
	}
	return nil
}

// UpdatePolicy changes a repository's policy (R5.25 to R5.27). It needs the
// product role admin or owner and the GitHub admin permission, read fresh.
// Fork pull requests on ask for ConfirmForkRisk. Turning them off, or leaving
// them off, makes sure the repository's fork approval setting holds outside
// contributors' runs (R5.26). When the pool is on, the variables are
// rewritten and the runs-on check runs again.
func (s *Service) UpdatePolicy(ctx context.Context, p auth.Principal, id int64, u PolicyUpdate) (Policy, error) {
	r, err := s.cfg.Store.GetRepository(ctx, id)
	if err != nil {
		return Policy{}, err
	}
	if err := s.requireGitHubAdmin(ctx, p, r); err != nil {
		return Policy{}, err
	}
	old, err := s.policyOrDefault(ctx, id)
	if err != nil {
		return Policy{}, err
	}
	np, err := u.Apply(old)
	if err != nil {
		return Policy{}, err
	}
	if np.HostedFallback && r.Visibility == "public" {
		return Policy{}, auth.Invalid("%s is a public repository; the hosted fallback is for private repositories only, so a public one never runs on GitHub-hosted runners", r.FullName)
	}
	np.UpdatedAt, np.UpdatedBy = s.cfg.Now(), p.Login
	if r.PoolOn && !np.AllowForkPRs {
		if err := s.guardForks(ctx, r); err != nil {
			return Policy{}, err
		}
	}
	if err := s.cfg.Store.UpsertPolicy(ctx, id, np); err != nil {
		return Policy{}, err
	}
	s.cfg.Audit.Audit(ctx, p, "policy.changed", "repository", r.FullName, describePolicy(old, np))
	if !np.HostedFallback && s.dropFallback(id) {
		// Turned off while on fallback: the switch back is logged like any
		// other (R5.43); syncVariables below writes the crsp labels at once.
		s.cfg.Audit.Audit(ctx, p, "fallback.ended", "repository", r.FullName, "fallback was turned off for this repository")
	}
	if r.PoolOn {
		if err := s.syncVariables(ctx, p, r, np); err != nil {
			return np, err
		}
		_ = s.CheckRunsOn(ctx, id)
	}
	return np, nil
}

func (s *Service) policyOrDefault(ctx context.Context, id int64) (Policy, error) {
	pol, err := s.cfg.Store.GetPolicy(ctx, id)
	if errors.Is(err, auth.ErrNotFound) {
		return DefaultPolicy(), nil
	}
	return pol, err
}

// guardForks sets the fork approval setting on a public repository so that
// every outside contributor's run waits for approval (R5.26, guard one). The
// job-started hook is guard two.
func (s *Service) guardForks(ctx context.Context, r Repository) error {
	if r.Visibility != "public" {
		return nil
	}
	return s.cfg.GitHub.SetForkApproval(ctx, r.InstallationID, r.Owner, r.Name, github.ForkApprovalAllOutside)
}

func describePolicy(a, b Policy) string {
	var d []string
	if a.Priority != b.Priority {
		d = append(d, fmt.Sprintf("priority %d to %d", a.Priority, b.Priority))
	}
	if a.MaxParallelJobs != b.MaxParallelJobs {
		d = append(d, fmt.Sprintf("parallel %d to %d", a.MaxParallelJobs, b.MaxParallelJobs))
	}
	if a.AllowForkPRs != b.AllowForkPRs {
		d = append(d, fmt.Sprintf("fork pull requests %t to %t", a.AllowForkPRs, b.AllowForkPRs))
	}
	if strings.Join(a.Labels, ",") != strings.Join(b.Labels, ",") {
		d = append(d, "labels "+strings.Join(b.Labels, ","))
	}
	if strings.Join(a.RunnerGroups, ",") != strings.Join(b.RunnerGroups, ",") {
		d = append(d, "runner groups "+strings.Join(b.RunnerGroups, ","))
	}
	if strings.Join(a.ExtraPackages, ",") != strings.Join(b.ExtraPackages, ",") {
		d = append(d, "extra packages "+strings.Join(b.ExtraPackages, ","))
	}
	if a.HostedFallback != b.HostedFallback {
		d = append(d, fmt.Sprintf("hosted fallback %t to %t", a.HostedFallback, b.HostedFallback))
	}
	if a.FallbackCapMinutes != b.FallbackCapMinutes {
		d = append(d, fmt.Sprintf("fallback cap %d to %d minutes", a.FallbackCapMinutes, b.FallbackCapMinutes))
	}
	if fmt.Sprint(a.HostedLabels) != fmt.Sprint(b.HostedLabels) {
		d = append(d, fmt.Sprintf("hosted labels %v", b.HostedLabels))
	}
	if a.JobDatabase != b.JobDatabase {
		d = append(d, fmt.Sprintf("database for each job %t to %t", a.JobDatabase, b.JobDatabase))
	}
	if a.RunnerKinds != b.RunnerKinds {
		k := b.RunnerKinds
		if k == "" {
			k = RunnerKindsDefault
		}
		d = append(d, "runner kinds "+k)
	}
	if a.BudgetMemoryPct != b.BudgetMemoryPct || a.BudgetCPUPct != b.BudgetCPUPct {
		d = append(d, "budget")
	}
	if len(d) == 0 {
		return "no change"
	}
	return strings.Join(d, "; ")
}
