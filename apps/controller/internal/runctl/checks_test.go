package runctl

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

type commitData struct {
	fakeData
	runs []jobsdata.RunDetail
}

func (c commitData) RunsOfCommit(_ context.Context, _ int64, sha string) ([]jobsdata.RunDetail, error) {
	if sha != "abc1234" {
		return nil, nil
	}
	return c.runs, nil
}

type checksGH struct {
	fakeGH
	runs        []github.CommitCheckRun
	statuses    []github.CommitStatus
	required    []string
	runsErr     error
	statusErr   error
	requiredErr error
	noBase      bool
	rulesBranch string
}

func (c *checksGH) ListCheckRuns(context.Context, int64, string, string, string) ([]github.CommitCheckRun, error) {
	return c.runs, c.runsErr
}
func (c *checksGH) ListCommitStatuses(context.Context, int64, string, string, string) ([]github.CommitStatus, error) {
	return c.statuses, c.statusErr
}
func (c *checksGH) RequiredChecks(_ context.Context, _ int64, _, _, branch string) ([]string, error) {
	c.rulesBranch = branch
	return c.required, c.requiredErr
}
func (c *checksGH) CommitPullRequest(context.Context, int64, string, string, string) (github.CommitPR, error) {
	base := "release"
	if c.noBase {
		base = ""
	}
	return github.CommitPR{Base: base, Message: "Fix the retry loop", Number: 12, Title: "Retry loop", URL: "https://example.test/pr/12"}, nil
}

func commitSvc(gh Runs) *Service {
	t0 := time.Date(2026, 12, 6, 10, 0, 0, 0, time.UTC)
	runs := []jobsdata.RunDetail{{
		RunRow: jobsdata.RunRow{Run: jobsdata.Run{RepositoryID: 3, Repository: "alice/demo", RunID: 500, HeadSHA: "abc1234", Branch: "main"}},
		Jobs: []jobsdata.Job{
			{ID: 7, RunID: 500, Name: "test (node 24)", MachineName: "build-02", StartedAt: t0, CompletedAt: t0.Add(72 * time.Second)},
			{ID: 8, RunID: 500, Name: "lint", State: "done", Result: "success"},
		},
	}}
	s := newSvc(&fakeGH{}, &fakeGrants{ready: true}, &fakeAudit{})
	s.GH = gh
	s.Data = commitData{runs: runs}
	return s
}

func TestChecksMergesActionsExternalAndRequired(t *testing.T) {
	t0 := time.Date(2026, 12, 6, 10, 0, 0, 0, time.UTC)
	gh := &checksGH{
		runs: []github.CommitCheckRun{
			{ID: 1, Name: "lint", Status: "completed", Conclusion: "success", App: "github-actions"},
			{ID: 2, Name: "test (node 24)", Status: "completed", Conclusion: "failure", App: "github-actions", StartedAt: t0, CompletedAt: t0.Add(72 * time.Second), Summary: "2 tests failed"},
			{ID: 3, Name: "codecov", Status: "in_progress", App: "codecov"},
		},
		statuses: []github.CommitStatus{{Context: "ci/legacy", State: "success"}},
		required: []string{"test (node 24)"},
	}
	out, err := commitSvc(gh).Checks(context.Background(), "ABC1234", "")
	if err != nil {
		t.Fatal(err)
	}
	if !out.RequiredKnown || len(out.MissingPermissions) != 0 || out.Branch != "main" || out.Message != "Fix the retry loop" || out.PullRequest == nil || out.PullRequest.Number != 12 {
		t.Fatalf("%+v", out)
	}
	if len(out.Items) != 4 || out.Items[0].Name != "test (node 24)" || out.Items[0].State != CheckFailed {
		t.Fatalf("failed first: %+v", out.Items)
	}
	if gh.rulesBranch != "release" {
		t.Fatalf("rules are those of the pull request's base branch, read %q", gh.rulesBranch)
	}
	f := out.Items[0]
	if !f.Required || f.External || f.JobID != 7 || f.RunID != 500 || f.Where != "build-02" || f.Seconds != 72 || f.Note != "2 tests failed" {
		t.Fatalf("failed check %+v", f)
	}
	ext := map[string]Check{}
	for _, c := range out.Items {
		ext[c.Name] = c
	}
	if !ext["codecov"].External || ext["codecov"].State != CheckRunning || !ext["ci/legacy"].External || ext["lint"].Required {
		t.Fatalf("%+v", ext)
	}
	if out.Items[len(out.Items)-1].State != CheckPassed {
		t.Fatalf("passed last: %+v", out.Items)
	}
}

// Q-R2: missing permissions are named, the answer still comes, and nothing is marked required.
func TestChecksDegradeWithoutPermissions(t *testing.T) {
	gh := &checksGH{runsErr: github.ErrForbidden, statusErr: github.ErrForbidden, requiredErr: github.ErrForbidden}
	out, err := commitSvc(gh).Checks(context.Background(), "abc1234", "alice/demo")
	if err != nil {
		t.Fatal(err)
	}
	if out.RequiredKnown || len(out.MissingPermissions) != 3 {
		t.Fatalf("%+v", out)
	}
	if len(out.Items) != 2 || out.Items[0].Name != "test (node 24)" || out.Items[0].JobID != 7 {
		t.Fatalf("crsp's own jobs stand in: %+v", out.Items)
	}
	for _, c := range out.Items {
		if c.Required {
			t.Fatal("no check is required when the rules cannot be read")
		}
	}
}

func TestChecksUnknownCommitAndRepository(t *testing.T) {
	svc := commitSvc(&checksGH{})
	if _, err := svc.Checks(context.Background(), "ffffff0", ""); !errors.Is(err, ErrNotFound) {
		t.Fatalf("%v", err)
	}
	if _, err := svc.Checks(context.Background(), "abc1234", "other/repo"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("%v", err)
	}
}

// CRSP954: the time is end minus start in seconds; a job cancelled while it waited has none.
func TestChecksDuration(t *testing.T) {
	start := time.Date(2027, 1, 2, 9, 41, 7, 0, time.UTC)
	end := start.Add(17*time.Minute + 22*time.Second)
	byID := map[int64]jobsdata.Job{
		1: {ID: 1, Name: "e2e", RunnerName: "crsp-1", Result: jobsdata.Success, StartedAt: start, CompletedAt: end},
		2: {ID: 2, Name: "e2e", Result: jobsdata.Cancelled, StartedAt: start, CompletedAt: start.Add(24 * time.Hour)},
	}
	run := func(id int64, conclusion string, to time.Time) Check {
		return fromCheckRun(github.CommitCheckRun{ID: id, Name: "e2e", Status: "completed", Conclusion: conclusion, App: githubActionsSlug,
			StartedAt: start, CompletedAt: to}, nil, byID)
	}
	if got := run(1, "success", end).Seconds; got != 1042 {
		t.Fatalf("seconds = %d, want 1042", got)
	}
	if got := run(2, "cancelled", start.Add(24*time.Hour)).Seconds; got != 0 {
		t.Fatalf("never started: seconds = %d, want 0", got)
	}
	if got := fromJob(byID[2]).Seconds; got != 0 {
		t.Fatalf("never started, stored job: seconds = %d, want 0", got)
	}
}

// CRSP955: a check is "not required" only when every rule was read.
func TestChecksRequiredUnknown(t *testing.T) {
	failed := []github.CommitCheckRun{{ID: 7, Name: "test (node 24)", Status: "completed", Conclusion: "failure", App: githubActionsSlug}}
	for name, gh := range map[string]*checksGH{
		"no pull request":   {runs: failed, noBase: true},
		"protection denied": {runs: failed, requiredErr: github.ErrForbidden},
		"required workflow": {runs: failed, requiredErr: github.ErrRulesIncomplete},
	} {
		out, err := commitSvc(gh).Checks(context.Background(), "abc1234", "")
		if err != nil || out.RequiredKnown {
			t.Fatalf("%s: known=%v err=%v", name, out.RequiredKnown, err)
		}
	}
}
