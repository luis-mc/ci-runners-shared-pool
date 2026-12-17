package jobsvc

import (
	"context"
	"errors"
	"testing"
	"time"
)

type tjFake struct {
	now        time.Time
	machine    *TestMachine
	dispatched []string
	run        *TestRunInfo
	dispErr    error
	recorded   []int64
}

func (f *tjFake) svc() *TestJobs {
	return NewTestJobs(TestJobDeps{
		Now: func() time.Time { return f.now },
		Target: func(_ context.Context, id int64) (TestTarget, error) {
			return TestTarget{RepositoryID: id, Installation: 10, Owner: "alice", Name: "app", DefaultRef: "main"}, nil
		},
		Machine: func(context.Context, int64) (TestMachine, bool, error) {
			if f.machine == nil {
				return TestMachine{}, false, nil
			}
			return *f.machine, true, nil
		},
		Dispatch: func(_ context.Context, t TestTarget, m TestMachine) error {
			f.dispatched = append(f.dispatched, t.Full()+"@"+m.Name)
			return f.dispErr
		},
		Run: func(context.Context, TestTarget, time.Time) (TestRunInfo, bool, error) {
			if f.run == nil {
				return TestRunInfo{}, false, nil
			}
			return *f.run, true, nil
		},
		Record: func(_ context.Context, _ TestTarget, _ TestMachine, r TestRunInfo) {
			f.recorded = append(f.recorded, r.RunID)
		},
	})
}

func TestTestJobLifecycle(t *testing.T) { // LOOK434, D800
	ctx := context.Background()
	f := &tjFake{now: time.Date(2026, 12, 17, 6, 0, 0, 0, time.UTC), machine: &TestMachine{ID: "m1", Name: "build-1"}}
	s := f.svc()
	js, _ := s.Start(ctx, []int64{100})
	if len(js) != 1 || js[0].State != TestQueued || js[0].Machine != "build-1" || js[0].Repo != "alice/app" || len(f.dispatched) != 1 || f.dispatched[0] != "alice/app@build-1" {
		t.Fatalf("%+v %v", js, f.dispatched)
	}
	// GitHub has no run yet: still queued.
	if got := s.List(ctx, nil); got[0].State != TestQueued || got[0].RunID != 0 {
		t.Fatalf("%+v", got)
	}
	// A second press while it waits keeps the one job.
	_, _ = s.Start(ctx, []int64{100})
	if len(f.dispatched) != 1 {
		t.Errorf("dispatched again: %v", f.dispatched)
	}
	f.now = f.now.Add(4 * time.Second)
	f.run = &TestRunInfo{RunID: 555, Status: "in_progress"}
	if got := s.List(ctx, []int64{100}); got[0].State != TestRunning || got[0].RunID != 555 || got[0].Seconds != 4 {
		t.Fatalf("%+v", got)
	}
	f.now = f.now.Add(6 * time.Second)
	f.run = &TestRunInfo{RunID: 555, Status: "completed", Conclusion: "success"}
	got := s.List(ctx, nil)
	if got[0].State != TestPassed || got[0].Seconds != 10 {
		t.Fatalf("%+v", got)
	}
	// Done stays done and the seconds stop.
	f.now = f.now.Add(time.Minute)
	if got := s.List(ctx, nil); got[0].State != TestPassed || got[0].Seconds != 10 {
		t.Fatalf("%+v", got)
	}
	if len(f.recorded) != 1 || f.recorded[0] != 555 {
		t.Errorf("run stored once: %v", f.recorded)
	}
	// A new press after it ended starts a new job.
	f.run = nil
	_, _ = s.Start(ctx, []int64{100})
	if len(f.dispatched) != 2 {
		t.Errorf("dispatched %v", f.dispatched)
	}
}

func TestTestJobFailsWhenRunFailsOrNoMachine(t *testing.T) { // LOOK434
	ctx := context.Background()
	f := &tjFake{now: time.Now()}
	s := f.svc()
	js, _ := s.Start(ctx, []int64{1})
	if js[0].State != TestFailed || js[0].Message != ErrNoMachine.Error() || len(f.dispatched) != 0 {
		t.Fatalf("no machine: %+v", js[0])
	}
	f.machine = &TestMachine{ID: "m1", Name: "build-1"}
	f.dispErr = errors.New("workflow not found")
	js, _ = s.Start(ctx, []int64{2})
	if js[0].State != TestFailed || js[0].Message != "workflow not found" {
		t.Fatalf("dispatch refused: %+v", js[0])
	}
	f.dispErr = nil
	_, _ = s.Start(ctx, []int64{3})
	f.run = &TestRunInfo{RunID: 9, Status: "completed", Conclusion: "failure"}
	if got := s.List(ctx, []int64{3}); got[0].State != TestFailed {
		t.Fatalf("%+v", got)
	}
}
