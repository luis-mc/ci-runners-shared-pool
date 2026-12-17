package jobsvc

import (
	"context"
	"errors"
	"sort"
	"sync"
	"time"
)

// Run a test job now (LOOK434, D800, D808): one small job per repository, started by workflow_dispatch of
// crsp's own test workflow on the machine the plan picked, or on the first Ready machine when the plan has
// none yet. The state is live (queued, running, passed, failed) and each job is stored as a run, so the
// overview and the Repositories activity count it.

// Test job states, the contract's TestJobState.
const (
	TestQueued  = "queued"
	TestRunning = "running"
	TestPassed  = "passed"
	TestFailed  = "failed"
)

// ErrNoMachine: no machine can take the test job (none is Ready).
var ErrNoMachine = errors.New("jobsvc: no machine is ready to run the test job")

// TestTarget is the repository a test job runs in.
type TestTarget struct {
	RepositoryID int64
	Installation int64
	Owner, Name  string
	Ref          string // the branch to dispatch on; empty uses the default branch
	DefaultRef   string
}

// Full is owner/name.
func (t TestTarget) Full() string { return t.Owner + "/" + t.Name }

// TestMachine is the machine a test job runs on.
type TestMachine struct{ ID, Name string }

// TestRunInfo is what GitHub says about the run of a test job.
type TestRunInfo struct {
	RunID      int64
	Status     string // queued, in_progress, completed
	Conclusion string
}

// TestJobDeps are the things a TestJobs needs; the wiring gives them. Every field is required except Record.
type TestJobDeps struct {
	// Target resolves a repository id.
	Target func(ctx context.Context, repositoryID int64) (TestTarget, error)
	// Machine picks the machine for the repository: the one the plan picked, else the first Ready one. ok is
	// false when none is Ready (D808: while the planned machine still joins, a Ready machine takes the job).
	Machine func(ctx context.Context, repositoryID int64) (m TestMachine, ok bool, err error)
	// Dispatch starts the workflow_dispatch run.
	Dispatch func(ctx context.Context, t TestTarget, m TestMachine) error
	// Run reads the newest test run created at or after since; ok is false while GitHub has none yet.
	Run func(ctx context.Context, t TestTarget, since time.Time) (TestRunInfo, bool, error)
	// Record stores the run so the overview counts it. Optional: the run webhook stores it too.
	Record func(ctx context.Context, t TestTarget, m TestMachine, run TestRunInfo)
	// Now is the clock; nil uses time.Now.
	Now func() time.Time
}

// TestJob is one test job and its state now.
type TestJob struct {
	ID           int64
	RepositoryID int64
	Repo         string
	Name         string
	State        string
	Machine      string
	MachineID    string
	RunID        int64
	Seconds      int
	Message      string
}

type testJobRec struct {
	job     TestJob
	target  TestTarget
	machine TestMachine
	started time.Time
	ended   time.Time
}

// TestJobs keeps the test jobs of this controller, the newest per repository.
type TestJobs struct {
	deps TestJobDeps
	mu   sync.Mutex
	seq  int64
	recs map[int64]*testJobRec
}

// TestJobName is the name of the job as the console shows it.
const TestJobName = "crsp test job"

// NewTestJobs makes the service.
func NewTestJobs(d TestJobDeps) *TestJobs {
	if d.Now == nil {
		d.Now = time.Now
	}
	return &TestJobs{deps: d, recs: map[int64]*testJobRec{}}
}

// Start dispatches one test job per repository. A repository whose job cannot start gets a failed job with the
// reason in Message; the others still start. A repository whose job is still queued or running keeps it.
func (s *TestJobs) Start(ctx context.Context, ids []int64) ([]TestJob, error) {
	out := make([]TestJob, 0, len(ids))
	for _, id := range ids {
		out = append(out, s.startOne(ctx, id))
	}
	return out, nil
}

func (s *TestJobs) startOne(ctx context.Context, id int64) TestJob {
	s.mu.Lock()
	if r := s.recs[id]; r != nil && (r.job.State == TestQueued || r.job.State == TestRunning) {
		j := r.job
		s.mu.Unlock()
		return j
	}
	s.seq++
	rec := &testJobRec{job: TestJob{ID: s.seq, RepositoryID: id, Name: TestJobName, State: TestQueued}, started: s.deps.Now()}
	s.recs[id] = rec
	s.mu.Unlock()

	fail := func(msg string) TestJob {
		s.mu.Lock()
		defer s.mu.Unlock()
		rec.job.State, rec.job.Message, rec.ended = TestFailed, msg, s.deps.Now()
		return rec.job
	}
	t, err := s.deps.Target(ctx, id)
	if err != nil {
		return fail(err.Error())
	}
	m, ok, err := s.deps.Machine(ctx, id)
	switch {
	case err != nil:
		return fail(err.Error())
	case !ok:
		return fail(ErrNoMachine.Error())
	}
	s.mu.Lock()
	rec.target, rec.machine = t, m
	rec.job.Repo, rec.job.Machine, rec.job.MachineID = t.Full(), m.Name, m.ID
	rec.started = s.deps.Now()
	s.mu.Unlock()
	if err := s.deps.Dispatch(ctx, t, m); err != nil {
		return fail(err.Error())
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return rec.job
}

// List reads the state of the jobs again from GitHub and returns them, ordered by repository id. ids narrows
// the list; nil lists all.
func (s *TestJobs) List(ctx context.Context, ids []int64) []TestJob {
	want := map[int64]bool{}
	for _, id := range ids {
		want[id] = true
	}
	s.mu.Lock()
	var recs []*testJobRec
	for id, r := range s.recs {
		if len(ids) == 0 || want[id] {
			recs = append(recs, r)
		}
	}
	s.mu.Unlock()
	sort.Slice(recs, func(i, j int) bool { return recs[i].job.RepositoryID < recs[j].job.RepositoryID })
	out := make([]TestJob, 0, len(recs))
	for _, r := range recs {
		s.refresh(ctx, r)
		s.mu.Lock()
		j := r.job
		if r.ended.IsZero() {
			j.Seconds = int(s.deps.Now().Sub(r.started).Seconds())
		} else {
			j.Seconds = int(r.ended.Sub(r.started).Seconds())
		}
		s.mu.Unlock()
		out = append(out, j)
	}
	return out
}

func (s *TestJobs) refresh(ctx context.Context, r *testJobRec) {
	s.mu.Lock()
	if r.job.State == TestPassed || r.job.State == TestFailed {
		s.mu.Unlock()
		return
	}
	t, m, since := r.target, r.machine, r.started
	s.mu.Unlock()
	info, ok, err := s.deps.Run(ctx, t, since.Add(-time.Minute))
	if err != nil || !ok {
		return // keeps the last state; the next read asks again
	}
	s.mu.Lock()
	first := r.job.RunID == 0
	r.job.RunID = info.RunID
	switch {
	case info.Status == "completed" && info.Conclusion == "success":
		r.job.State, r.ended = TestPassed, s.deps.Now()
	case info.Status == "completed":
		r.job.State, r.ended = TestFailed, s.deps.Now()
	case info.Status == "in_progress":
		r.job.State = TestRunning
	default:
		r.job.State = TestQueued
	}
	s.mu.Unlock()
	if first && s.deps.Record != nil {
		s.deps.Record(ctx, t, m, info)
	}
}
