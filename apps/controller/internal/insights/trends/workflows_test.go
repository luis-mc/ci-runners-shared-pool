package trends

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
)

func wjob(id, run int64, wf, ident, sha string, daysAgo float64, result string) insights.JobFact {
	j := job(id, "o/a", daysAgo, 60, result)
	j.RunID, j.RunAttempt, j.Workflow, j.JobIdent, j.HeadSHA = run, 1, wf, ident, sha
	return j
}

func TestWorkflowFailures(t *testing.T) {
	s := &src{jobs: []insights.JobFact{
		// ci.yml: run 1 fails and run 2 (same commit, later) passes: run 1 is flaky. Run 3 fails for good.
		wjob(1, 1, "ci.yml", "build", "aaa", 3, "failure"),
		wjob(2, 2, "ci.yml", "build", "aaa", 2, "success"),
		wjob(3, 3, "ci.yml", "build", "bbb", 1, "failure"),
		// ci.yml: a cancelled run does not count at all.
		wjob(4, 4, "ci.yml", "build", "ccc", 1, "cancelled"),
		// docs.yml: one passing run.
		wjob(5, 5, "docs.yml", "site", "ddd", 1, "success"),
	}}
	rep, err := rd(s).(WorkflowReader).WorkflowFailures(context.Background(), 7)
	if err != nil {
		t.Fatal(err)
	}
	if len(rep.Rows) != 2 || rep.Rows[0].Workflow != "ci.yml" {
		t.Fatalf("rows = %+v", rep.Rows)
	}
	ci := rep.Rows[0]
	if ci.Runs != 3 || ci.Failed != 2 || ci.Flaky != 1 || ci.LatestFailedRunID != 3 {
		t.Errorf("ci = %+v", ci)
	}
	if d := rep.Rows[1]; d.Runs != 1 || d.Failed != 0 || d.LatestFailedRunID != 0 {
		t.Errorf("docs = %+v", d)
	}
	if len(rep.FlakeByDay) != 8 {
		t.Fatalf("days = %d", len(rep.FlakeByDay))
	}
	flaky := 0
	for _, d := range rep.FlakeByDay {
		switch d.Value {
		case 1:
			flaky++
		case 0:
		default:
			t.Errorf("share %v", d.Value)
		}
	}
	if flaky != 1 {
		t.Errorf("flaky days = %d", flaky)
	}
}

func TestWorkflowFailuresBadDays(t *testing.T) {
	if _, err := rd(&src{}).(WorkflowReader).WorkflowFailures(context.Background(), 5); err == nil {
		t.Fatal("want error")
	}
}

func TestFlakyByDay(t *testing.T) {
	s := &src{jobs: []insights.JobFact{
		wjob(1, 1, "ci.yml", "build", "aaa", 3, "failure"),
		wjob(2, 2, "ci.yml", "build", "aaa", 2, "success"),
		wjob(3, 3, "ci.yml", "build", "bbb", 1, "failure"),
	}}
	got, err := rd(s).(DayFlakyReader).FlakyByDay(context.Background(), 7)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got["2026-12-01"] != 1 {
		t.Fatalf("%v", got)
	}
}
