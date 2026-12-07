package repos

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/routing"
)

// RunsOnPullRequests is the routing service as this package needs it: the
// patch of a repository, and the one pull request that applies it.
// (*routing.Service) implements it.
type RunsOnPullRequests interface {
	PatchFor(ctx context.Context, r routing.Repo) (routing.Patch, error)
	OpenPR(ctx context.Context, r routing.Repo) (routing.PRResult, error)
}

// SetRunsOnPullRequests sets who builds and opens the runs-on pull request.
// The wiring calls it once the routing service exists; nil leaves the feature
// off.
func (s *Service) SetRunsOnPullRequests(r RunsOnPullRequests) { s.cfg.RunsOnPR = r }

// ErrRunsOnPRUnavailable: no routing service is wired in this build.
var ErrRunsOnPRUnavailable = errors.New("the runs-on pull request is not available in this build")

// States of a preview and of a result.
const (
	PRPreviewChange = "change"
	PRNothing       = "nothing_to_change"
	// PRNeedsMode: the repository is in copy mode, so crsp opens no pull
	// request until somebody chooses the pull request. It is not a refusal of
	// the person (CRSP707); the old not_owned answer is never sent again.
	PRNeedsMode      = "needs_mode"
	PRError          = "error"
	PROpened         = "opened"
	PRExisting       = "existing"
	auditRunsOnPR    = "runs_on_pr.opened"
	auditRunsOnPRHad = "runs_on_pr.existing"
)

// NeedsModeMessage is the words of a repository in copy mode that was asked to
// open the pull request (CRSP707).
const NeedsModeMessage = "This repository is set to show the change to copy by hand. Choose the pull request first."

// RunsOnPRFile is one workflow file the pull request changes.
type RunsOnPRFile struct {
	Path    string
	Changes int
	Diff    string
}

// RunsOnPRPreview is what the pull request of one repository would change.
type RunsOnPRPreview struct {
	RepositoryID int64
	FullName     string
	State        string
	Files        []RunsOnPRFile
	Diff         string
	Skipped      []string
	Message      string
	// Mode is how the change reaches the repository: RunsOnChangePR or
	// RunsOnChangeCopy.
	Mode string
}

// RunsOnPRResult is what opening the pull request of one repository did.
type RunsOnPRResult struct {
	RepositoryID int64
	FullName     string
	State        string
	Number       int
	URL          string
	Message      string
	// PR is the stored state of the pull request, nil when none.
	PR *RunsOnPRState
}

// ErrNeedsPermission says the App lacks optional permissions the call needs
// (contents: write and pull_requests: write for the runs-on pull request). The
// grant says which steps give them; it is asked on first use, never shown as
// missing in App health.
type ErrNeedsPermission struct {
	Permissions []string
	Grant       GrantView
}

func (e *ErrNeedsPermission) Error() string {
	return "the GitHub App needs the optional permission " + strings.Join(e.Permissions, ", ")
}

// requireOptional returns an *ErrNeedsPermission when the installation of the
// repository does not hold every optional permission named.
func (s *Service) requireOptional(ctx context.Context, p auth.Principal, r Repository, names []string) error {
	g, err := s.Grant(ctx, p, GrantInput{Needs: names, RepositoryID: r.ID})
	if err != nil {
		return err
	}
	if g.Ready {
		return nil
	}
	return &ErrNeedsPermission{Permissions: g.Missing, Grant: g}
}

// RunsOnPRTarget names one repository, or All opted-in repositories.
type RunsOnPRTarget struct {
	RepositoryID int64
	All          bool
}

func routingRepo(r Repository) routing.Repo {
	return routing.Repo{Installation: r.InstallationID, Owner: r.Owner, Name: r.Name, DefaultBranch: r.DefaultBranch}
}

// runsOnTargets resolves the target to repositories: the one named, or every
// repository whose pool is on and that is not archived.
func (s *Service) runsOnTargets(ctx context.Context, t RunsOnPRTarget) ([]Repository, error) {
	if s.cfg.RunsOnPR == nil {
		return nil, ErrRunsOnPRUnavailable
	}
	if t.All == (t.RepositoryID != 0) {
		return nil, auth.Invalid("name one repository, or ask for all")
	}
	if !t.All {
		r, err := s.cfg.Store.GetRepository(ctx, t.RepositoryID)
		if err != nil {
			return nil, err
		}
		return []Repository{r}, nil
	}
	on := true
	var out []Repository
	after := ""
	for {
		page, err := s.cfg.Store.ListRepositories(ctx, ListFilter{Pool: &on, AfterName: after, Limit: 200})
		if err != nil {
			return nil, err
		}
		for _, r := range page {
			if !r.Archived {
				out = append(out, r)
			}
		}
		if len(page) < 200 {
			return out, nil
		}
		after = page[len(page)-1].FullName
	}
}

// PreviewRunsOnPR shows, for one repository or all opted-in ones, the files
// and the diff of the runs-on change. It writes nothing to GitHub.
func (s *Service) PreviewRunsOnPR(ctx context.Context, p auth.Principal, t RunsOnPRTarget) ([]RunsOnPRPreview, error) {
	if err := auth.Require(p, auth.RoleAdmin); err != nil {
		return nil, err
	}
	rs, err := s.runsOnTargets(ctx, t)
	if err != nil {
		return nil, err
	}
	out := make([]RunsOnPRPreview, 0, len(rs))
	for _, r := range rs {
		mode, err := s.RunsOnMode(ctx, r.ID)
		if err != nil {
			return nil, err
		}
		pv := RunsOnPRPreview{RepositoryID: r.ID, FullName: r.FullName, Files: []RunsOnPRFile{}, Skipped: []string{}, Mode: mode}
		patch, err := s.cfg.RunsOnPR.PatchFor(ctx, routingRepo(r))
		switch {
		case err != nil:
			if !t.All {
				return nil, err
			}
			pv.State, pv.Message = PRError, err.Error()
		case patch.Empty():
			pv.State = PRNothing
			pv.Skipped = append(pv.Skipped, patch.Skipped...)
			pv.Message = patch.DatabaseNote()
		default:
			pv.State, pv.Diff = PRPreviewChange, patch.Diff()
			pv.Skipped = append(pv.Skipped, patch.Skipped...)
			for _, f := range patch.Files {
				one := routing.Patch{Files: []routing.FilePatch{f}}
				pv.Files = append(pv.Files, RunsOnPRFile{Path: f.Path, Changes: len(f.Changes), Diff: one.Diff()})
			}
			pv.Message = joinNotes(patch.DatabaseNote(), s.hostedMessage(ctx, r, patch))
		}
		out = append(out, pv)
	}
	return out, nil
}

// hostedMessage is the text for jobs the patch moves off GitHub-hosted runners
// (CRSP407): they run only on crsp, so it names a pool that is off for the
// repository and a CRSP_RUNS_ON_<OS> variable that is missing.
func (s *Service) hostedMessage(ctx context.Context, r Repository, patch routing.Patch) string {
	msg := patch.HostedNote()
	if msg == "" {
		return ""
	}
	if !r.PoolOn {
		msg += " The pool is off for " + r.FullName + ", so these jobs would wait for ever: turn the pool on first."
	}
	have, err := s.cfg.GitHub.ListVariables(github.Background(ctx), r.InstallationID, r.Owner, r.Name)
	if err != nil {
		return msg + " crsp could not read the repository variables: " + err.Error() + "."
	}
	names := map[string]bool{}
	for _, v := range have {
		names[strings.ToUpper(v.Name)] = true
	}
	var missing []string
	seen := map[string]bool{}
	for _, h := range patch.Hosted {
		n := routing.PoolVarPrefix + strings.ToUpper(h.OS)
		if !names[n] && !seen[n] {
			seen[n] = true
			missing = append(missing, n)
		}
	}
	if len(missing) > 0 {
		msg += " Missing variable: " + strings.Join(missing, ", ") + "."
	}
	return msg
}

// OpenRunsOnPR opens the pull request of one repository or of every opted-in
// repository, after an explicit owner action. An open crsp pull request is
// returned, never a second one. Each pull request writes one audit row. The
// GitHub admin permission is checked per repository at the moment of the call;
// for one repository a refusal is the error, for all it is that row's state.
func (s *Service) OpenRunsOnPR(ctx context.Context, p auth.Principal, t RunsOnPRTarget) ([]RunsOnPRResult, error) {
	if err := auth.Require(p, auth.RoleAdmin); err != nil {
		return nil, err
	}
	rs, err := s.runsOnTargets(ctx, t)
	if err != nil {
		return nil, err
	}
	out := make([]RunsOnPRResult, 0, len(rs))
	granted := map[int64]bool{} // installation id -> holds the optional permissions
	for _, r := range rs {
		res := RunsOnPRResult{RepositoryID: r.ID, FullName: r.FullName}
		if err := s.requireGitHubAdmin(ctx, p, r); err != nil {
			if !t.All {
				return nil, err
			}
			res.State, res.Message = PRError, err.Error()
			out = append(out, res)
			continue
		}
		// Owner decision of 4 Dec 2026: any admin of a repository in pull
		// request mode may open it; no owner name is checked.
		if mode, err := s.RunsOnMode(ctx, r.ID); err != nil {
			return nil, err
		} else if mode != RunsOnChangePR {
			res.State, res.Message = PRNeedsMode, NeedsModeMessage
			out = append(out, res)
			continue
		}
		if !granted[r.InstallationID] {
			if err := s.requireOptional(ctx, p, r, github.PermissionsForRunsOnPR); err != nil {
				return nil, err
			}
			granted[r.InstallationID] = true
		}
		pr, err := s.cfg.RunsOnPR.OpenPR(ctx, routingRepo(r))
		switch {
		case err != nil:
			if !t.All {
				return nil, err
			}
			res.State, res.Message = PRError, err.Error()
		case pr.Empty:
			res.State = PRNothing
		default:
			res.Number, res.URL = pr.Number, pr.URL
			action := auditRunsOnPRHad
			res.State = PRExisting
			if pr.Created {
				action, res.State = auditRunsOnPR, PROpened
			}
			s.cfg.Audit.Audit(ctx, p, action, "repository", r.FullName, fmt.Sprintf("pull request #%d %s", pr.Number, pr.URL))
			if err := s.recordPROpened(ctx, r, pr.Number, pr.URL); err != nil {
				return nil, err
			}
		}
		if st, err := s.runsOnStore().GetRunsOn(ctx, r.ID); err == nil {
			res.PR = st.PR
		}
		out = append(out, res)
	}
	return out, nil
}

// joinNotes joins the non-empty notes of a preview with a blank line.
func joinNotes(notes ...string) string {
	var out []string
	for _, n := range notes {
		if n != "" {
			out = append(out, n)
		}
	}
	return strings.Join(out, "\n\n")
}
