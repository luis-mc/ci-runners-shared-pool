package main

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata/ingest"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler"
)

// recordingStore keeps what ingest writes; every method ingest does not use is the nil interface's.
type recordingStore struct {
	jobsdata.Store
	mu    sync.Mutex
	jobs  map[int64]jobsdata.Job
	steps map[int64][]jobsdata.Step
	facts map[int64][]jobsdata.Facts
}

func newRecordingStore() *recordingStore {
	return &recordingStore{jobs: map[int64]jobsdata.Job{}, steps: map[int64][]jobsdata.Step{}, facts: map[int64][]jobsdata.Facts{}}
}

func (s *recordingStore) UpsertRun(context.Context, jobsdata.Run) error { return nil }
func (s *recordingStore) UpsertJob(_ context.Context, j jobsdata.Job) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.jobs[j.ID] = j
	return nil
}
func (s *recordingStore) ReplaceSteps(_ context.Context, id int64, st []jobsdata.Step) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.steps[id] = st
	return nil
}
func (s *recordingStore) SetFacts(_ context.Context, id int64, f jobsdata.Facts) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.facts[id] = append(s.facts[id], f)
	return nil
}

func testWiring(t *testing.T, st *recordingStore) *jobsWiring {
	t.Helper()
	rec := ingest.New(ingest.Config{Writer: st, Reader: nil, Now: time.Now,
		Repos: func(_ context.Context, name string) (int64, bool) { return 5, name == "luis-mc/app" }})
	return &jobsWiring{rec: rec, worker: ingest.NewWorker(16, slog.New(slog.NewTextHandler(io.Discard, nil))),
		log: slog.New(slog.NewTextHandler(io.Discard, nil)), ctx: context.Background()}
}

const webhookJobBody = `{"action":"in_progress","workflow_job":{"id":42,"run_id":7,"run_attempt":1,"workflow_name":"CI",
"head_branch":"OPS34-x","head_sha":"abc","name":"test (a, 1)","status":"in_progress","conclusion":null,
"html_url":"https://github.com/luis-mc/app/actions/runs/7/job/42","created_at":"2026-11-18T09:00:00Z",
"started_at":"2026-11-18T09:00:05Z","runner_name":"crsp-1","labels":["self-hosted"],
"steps":[{"name":"Set up job","status":"completed","conclusion":"success","number":1,"started_at":"2026-11-18T09:00:05Z","completed_at":"2026-11-18T09:00:06Z"}]},
"repository":{"full_name":"luis-mc/app"}}`

// A webhook delivery is answered at once and ends in the recorder: job, steps, in order.
func TestWebhookDeliveryEndsInTheRecorder(t *testing.T) {
	st := newRecordingStore()
	w := testWiring(t, st)
	secret := []byte("s3cret")
	seen := false
	h := &github.WebhookHandler{
		Verifier:      func() (github.WebhookVerifier, error) { return github.NewWebhookVerifier(secret), nil },
		FirstDelivery: func(string, string) (bool, error) { first := !seen; seen = true; return first, nil },
		Events:        webhookEvents{ctx: context.Background(), logger: slog.New(slog.NewTextHandler(io.Discard, nil)), jobs: w},
	}
	req := httptest.NewRequestWithContext(context.Background(), "POST", "/webhooks/github", strings.NewReader(webhookJobBody))
	req.Header.Set("X-Hub-Signature-256", github.Sign(secret, []byte(webhookJobBody)))
	req.Header.Set("X-GitHub-Delivery", "d1")
	req.Header.Set("X-GitHub-Event", "workflow_job")
	rr := httptest.NewRecorder()
	h.ServeHTTP(rr, req)
	if rr.Code != http.StatusOK {
		t.Fatalf("status %d", rr.Code)
	}
	w.Close() // the worker drains what was queued
	j, ok := st.jobs[42]
	if !ok || j.State != jobsdata.Running || j.JobType != "test" || j.Branch != "OPS34-x" || j.RunnerName != "crsp-1" || j.RepositoryID != 5 {
		t.Fatalf("job %+v", j)
	}
	if len(st.steps[42]) != 1 || st.steps[42][0].Name != "Set up job" || st.steps[42][0].State != "done" {
		t.Fatalf("steps %+v", st.steps[42])
	}
}

// The tee shows each job to the recorder and passes it on unchanged.
func TestTeeJobsPassesEveryJobOn(t *testing.T) {
	in := make(chan github.Job)
	var mu sync.Mutex
	var seen []int64
	out := teeJobs(context.Background(), in, func(j github.Job) { mu.Lock(); seen = append(seen, j.ID); mu.Unlock() })
	go func() {
		for i := int64(1); i <= 3; i++ {
			in <- github.Job{ID: i}
		}
		close(in)
	}()
	var got []int64
	for j := range out {
		got = append(got, j.ID)
	}
	if len(got) != 3 || got[2] != 3 || len(seen) != 3 {
		t.Fatalf("passed %v seen %v", got, seen)
	}
}

// CRSP663: a demand loop that reads nothing must not hold the source. Every job is shown to the recorder at once,
// and all of them are still passed on, in order, when the loop reads again.
func TestTeeJobsDoesNotHoldTheSourceWhileTheLoopIsBusy(t *testing.T) {
	in := make(chan github.Job)
	var mu sync.Mutex
	var seen []int64
	out := teeJobs(context.Background(), in, func(j github.Job) { mu.Lock(); seen = append(seen, j.ID); mu.Unlock() })
	sent := make(chan struct{})
	go func() {
		defer close(sent)
		for i := int64(1); i <= 200; i++ {
			in <- github.Job{ID: i}
		}
		close(in)
	}()
	select {
	case <-sent: // the source finished although nobody read out
	case <-time.After(5 * time.Second):
		t.Fatal("a busy loop held the source")
	}
	var n int
	for end := time.Now().Add(5 * time.Second); time.Now().Before(end); time.Sleep(time.Millisecond) {
		mu.Lock()
		n = len(seen)
		mu.Unlock()
		if n == 200 {
			break
		}
	}
	if n != 200 {
		t.Fatalf("recorder saw %d of 200 while the loop was busy", n)
	}
	var next int64 = 1
	for j := range out {
		if j.ID != next {
			t.Fatalf("job %d out of order, want %d", j.ID, next)
		}
		next++
	}
	if next != 201 {
		t.Fatalf("passed on %d jobs", next-1)
	}
}

func TestTeeJobsStopsWithTheContext(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	in := make(chan github.Job, 1)
	in <- github.Job{ID: 1}
	out := teeJobs(ctx, in, func(github.Job) {})
	cancel()
	select {
	case <-time.After(2 * time.Second):
		t.Fatal("tee did not stop")
	case _, ok := <-out:
		_ = ok // either the job or the close; the goroutine must end
	}
	close(in)
}

type oneRunner struct{}

func (oneRunner) List(context.Context, runners.Filter) ([]runners.Record, error) {
	return []runners.Record{{ID: "r_9", Name: "crsp-1", MachineID: "m1", Kind: "ephemeral", Backend: "container", Isolation: "container"}}, nil
}

// The scheduler's facts reach the store with the runner and machine facts added, and wait for a job seen later.
func TestSchedulerFactsAreEnrichedAndParked(t *testing.T) {
	st := newRecordingStore()
	w := testWiring(t, st)
	w.runners = oneRunner{}
	w.fact(scheduler.JobRef{Repository: "luis-mc/app", RunID: 7, RunAttempt: 1, Job: "test", RunnerName: "crsp-1"},
		jobsdata.Facts{MachineID: "m1", WaitReason: "free_slot", WaitText: "1 ahead in the queue"})
	w.Job(github.Job{ID: 42, RunID: 7, RunAttempt: 1, Repository: "luis-mc/app", Workflow: "CI", Name: "test", Status: "in_progress", RunnerName: "crsp-1", HeadSHA: "abc"})
	w.Close()
	// the scheduler's fact, and the machine GitHub's runner name gives (CRSP521): the scheduler's carries the wait
	var f jobsdata.Facts
	for _, x := range st.facts[42] {
		if x.WaitReason != "" {
			f = x
		}
	}
	if len(st.facts[42]) != 2 {
		t.Fatalf("facts %+v", st.facts)
	}
	if f.RunnerID != "r_9" || f.RunnerKind != jobsdata.Ephemeral || f.Backend != "container" || f.WaitReason != "free_slot" || f.MachineID != "m1" {
		t.Fatalf("fact %+v", f)
	}
}

// A job GitHub reports on a pool runner gets that runner's machine, even when the scheduler sent no facts for it
// (a job seen live without the gate, or read back from GitHub): the list shows its machine (CRSP521).
func TestJobOnAPoolRunnerGetsItsMachine(t *testing.T) {
	st := newRecordingStore()
	w := testWiring(t, st)
	w.runners = oneRunner{}
	w.Job(github.Job{ID: 42, RunID: 7, RunAttempt: 1, Repository: "luis-mc/app", Workflow: "CI", Name: "test", Status: "completed",
		Conclusion: "success", RunnerName: "crsp-1", HeadSHA: "abc"})
	w.Close()
	fs := st.facts[42]
	if len(fs) != 1 || fs[0].MachineID != "m1" || fs[0].RunnerName != "crsp-1" {
		t.Fatalf("facts %+v", st.facts)
	}
}

// A queued job, or one on a runner the pool does not own, is left alone.
func TestJobOnAnotherRunnerGetsNoMachine(t *testing.T) {
	st := newRecordingStore()
	w := testWiring(t, st)
	w.runners = oneRunner{}
	w.Job(github.Job{ID: 43, RunID: 7, RunAttempt: 1, Repository: "luis-mc/app", Workflow: "CI", Name: "a", Status: "completed", RunnerName: "hosted-9", HeadSHA: "abc"})
	w.Job(github.Job{ID: 44, RunID: 7, RunAttempt: 1, Repository: "luis-mc/app", Workflow: "CI", Name: "b", Status: "queued", RunnerName: "crsp-1", HeadSHA: "abc"})
	w.Close()
	if len(st.facts) != 0 {
		t.Fatalf("facts %+v", st.facts)
	}
}

type fakeLoads map[string]machines.Load

func (f fakeLoads) CurrentLoad(id string) (machines.Load, bool) { l, ok := f[id]; return l, ok }

// CRSP728: the fact that says a job took its slot carries the machine's load at that moment; a fact without a slot,
// a machine with no load and a load with nothing known carry none.
func TestSlotFactCarriesTheMachineLoad(t *testing.T) {
	st := newRecordingStore()
	w := testWiring(t, st)
	w.runners = oneRunner{}
	w.loads = fakeLoads{"m1": {CPUPct: 42, CPUKnown: true, MemoryPct: 61, MemoryKnown: false}, "m2": {}}
	slot := time.Date(2026, 11, 18, 9, 0, 0, 0, time.UTC)
	w.fact(scheduler.JobRef{Repository: "luis-mc/app", RunID: 7, RunAttempt: 1, Job: "test", RunnerName: "crsp-1"},
		jobsdata.Facts{MachineID: "m1", SlotAt: slot})
	w.fact(scheduler.JobRef{Repository: "luis-mc/app", RunID: 8, RunAttempt: 1, Job: "test", RunnerName: "crsp-1"},
		jobsdata.Facts{MachineID: "m1", WaitReason: "free_slot"})
	w.fact(scheduler.JobRef{Repository: "luis-mc/app", RunID: 9, RunAttempt: 1, Job: "test", RunnerName: "crsp-1"},
		jobsdata.Facts{MachineID: "m2", SlotAt: slot})
	w.Job(github.Job{ID: 42, RunID: 7, RunAttempt: 1, Repository: "luis-mc/app", Workflow: "CI", Name: "test", Status: "in_progress", RunnerName: "crsp-1", HeadSHA: "a"})
	w.Job(github.Job{ID: 43, RunID: 8, RunAttempt: 1, Repository: "luis-mc/app", Workflow: "CI", Name: "test", Status: "in_progress", RunnerName: "crsp-1", HeadSHA: "b"})
	w.Job(github.Job{ID: 44, RunID: 9, RunAttempt: 1, Repository: "luis-mc/app", Workflow: "CI", Name: "test", Status: "in_progress", RunnerName: "crsp-1", HeadSHA: "c"})
	w.Close()
	var got *jobsdata.LoadAtStart
	for _, f := range st.facts[42] {
		if f.Load != nil {
			got = f.Load
		}
	}
	if got == nil || got.CPUPct == nil || *got.CPUPct != 42 || got.MemoryPct != nil || !got.At.Equal(slot) {
		t.Fatalf("load %+v", got)
	}
	for _, id := range []int64{43, 44} {
		for _, f := range st.facts[id] {
			if f.Load != nil {
				t.Errorf("job %d must carry no load: %+v", id, f.Load)
			}
		}
	}
}
