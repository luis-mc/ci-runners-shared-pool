package github

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
)

// ErrRerunNeedsWrite says the App may not restart runs: cancel and re-run
// need the Actions permission at write level.
var ErrRerunNeedsWrite = errors.New("github refused the re-run: the App needs the Actions permission at write level")

func runsBase(owner, repo string) string {
	return "/repos/" + url.PathEscape(owner) + "/" + url.PathEscape(repo) + "/actions/runs"
}

// WaitingRunIDs lists the runs of a repository that wait to start: queued,
// pending, waiting and requested (CRSP505). Their jobs keep the labels they
// were queued with, so a changed variable reaches them only through a re-run.
func (c *REST) WaitingRunIDs(ctx context.Context, installationID int64, owner, repo string) ([]int64, error) {
	var out []int64
	seen := map[int64]bool{}
	for _, status := range []string{"queued", "pending", "waiting", "requested"} {
		r, err := c.installationReq(ctx, installationID, req{path: runsBase(owner, repo), query: url.Values{"status": {status}}})
		if err != nil {
			return nil, err
		}
		runs, err := c.listRuns(ctx, r)
		if err != nil {
			return nil, err
		}
		for _, run := range runs {
			if !seen[run.ID] {
				seen[run.ID] = true
				out = append(out, run.ID)
			}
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
