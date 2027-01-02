package github

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// Port P7: re-run with a scope and debug logging, force cancel, and the checks of a commit.
// Every call here uses the installation token; writes need the optional Actions permission at write level.

// RerunOptions are the options of a re-run.
type RerunOptions struct {
	// Debug turns on GitHub's debug logging for the new attempt.
	Debug bool
}

func (o RerunOptions) body() any {
	if !o.Debug {
		return nil
	}
	return map[string]bool{"enable_debug_logging": true}
}

// RerunAllJobs starts every job of a completed run again with options:
// POST .../actions/runs/{id}/rerun.
func (c *REST) RerunAllJobs(ctx context.Context, installationID int64, owner, repo string, runID int64, o RerunOptions) error {
	return c.rerunPost(ctx, installationID, fmt.Sprintf("%s/%d/rerun", runsBase(owner, repo), runID), o)
}

// RerunFailedJobsWith starts the failed jobs again with options:
// POST .../actions/runs/{id}/rerun-failed-jobs.
func (c *REST) RerunFailedJobsWith(ctx context.Context, installationID int64, owner, repo string, runID int64, o RerunOptions) error {
	return c.rerunPost(ctx, installationID, fmt.Sprintf("%s/%d/rerun-failed-jobs", runsBase(owner, repo), runID), o)
}

// RerunJob starts one job again, and the jobs that need it: POST .../actions/jobs/{id}/rerun.
func (c *REST) RerunJob(ctx context.Context, installationID int64, owner, repo string, jobID int64, o RerunOptions) error {
	return c.rerunPost(ctx, installationID, fmt.Sprintf("%s/actions/jobs/%d/rerun", repoPath(owner, repo), jobID), o)
}

func (c *REST) rerunPost(ctx context.Context, installationID int64, path string, o RerunOptions) error {
	r, err := c.withInstallation(ctx, installationID, req{method: http.MethodPost, write: true, path: path, body: o.body()})
	if err != nil {
		return err
	}
	_, err = c.do(ctx, r, nil)
	if errors.Is(err, ErrForbidden) {
		return fmt.Errorf("%w: %v", ErrRerunNeedsWrite, err)
	}
	return err
}

// ForceCancelWorkflowRun cancels a run that does not stop, without waiting for its jobs to clean up:
// POST .../actions/runs/{id}/force-cancel. A run that is already completed answers 409: nothing is left to cancel.
func (c *REST) ForceCancelWorkflowRun(ctx context.Context, installationID int64, owner, repo string, runID int64) error {
	r, err := c.withInstallation(ctx, installationID, req{method: http.MethodPost, write: true,
		path: fmt.Sprintf("%s/%d/force-cancel", runsBase(owner, repo), runID)})
	if err != nil {
		return err
	}
	_, err = c.do(ctx, r, nil)
	var api *APIError
	switch {
	case err == nil:
		return nil
	case errors.As(err, &api) && api.Status == http.StatusConflict:
		return nil
	case errors.Is(err, ErrForbidden):
		return fmt.Errorf("%w: %v", ErrCancelNeedsWrite, err)
	}
	return err
}

// RunAttempt reads the attempt number of a run now (GET .../actions/runs/{id}).
func (c *REST) RunAttempt(ctx context.Context, installationID int64, owner, repo string, runID int64) (int, error) {
	r, err := c.installationReq(ctx, installationID, req{path: fmt.Sprintf("%s/%d", runsBase(owner, repo), runID)})
	if err != nil {
		return 0, err
	}
	var run struct {
		Attempt int `json:"run_attempt"`
	}
	if _, err := c.do(ctx, r, &run); err != nil {
		return 0, err
	}
	return run.Attempt, nil
}

// CommitCheckRun is one check run of a commit.
type CommitCheckRun struct {
	ID          int64
	Name        string
	Status      string // queued, in_progress, completed
	Conclusion  string
	App         string // the app slug, "github-actions" for Actions
	HTMLURL     string
	Title       string // output.title
	Summary     string // output.summary, one line
	StartedAt   time.Time
	CompletedAt time.Time
}

// CommitStatus is one commit status (the older API other services use).
type CommitStatus struct {
	Context     string
	State       string // pending, success, failure, error
	Description string
	TargetURL   string
}

// CommitChecksReader reads what GitHub knows of the checks of a commit.
type CommitChecksReader interface {
	ListCheckRuns(ctx context.Context, installationID int64, owner, repo, sha string) ([]CommitCheckRun, error)
	ListCommitStatuses(ctx context.Context, installationID int64, owner, repo, sha string) ([]CommitStatus, error)
	RequiredChecks(ctx context.Context, installationID int64, owner, repo, branch string) ([]string, error)
	CommitPullRequest(ctx context.Context, installationID int64, owner, repo, sha string) (CommitPR, error)
}

// ListCheckRuns lists every check run of a commit: GET /repos/{o}/{r}/commits/{sha}/check-runs.
// It needs the optional permission checks: read; without it the error is ErrForbidden.
func (c *REST) ListCheckRuns(ctx context.Context, installationID int64, owner, repo, sha string) ([]CommitCheckRun, error) {
	r, err := c.installationReq(ctx, installationID, req{path: fmt.Sprintf("%s/commits/%s/check-runs", repoPath(owner, repo), url.PathEscape(sha)),
		query: url.Values{"filter": {"latest"}, "per_page": {"100"}}})
	if err != nil {
		return nil, err
	}
	var out struct {
		CheckRuns []struct {
			ID          int64     `json:"id"`
			Name        string    `json:"name"`
			Status      string    `json:"status"`
			Conclusion  string    `json:"conclusion"`
			HTMLURL     string    `json:"html_url"`
			StartedAt   time.Time `json:"started_at"`
			CompletedAt time.Time `json:"completed_at"`
			App         struct {
				Slug string `json:"slug"`
			} `json:"app"`
			Output struct {
				Title   string `json:"title"`
				Summary string `json:"summary"`
			} `json:"output"`
		} `json:"check_runs"`
	}
	if _, err := c.do(ctx, r, &out); err != nil {
		return nil, err
	}
	res := make([]CommitCheckRun, 0, len(out.CheckRuns))
	for _, cr := range out.CheckRuns {
		res = append(res, CommitCheckRun{ID: cr.ID, Name: cr.Name, Status: cr.Status, Conclusion: cr.Conclusion, App: cr.App.Slug,
			HTMLURL: cr.HTMLURL, Title: cr.Output.Title, Summary: firstLine(cr.Output.Summary), StartedAt: cr.StartedAt, CompletedAt: cr.CompletedAt})
	}
	return res, nil
}

// ListCommitStatuses lists the newest status of every context of a commit: GET /repos/{o}/{r}/commits/{sha}/status.
// It needs the optional permission statuses: read.
func (c *REST) ListCommitStatuses(ctx context.Context, installationID int64, owner, repo, sha string) ([]CommitStatus, error) {
	r, err := c.installationReq(ctx, installationID, req{path: fmt.Sprintf("%s/commits/%s/status", repoPath(owner, repo), url.PathEscape(sha)),
		query: url.Values{"per_page": {"100"}}})
	if err != nil {
		return nil, err
	}
	var out struct {
		Statuses []struct {
			Context     string `json:"context"`
			State       string `json:"state"`
			Description string `json:"description"`
			TargetURL   string `json:"target_url"`
		} `json:"statuses"`
	}
	if _, err := c.do(ctx, r, &out); err != nil {
		return nil, err
	}
	res := make([]CommitStatus, 0, len(out.Statuses))
	for _, s := range out.Statuses {
		res = append(res, CommitStatus{Context: s.Context, State: s.State, Description: s.Description, TargetURL: s.TargetURL})
	}
	return res, nil
}

// ErrRulesIncomplete is a rule set that requires something no check name stands for (a required workflow).
var ErrRulesIncomplete = errors.New("a rule of the branch cannot be matched to check names")

// RequiredChecks lists the check names a merge into branch needs, from branch protection
// (GET .../branches/{branch}/protection/required_status_checks, optional permission administration: read) and from
// rulesets (GET .../rules/branches/{branch}). A branch without protection answers 404 there: protection requires
// nothing. The list is complete only when the error is nil; with an error it holds what could be read, so a name
// that is missing may still be required. A refusal is ErrForbidden.
func (c *REST) RequiredChecks(ctx context.Context, installationID int64, owner, repo, branch string) ([]string, error) {
	seen := map[string]bool{}
	var res []string
	add := func(n string) {
		if !seen[n] {
			seen[n] = true
			res = append(res, n)
		}
	}
	perr := c.protectionChecks(ctx, installationID, owner, repo, branch, add)
	rerr := c.rulesetChecks(ctx, installationID, owner, repo, branch, add)
	if perr != nil {
		return res, perr
	}
	return res, rerr
}

func (c *REST) protectionChecks(ctx context.Context, installationID int64, owner, repo, branch string, add func(string)) error {
	r, err := c.installationReq(ctx, installationID, req{path: fmt.Sprintf("%s/branches/%s/protection/required_status_checks", repoPath(owner, repo), url.PathEscape(branch))})
	if err != nil {
		return err
	}
	var out struct {
		Contexts []string `json:"contexts"`
		Checks   []struct {
			Context string `json:"context"`
		} `json:"checks"`
	}
	if _, err := c.do(ctx, r, &out); err != nil {
		var api *APIError
		if errors.As(err, &api) && api.Status == http.StatusNotFound {
			return nil
		}
		return err
	}
	for _, n := range out.Contexts {
		add(n)
	}
	for _, ch := range out.Checks {
		add(ch.Context)
	}
	return nil
}

func (c *REST) rulesetChecks(ctx context.Context, installationID int64, owner, repo, branch string, add func(string)) error {
	r, err := c.installationReq(ctx, installationID, req{path: fmt.Sprintf("%s/rules/branches/%s", repoPath(owner, repo), url.PathEscape(branch)),
		query: url.Values{"per_page": {"100"}}})
	if err != nil {
		return err
	}
	var rules []struct {
		Type       string `json:"type"`
		Parameters struct {
			RequiredStatusChecks []struct {
				Context string `json:"context"`
			} `json:"required_status_checks"`
		} `json:"parameters"`
	}
	if _, err := c.do(ctx, r, &rules); err != nil {
		return err
	}
	incomplete := len(rules) == 100 // a second page is not read
	for _, rule := range rules {
		switch rule.Type {
		case "required_status_checks":
			for _, ch := range rule.Parameters.RequiredStatusChecks {
				add(ch.Context)
			}
		case "workflows":
			incomplete = true
		}
	}
	if incomplete {
		return ErrRulesIncomplete
	}
	return nil
}

// CommitPR is the open pull request of a commit, with the commit message.
type CommitPR struct {
	Message   string // first line of the commit message
	Number    int
	Title     string
	URL       string
	Mergeable *bool  // nil when GitHub has not worked it out
	Base      string // the branch the pull request merges into
}

// CommitPullRequest finds the first pull request that holds a commit: GET /repos/{o}/{r}/commits/{sha}/pulls, and
// the commit message from GET .../commits/{sha}. A missing permission leaves the field empty; only the commit read is
// required. The pull request list needs pull_requests: read.
func (c *REST) CommitPullRequest(ctx context.Context, installationID int64, owner, repo, sha string) (CommitPR, error) {
	var res CommitPR
	cr, err := c.installationReq(ctx, installationID, req{path: fmt.Sprintf("%s/commits/%s", repoPath(owner, repo), url.PathEscape(sha))})
	if err != nil {
		return res, err
	}
	var commit struct {
		Commit struct {
			Message string `json:"message"`
		} `json:"commit"`
	}
	if _, err := c.do(ctx, cr, &commit); err != nil {
		return res, err
	}
	res.Message = firstLine(commit.Commit.Message)
	pr, err := c.installationReq(ctx, installationID, req{path: fmt.Sprintf("%s/commits/%s/pulls", repoPath(owner, repo), url.PathEscape(sha))})
	if err != nil {
		return res, err
	}
	var pulls []struct {
		Number  int    `json:"number"`
		Title   string `json:"title"`
		HTMLURL string `json:"html_url"`
		State   string `json:"state"`
		Base    struct {
			Ref string `json:"ref"`
		} `json:"base"`
	}
	if _, err := c.do(ctx, pr, &pulls); err != nil {
		if IsForbiddenOrMissing(err) {
			return res, nil
		}
		return res, err
	}
	for _, p := range pulls {
		if p.State == "open" || res.Number == 0 {
			res.Number, res.Title, res.URL, res.Base = p.Number, p.Title, p.HTMLURL, p.Base.Ref
		}
		if p.State == "open" {
			break
		}
	}
	if res.Number > 0 {
		if info, err := c.getPullMergeable(ctx, installationID, owner, repo, res.Number); err == nil {
			res.Mergeable = info
		}
	}
	return res, nil
}

func (c *REST) getPullMergeable(ctx context.Context, installationID int64, owner, repo string, number int) (*bool, error) {
	r, err := c.installationReq(ctx, installationID, req{path: fmt.Sprintf("%s/pulls/%d", repoPath(owner, repo), number)})
	if err != nil {
		return nil, err
	}
	var out struct {
		Mergeable *bool `json:"mergeable"`
	}
	if _, err := c.do(ctx, r, &out); err != nil {
		return nil, err
	}
	return out.Mergeable, nil
}

func firstLine(s string) string {
	s = strings.TrimSpace(s)
	if i := strings.IndexByte(s, '\n'); i >= 0 {
		s = strings.TrimSpace(s[:i])
	}
	return s
}

var _ CommitChecksReader = (*REST)(nil)
