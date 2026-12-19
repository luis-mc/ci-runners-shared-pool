package machines_test

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// CRSP812, OPS143 D5 (D824): the room is the share of the PC, not what is free at this moment and not the old pool size.
func TestRunnerBudgetIsTheShareOfThePC(t *testing.T) {
	ctx := context.Background()
	e, id := sized(t, 25) // 32 GiB, 8 threads, 8 GiB used outside: the share is 85% of 32 GiB and 60% of 8 CPUs
	b, err := e.Svc.RunnerBudget(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	if !b.Known || b.CPUs != 5 || b.MemoryGiB != 27 || b.Basis != "measuring" || b.DockerMemoryGiB != 0 {
		t.Fatalf("%+v", b)
	}
	// The pool size rows of the old Settings no longer cut it (removed with D824).
	if err := upd(e, id, machines.SettingsUpdate{PoolMemoryGiB: ptr(12.0), PoolCPUs: ptr(4)}); err != nil {
		t.Fatal(err)
	}
	b, _ = e.Svc.RunnerBudget(ctx, id)
	if !b.Known || b.CPUs != 5 || b.MemoryGiB != 27 {
		t.Fatalf("the share is the budget: %+v", b)
	}
}

func TestRunnerBudgetFollowsTheShareSliders(t *testing.T) {
	ctx := context.Background()
	e, id := sized(t, 25)
	if err := upd(e, id, machines.SettingsUpdate{BudgetCPUPct: ptr(25), BudgetMemoryPct: ptr(50)}); err != nil {
		t.Fatal(err)
	}
	b, _ := e.Svc.RunnerBudget(ctx, id)
	if b.CPUs != 2 || b.MemoryGiB != 16 {
		t.Fatalf("after the sliders: %+v", b)
	}
}

// OPS143 D5: the share needs the machine's facts, not a load report: an empty pool on a machine that has not
// reported its load yet still has room.
func TestRunnerBudgetNeedsNoLoadReport(t *testing.T) {
	e, id, _ := setup(t)
	b, err := e.Svc.RunnerBudget(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	if !b.Known || b.CPUs < 1 || b.MemoryGiB < 1 || b.Basis != "measuring" {
		t.Fatalf("%+v", b)
	}
	if _, err := e.Svc.RunnerBudget(context.Background(), "nope"); err == nil {
		t.Fatal("unknown machine")
	}
}
