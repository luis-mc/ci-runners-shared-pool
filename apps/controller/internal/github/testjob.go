package github

import (
	"context"
	"fmt"
	"net/url"
	"time"
)

// TestWorkflowFile is crsp's own test workflow: one small job that runs on the machine named in its input
// (LOOK434, D800). It has a workflow_dispatch trigger.
const TestWorkflowFile = "crsp-test-job.yml"

// DispatchTestJob starts the test workflow on ref (the default branch). machine is the name of the machine
// the job should run on; the workflow turns it into a runner label.
func (c *REST) DispatchTestJob(ctx context.Context, installationID int64, owner, repo, ref, machine string) error {
	return c.DispatchWorkflow(ctx, installationID, owner, repo, TestWorkflowFile, ref, map[string]string{"machine": machine})
}

// TestRun is one run of the test workflow.
type TestRun struct {
	ID         int64
	Status     string // queued, in_progress, completed
	Conclusion string // success, failure, cancelled, ...
	HTMLURL    string
	CreatedAt  time.Time
}

// LatestTestRun reads the newest workflow_dispatch run of the test workflow created at or after since. ok is
// false while GitHub has not made it yet (a dispatch answers before the run exists).
func (c *REST) LatestTestRun(ctx context.Context, installationID int64, owner, repo string, since time.Time) (TestRun, bool, error) {
	r, err := c.installationReq(ctx, installationID, req{
		path:  fmt.Sprintf("%s/actions/workflows/%s/runs", repoPath(owner, repo), url.PathEscape(TestWorkflowFile)),
		query: url.Values{"event": {"workflow_dispatch"}, "created": {">=" + since.UTC().Format(time.RFC3339)}}})
	if err != nil {
		return TestRun{}, false, err
	}
	runs, err := c.listRuns(ctx, r)
	if err != nil {
		return TestRun{}, false, err
	}
	var best TestRun
	found := false
	for _, run := range runs {
		if run.CreatedAt.Before(since) {
			continue
		}
		if !found || run.CreatedAt.After(best.CreatedAt) {
			best = TestRun{ID: run.ID, Status: run.Status, Conclusion: run.Conclusion, HTMLURL: run.HTMLURL, CreatedAt: run.CreatedAt}
			found = true
		}
	}
	return best, found, nil
}

// TestJobRunner dispatches and reads the test workflow; *REST implements it.
type TestJobRunner interface {
	DispatchTestJob(ctx context.Context, installationID int64, owner, repo, ref, machine string) error
	LatestTestRun(ctx context.Context, installationID int64, owner, repo string, since time.Time) (TestRun, bool, error)
}

var _ TestJobRunner = (*REST)(nil)
