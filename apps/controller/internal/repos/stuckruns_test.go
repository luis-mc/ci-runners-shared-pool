package repos

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github/fake"
)

var oldLabels = []string{"self-hosted", "linux", "pool-main"}

// stuckEnv is staleEnv with a spread of runs (CRSP505), all of alice/secret
// unless named: 7 queued on the old labels; 8 queued on labels the pool
// carries; 9 failed before any runner took it; 10 failed after a runner ran
// it; 11 queued on the old labels but 30 hours old; 12 queued on hosted
// labels; 13 queued on the old labels in another repository.
func stuckEnv(t *testing.T) *env {
	t.Helper()
	e, _ := staleEnv(t)
	hour := e.clock().Add(-time.Hour)
	job := func(id, run int64, repo, status, concl, runner string, labels []string, created time.Time) {
		e.fake.AddJob(fake.Job{ID: id, RunID: run, Repo: repo, Name: "build", Status: status, Conclusion: concl,
			RunnerName: runner, Labels: labels, CreatedAt: created, Workflow: "ci", Branch: "feature"})
	}
	e.fake.Lock(func() { e.fake.Jobs[0].CreatedAt, e.fake.Jobs[0].Branch = hour, "feature" })
	job(80, 8, "alice/secret", "queued", "", "", []string{"self-hosted", "linux", "crsp-home"}, hour)
	job(90, 9, "alice/secret", "completed", "failure", "", oldLabels, hour)
	job(100, 10, "alice/secret", "completed", "failure", "home-1", oldLabels, hour)
	job(110, 11, "alice/secret", "queued", "", "", oldLabels, e.clock().Add(-30*time.Hour))
	job(120, 12, "alice/secret", "queued", "", "", []string{"ubuntu-latest"}, hour)
	job(130, 13, "alice/other", "queued", "", "", oldLabels, hour)
	return e
}

func runIDs(l StuckRuns) []int64 {
	var ids []int64
	for _, r := range l.Runs {
		ids = append(ids, r.ID)
	}
	slices.Sort(ids)
	return ids
}

// Only runs of this repository, younger than the limit, explained by labels.
func TestStuckRunsAreTheOnesTheLabelExplains(t *testing.T) {
	e := stuckEnv(t)
	l, err := e.svc.StuckRuns(context.Background(), adminP, 101)
	if err != nil {
		t.Fatal(err)
	}
	if got := runIDs(l); !slices.Equal(got, []int64{7, 9}) {
		t.Errorf("offered runs %v, want [7 9] (8 is servable, 10 ran, 11 is old, 12 is hosted, 13 is another repository)", got)
	}
	for _, r := range l.Runs {
		if r.Branch != "feature" || r.Workflow != "ci" || r.CreatedAt.IsZero() || r.Waiting != (r.ID == 7) {
			t.Errorf("run %+v", r)
		}
	}
	if l.Limit != 24*time.Hour {
		t.Errorf("limit %v", l.Limit)
	}
	var cancelled, reran []int64
	e.fake.Lock(func() { cancelled, reran = append(cancelled, e.fake.Cancelled...), append(reran, e.fake.Reran...) })
	if len(cancelled)+len(reran) != 0 {
		t.Errorf("listing touched runs: cancelled %v, reran %v", cancelled, reran)
	}
}

// The press runs the chosen runs again: a waiting run is cancelled first, an
// ended run is run again at once; others are never touched.
func TestRerunStuckRunsTouchesOnlyWhatWasPressed(t *testing.T) {
	e := stuckEnv(t)
	out, err := e.svc.RerunStuckRuns(context.Background(), adminP, 101, []int64{7, 9, 8, 999, 7})
	if err != nil {
		t.Fatal(err)
	}
	got := map[int64]string{}
	for _, r := range out.Runs {
		got[r.RunID] = r.Result
	}
	want := map[int64]string{7: RerunStarted, 9: RerunStarted, 8: RerunNotOffered, 999: RerunNotOffered}
	if len(out.Runs) != 4 || got[7] != want[7] || got[9] != want[9] || got[8] != want[8] || got[999] != want[999] || out.Permission != "" {
		t.Errorf("results %+v", out)
	}
	var cancelled, reran []int64
	e.fake.Lock(func() { cancelled, reran = append(cancelled, e.fake.Cancelled...), append(reran, e.fake.Reran...) })
	if !slices.Equal(cancelled, []int64{7}) || !slices.Equal(reran, []int64{7, 9}) {
		t.Errorf("cancelled %v, reran %v; want cancelled [7], reran [7 9]", cancelled, reran)
	}
	if !e.audit.has("repository.runs_rerun") {
		t.Error("the press is not in the audit log")
	}
}

// Without the Actions permission nothing is started and the answer names it.
func TestRerunStuckRunsWithoutActionsPermission(t *testing.T) {
	e := stuckEnv(t)
	e.fake.FailMatching("/actions/runs/7/cancel", 403, 1)
	out, err := e.svc.RerunStuckRuns(context.Background(), adminP, 101, []int64{7, 9})
	if err != nil {
		t.Fatal(err)
	}
	if out.Permission != PermActions || len(out.Runs) != 2 || out.Runs[0].Result != RerunNeedsPermission || out.Runs[1].Result != RerunNeedsPermission {
		t.Errorf("results %+v", out)
	}
	var reran []int64
	e.fake.Lock(func() { reran = append(reran, e.fake.Reran...) })
	if len(reran) != 0 {
		t.Errorf("reran %v after a refusal", reran)
	}
}

// A refused re-run of one run leaves it named; the others still start.
func TestRerunStuckRunsOneRefused(t *testing.T) {
	e := stuckEnv(t)
	e.fake.FailMatching("/actions/runs/9/rerun", 422, 1)
	out, err := e.svc.RerunStuckRuns(context.Background(), adminP, 101, []int64{9, 7})
	if err != nil {
		t.Fatal(err)
	}
	if out.Runs[0].Result != RerunRefused || out.Runs[1].Result != RerunStarted || out.Permission != "" {
		t.Errorf("results %+v", out)
	}
}

func TestStuckRunsRefusals(t *testing.T) {
	e := stuckEnv(t)
	if _, err := e.svc.StuckRuns(context.Background(), viewerP, 101); !errors.Is(err, auth.ErrForbidden) {
		t.Errorf("viewer list: %v", err)
	}
	if _, err := e.svc.RerunStuckRuns(context.Background(), viewerP, 101, []int64{7}); !errors.Is(err, auth.ErrForbidden) {
		t.Errorf("viewer rerun: %v", err)
	}
}
