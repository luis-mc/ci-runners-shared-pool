package container

import (
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// CRSP786 D2: a stop of a runner in a pool container that is already stopped is
// a stop that has happened, not a failure.
func TestStopPersistentOnAStoppedPoolIsDone(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	r.f.containers[PersistentPool].running = false
	if err := r.b.stopPersistent(ctx, "p1"); err != nil {
		t.Fatalf("a stopped pool is already stopped: %v", err)
	}
	delete(r.f.containers, PersistentPool)
	if err := r.b.stopPersistent(ctx, "p1"); err != nil {
		t.Fatalf("a pool that is gone is already stopped: %v", err)
	}
}

// CRSP786 D2: Remove of a runner whose pool container is Exited starts the pool
// container, deregisters, and goes on.
func TestDeregisterStartsAStoppedPoolAndRemoves(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	r.f.containers[PersistentPool].running = false
	h := backend.Handle{RunnerID: "r_p1", Ref: PersistentPool + ":p1"}
	if err := r.b.Deregister(ctx, h, "rem-tok"); err != nil {
		t.Fatalf("remove with a stopped pool: %v", err)
	}
	if !r.f.containers[PersistentPool].running {
		t.Error("the pool container was not started for the deregistration")
	}
	if err := r.b.CleanUp(ctx, h); err != nil {
		t.Fatalf("clean up: %v", err)
	}
}

// CRSP786 D2: a pool container that is gone has no registration of its own to
// remove; the removal goes on and says nothing is wrong.
func TestDeregisterWithoutAPoolContainerContinues(t *testing.T) {
	r := newPersistentRig(t, 64000)
	h := backend.Handle{RunnerID: "r_p1", Ref: PersistentPool + ":p1"}
	if err := r.b.Deregister(ctx, h, "rem-tok"); err != nil {
		t.Fatalf("remove without a pool container: %v", err)
	}
	for _, c := range r.f.calls {
		if strings.Contains(c, "run ") {
			t.Errorf("a pool container was made to remove a runner: %s", c)
		}
	}
}

// CRSP786 D1, D4: a stopped pool container is started again, and one that is gone is made
// again, with the runners' folders in the volumes left alone.
func TestStartPersistentPoolStartsOrRecreates(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	r.f.containers[PersistentPool].running = false
	if up, err := r.b.PersistentPoolRunning(ctx); err != nil || up {
		t.Fatalf("running = %v, %v; want stopped", up, err)
	}
	if err := r.b.StartPersistentPool(ctx); err != nil {
		t.Fatalf("start: %v", err)
	}
	if up, _ := r.b.PersistentPoolRunning(ctx); !up {
		t.Error("the pool container is not running after Start")
	}
	delete(r.f.containers, PersistentPool)
	if err := r.b.StartPersistentPool(ctx); err != nil {
		t.Fatalf("recreate: %v", err)
	}
	c := r.f.containers[PersistentPool]
	if c == nil || !c.running {
		t.Fatalf("the pool container was not made again: %+v", c)
	}
}
