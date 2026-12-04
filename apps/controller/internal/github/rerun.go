package github

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"time"
)

// ErrRerunNeedsWrite says the App may not restart runs: cancel and re-run
// need the Actions permission at write level.
var ErrRerunNeedsWrite = errors.New("github refused the re-run: the App needs the Actions permission at write level")

func runsBase(owner, repo string) string {
	return "/repos/" + url.PathEscape(owner) + "/" + url.PathEscape(repo) + "/actions/runs"
}

// RecentRun is a run of the last hours with the labels and the start of each of
// its jobs: what the repository service needs to tell a run that waits or failed
// for want of a runner from one that failed on its own (CRSP505).
type RecentRun struct {
	ID         int64
	Workflow   string
	Branch     string
	Status     string
	Conclusion string
	CreatedAt  time.Time
	HTMLURL    string
	Jobs       []RecentJob
}

// RecentJob is one job of a RecentRun.
type RecentJob struct {
	Labels []string
	Status string
	// Ran says a runner took the job: GitHub names the runner of a job that
	// started, and names none for a job that never found one.
	Ran bool
}

// maxRecentRuns bounds the runs whose jobs are read in one call.
const maxRecentRuns = 100

// RecentRuns lists the runs created at or after since that wait to start
// (queued, pending, waiting, requested) or ended without a result a runner
// gave (failure, startup_failure, cancelled), each with its jobs. It writes
// nothing (CRSP505).
func (c *REST) RecentRuns(ctx context.Context, installationID int64, owner, repo string, since time.Time) ([]RecentRun, error) {
	var out []RecentRun
	seen := map[int64]bool{}
	for _, status := range []string{"queued", "pending", "waiting", "requested", "failure", "startup_failure", "cancelled"} {
		r, err := c.installationReq(ctx, installationID, req{path: runsBase(owner, repo),
			query: url.Values{"status": {status}, "created": {">=" + since.UTC().Format(time.RFC3339)}}})
		if err != nil {
			return nil, err
		}
		runs, err := c.listRuns(ctx, r)
		if err != nil {
			return nil, err
		}
		for _, run := range runs {
			if seen[run.ID] || run.CreatedAt.Before(since) || len(out) >= maxRecentRuns {
				continue
			}
			seen[run.ID] = true
			jr, err := c.installationReq(ctx, installationID, req{path: fmt.Sprintf("%s/%d/jobs", runsBase(owner, repo), run.ID)})
			if err != nil {
				return nil, err
			}
			jobs, err := c.listRunJobs(ctx, jr)
			if err != nil {
				return nil, err
			}
			rr := RecentRun{ID: run.ID, Workflow: run.Name, Branch: run.HeadBranch, Status: run.Status,
				Conclusion: run.Conclusion, CreatedAt: run.CreatedAt, HTMLURL: run.HTMLURL}
			for _, j := range jobs {
				rr.Jobs = append(rr.Jobs, RecentJob{Labels: j.Labels, Status: j.Status, Ran: j.RunnerName != ""})
			}
			out = append(out, rr)
		}
	}
	return out, nil
}

// RunStatus reads the status of one run: queued, in_progress, completed and
// the rest GitHub names.
func (c *REST) RunStatus(ctx context.Context, installationID int64, owner, repo string, runID int64) (string, error) {
	r, err := c.installationReq(ctx, installationID, req{path: fmt.Sprintf("%s/%d", runsBase(owner, repo), runID)})
	if err != nil {
		return "", err
	}
	var run struct {
		Status string `json:"status"`
	}
	if _, err := c.do(ctx, r, &run); err != nil {
		return "", err
	}
	return run.Status, nil
}

// RerunWorkflowRun starts a completed run again: POST .../actions/runs/{id}/rerun.
// GitHub answers 403 while the run has not completed yet.
func (c *REST) RerunWorkflowRun(ctx context.Context, installationID int64, owner, repo string, runID int64) error {
	r, err := c.withInstallation(ctx, installationID, req{method: http.MethodPost, write: true,
		path: fmt.Sprintf("%s/%d/rerun", runsBase(owner, repo), runID)})
	if err != nil {
		return err
	}
	_, err = c.do(ctx, r, nil)
	if errors.Is(err, ErrForbidden) {
		return fmt.Errorf("%w: %v", ErrRerunNeedsWrite, err)
	}
	return err
}

// RerunFailedJobs starts the failed jobs of a completed run again, and the jobs
// that depend on them: POST .../actions/runs/{id}/rerun-failed-jobs. It needs
// the optional Actions permission at write level; without it the error is
// ErrRerunNeedsWrite. GitHub answers 403 while the run has not completed yet.
func (c *REST) RerunFailedJobs(ctx context.Context, installationID int64, owner, repo string, runID int64) error {
	r, err := c.withInstallation(ctx, installationID, req{method: http.MethodPost, write: true,
		path: fmt.Sprintf("%s/%d/rerun-failed-jobs", runsBase(owner, repo), runID)})
	if err != nil {
		return err
	}
	_, err = c.do(ctx, r, nil)
	if errors.Is(err, ErrForbidden) {
		return fmt.Errorf("%w: %v", ErrRerunNeedsWrite, err)
	}
	return err
}
