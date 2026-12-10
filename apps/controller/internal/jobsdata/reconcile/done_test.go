package reconcile

import (
	"context"
	"testing"
	"time"
)

func doneRun(id int64, jobs ...int64) StaleRun {
	r := staleRun(id)
	r.DoneIDs = jobs
	return r
}

// CRSP804: a done job with no result is read again and gets GitHub's conclusion, end time and steps.
func TestDoneJobWithoutResultIsRead(t *testing.T) {
	gh := &fakeGH{runs: map[int64][]RemoteJob{10: {{ID: 100, Status: "completed", Conclusion: "success", RunnerName: "crsp-1",
		CompletedAt: t0, Steps: []RemoteStep{{Number: 1, Name: "Set up job", Status: "completed", Conclusion: "success"}}}}}}
	st := &fakeStore{done: []StaleRun{doneRun(10, 100)}}
	var said []string
	now := t0
	r := New(Config{GitHub: gh, Store: st, Jobs: st, Budget: &fakeBudget{left: 5}, Classify: NewClassifier(fakeRunners{}),
		Installation: func(context.Context, int64) (int64, bool) { return 7, true }, Now: func() time.Time { return now },
		OnCorrected: func(_ context.Context, id int64, _, why string) { said = append(said, why) }})
	n, err := r.Pass(context.Background(), now)
	if err != nil || n != 1 {
		t.Fatalf("Pass = %d, %v", n, err)
	}
	if st.doneLim != MaxDonePass {
		t.Fatalf("done limit %d, want %d", st.doneLim, MaxDonePass)
	}
	if len(st.applied) != 1 || st.applied[0].job.Conclusion != "success" || len(st.applied[0].job.Steps) != 1 {
		t.Fatalf("applied %+v", st.applied)
	}
	if len(said) != 1 || said[0] != "result from GitHub: success" {
		t.Fatalf("said %v", said)
	}
}

// The same run in the stale list and the done list costs one GitHub call.
func TestDoneRunAlreadyReadByStalePassIsSkipped(t *testing.T) {
	gh := &fakeGH{runs: map[int64][]RemoteJob{10: {{ID: 100, Status: "completed", Conclusion: "success"}}}}
	st := &fakeStore{runs: []StaleRun{staleRun(10)}, open: map[int64][]int64{10: {100}}, done: []StaleRun{doneRun(10, 101)}}
	now := t0
	r := newRec(gh, st, &fakeBudget{left: 5}, &now)
	if _, err := r.Pass(context.Background(), now); err != nil {
		t.Fatal(err)
	}
	if len(gh.runCalls) != 1 {
		t.Fatalf("%d GitHub calls for one run", len(gh.runCalls))
	}
}

// The done pass stays inside the shared GitHub budget.
func TestDonePassKeepsToBudget(t *testing.T) {
	gh := &fakeGH{runs: map[int64][]RemoteJob{
		10: {{ID: 100, Status: "completed", Conclusion: "success"}}, 11: {{ID: 110, Status: "completed", Conclusion: "failure"}}}}
	st := &fakeStore{done: []StaleRun{doneRun(10, 100), doneRun(11, 110)}}
	now := t0
	r := newRec(gh, st, &fakeBudget{left: 1}, &now)
	n, err := r.Pass(context.Background(), now)
	if err != nil || n != 1 || len(gh.runCalls) != 1 {
		t.Fatalf("Pass = %d, %v, calls %v", n, err, gh.runCalls)
	}
}

// A run or job GitHub no longer has is stamped checked, not lost and not asked about again at once.
func TestDoneJobGitHubForgotIsStampedNotLost(t *testing.T) {
	gh := &fakeGH{goneRuns: map[int64]bool{10: true}, runs: map[int64][]RemoteJob{11: {{ID: 999, Status: "completed", Conclusion: "success"}}}}
	st := &fakeStore{done: []StaleRun{doneRun(10, 100), doneRun(11, 110)}}
	now := t0
	r := newRec(gh, st, &fakeBudget{left: 5}, &now)
	if _, err := r.Pass(context.Background(), now); err != nil {
		t.Fatal(err)
	}
	if !st.checked[100] || !st.checked[110] || len(st.lost) != 0 {
		t.Fatalf("checked %v lost %v", st.checked, st.lost)
	}
}
