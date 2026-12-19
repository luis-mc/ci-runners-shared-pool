package scheduler_test

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler"
)

type joiningSet struct {
	mu sync.Mutex
	on map[string]bool
}

func (j *joiningSet) set(id string, v bool) { j.mu.Lock(); j.on[id] = v; j.mu.Unlock() }
func (j *joiningSet) get(id string) bool    { j.mu.Lock(); defer j.mu.Unlock(); return j.on[id] }

func envWithJoining(t *testing.T) (*env, *joiningSet) {
	t.Helper()
	e := newEnv(t)
	js := &joiningSet{on: map[string]bool{}}
	e.eng = scheduler.NewEngine(e.st, scheduler.WithClock(func() time.Time {
		e.mu.Lock()
		defer e.mu.Unlock()
		return e.now
	}), scheduler.WithJoining(js.get))
	return e, js
}

// LOOK442, D808: a machine still joining gets no job, even with a free slot; when it is Ready the same job goes.
func TestGateHoldsJobsWhileMachineJoins(t *testing.T) {
	e, js := envWithJoining(t)
	js.set(m1, true)
	d := e.gate(e.req("g1", job("o/r", 1, "build"), 1, quiet))
	waits(t, d, scheduler.WaitMachineDrained)
	if d.WaitText != scheduler.JoiningWaitText {
		t.Fatalf("text %q", d.WaitText)
	}
	if s := e.status(m1); len(s.Slots) != 0 {
		t.Fatalf("a held job took a slot: %+v", s)
	}
	js.set(m1, false)
	goes(t, e.gate(e.req("g1", job("o/r", 1, "build"), 1, quiet)))
}

// LOOK442, D808: Place refuses a joining machine and records nothing.
func TestPlaceRefusesJoiningMachine(t *testing.T) {
	e, js := envWithJoining(t)
	js.set(m1, true)
	before := queued(t, e)
	if _, err := e.eng.Place(context.Background(), m1, ephemeral(1, "build", "eph-1")); !errors.Is(err, scheduler.ErrMachineJoining) {
		t.Fatalf("err = %v", err)
	}
	if queued(t, e) != before || len(e.status(m1).Slots) != 0 {
		t.Fatal("a refused placement recorded something")
	}
}

// LOOK442, D808: when the planned machine is Ready the interim machine's jobs move to it; while it joins nothing moves.
func TestMoveToPlannedFollowsReady(t *testing.T) {
	e, js := envWithJoining(t)
	const planned = "m2"
	ctx := context.Background()
	j := ephemeral(1, "build", "eph-1")
	if _, err := e.eng.Place(ctx, m1, j); err != nil {
		t.Fatal(err)
	}
	js.set(planned, true)
	if _, err := e.eng.MoveToPlanned(ctx, m1, planned, []scheduler.JobRef{j}); !errors.Is(err, scheduler.ErrMachineJoining) {
		t.Fatalf("while joining: %v", err)
	}
	if len(e.status(m1).Slots) != 1 {
		t.Fatal("job left the interim machine while the planned one joins")
	}
	js.set(planned, false)
	before := queued(t, e)
	moved, err := e.eng.MoveToPlanned(ctx, m1, planned, []scheduler.JobRef{j, ephemeral(2, "gone", "eph-2")})
	if err != nil || len(moved) != 1 || moved[0].To.MachineID != planned {
		t.Fatalf("moved %+v err %v", moved, err)
	}
	if len(e.status(m1).Slots) != 0 || len(e.status(planned).Slots) != 1 {
		t.Fatalf("slots: interim %+v planned %+v", e.status(m1).Slots, e.status(planned).Slots)
	}
	if queued(t, e) != before+1 {
		t.Fatal("want one start_runner row for the move")
	}
}
