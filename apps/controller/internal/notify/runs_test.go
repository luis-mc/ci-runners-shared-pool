package notify

import (
	"context"
	"strings"
	"testing"
	"time"
)

func failedRun(id int64, branch string) RunOutcome {
	return RunOutcome{RunID: id, Attempt: 1, Repository: "moobable/web", Workflow: "ci", Branch: branch, Failed: true,
		FailedJob: "test (node 24)", FailedStep: "Unit tests", FailedJobs: 1, Link: "/pool/now/jobs/9?line=3:12"}
}

func passedRun(id int64, branch string) RunOutcome {
	return RunOutcome{RunID: id, Attempt: 1, Repository: "moobable/web", Workflow: "ci", Branch: branch, Passed: true}
}

func countType(rows []NoticeRow, typ string) int {
	n := 0
	for _, r := range rows {
		if r.Type == typ {
			n++
		}
	}
	return n
}

func TestRunFailedOnceAndRecoveredOnce(t *testing.T) {
	e := newEnv(t, nil)
	ctx := context.Background()
	e.desktop(t, owner, EventRunFailed, EventRunRecovered)
	// Green with no failure before: nothing.
	if err := e.svc.RunFinished(ctx, passedRun(1, "main")); err != nil {
		t.Fatal(err)
	}
	if n := len(e.notices(t)); n != 0 {
		t.Fatalf("green after green made %d notices", n)
	}
	// One notice per failed run, even when the source tells it twice.
	for i := 0; i < 2; i++ {
		if err := e.svc.RunFinished(ctx, failedRun(2, "main")); err != nil {
			t.Fatal(err)
		}
	}
	rows := e.notices(t)
	if len(rows) != 1 || rows[0].Type != EventRunFailed || !strings.Contains(rows[0].Summary, "test (node 24) failed at Unit tests") ||
		rows[0].Link != "/pool/now/jobs/9?line=3:12" || rows[0].Tone != ToneProblem {
		t.Fatalf("%+v", rows)
	}
	// A second red run of the same workflow and branch is its own notice.
	e.advance(time.Minute)
	if err := e.svc.RunFinished(ctx, failedRun(3, "main")); err != nil {
		t.Fatal(err)
	}
	// Another branch passing is not a recovery of main.
	if err := e.svc.RunFinished(ctx, passedRun(4, "other")); err != nil {
		t.Fatal(err)
	}
	if got := countType(e.notices(t), EventRunRecovered); got != 0 {
		t.Fatalf("recovered on the wrong branch: %d", got)
	}
	// The next green on main is the one back-to-green notice; the next green after that is none.
	for _, id := range []int64{5, 6, 5} {
		e.advance(time.Minute)
		if err := e.svc.RunFinished(ctx, passedRun(id, "main")); err != nil {
			t.Fatal(err)
		}
	}
	rows = e.notices(t)
	if countType(rows, EventRunFailed) != 2 || countType(rows, EventRunRecovered) != 1 {
		t.Fatalf("%+v", rows)
	}
}

func TestRunNoticesIgnoreUnfinishedAndFollowEventChoice(t *testing.T) {
	e := newEnv(t, nil)
	ctx := context.Background()
	e.desktop(t, owner, EventRunRecovered) // does not carry run.failed
	if err := e.svc.RunFinished(ctx, RunOutcome{RunID: 7, Repository: "moobable/web", Workflow: "ci", Branch: "main"}); err != nil {
		t.Fatal(err)
	}
	if err := e.svc.RunFinished(ctx, failedRun(8, "main")); err != nil {
		t.Fatal(err)
	}
	if err := e.svc.RunFinished(ctx, passedRun(9, "main")); err != nil {
		t.Fatal(err)
	}
	rows := e.notices(t)
	if len(rows) != 2 {
		t.Fatalf("notices are written for every event: %+v", rows)
	}
	if Title(EventRunFailed, StateFiring) != "CI failed" || Title(EventRunRecovered, StateFiring) != "CI is green again" {
		t.Fatal("words")
	}
	found := false
	for _, ev := range Events {
		found = found || ev == EventRunRecovered
	}
	if !found {
		t.Fatal("the channel event picker lists run.recovered")
	}
}
