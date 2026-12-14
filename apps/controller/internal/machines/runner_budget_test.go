package machines_test

import (
	"context"
	"math"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// CRSP812: what the machine gives its runners now.
func TestRunnerBudgetFollowsTheRoomAndThePoolSize(t *testing.T) {
	ctx := context.Background()
	e, id := sized(t, 25) // 32 GiB, 8 threads, 8 GiB used outside: room 19.2 GiB, CPU budget 4
	b, err := e.Svc.RunnerBudget(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	if !b.Known || b.CPUs != 4 || math.Abs(b.MemoryGiB-19.2) > 0.05 || b.Basis != "measuring" || b.DockerMemoryGiB != 0 {
		t.Fatalf("%+v", b)
	}
	if err := upd(e, id, machines.SettingsUpdate{PoolMemoryGiB: ptr(12.0), PoolCPUs: ptr(4)}); err != nil {
		t.Fatal(err)
	}
	b, _ = e.Svc.RunnerBudget(ctx, id)
	if !b.Known || b.CPUs != 4 || b.MemoryGiB != 12 {
		t.Fatalf("the owner's pool size is the cap: %+v", b)
	}
}

func TestRunnerBudgetUnknownBeforeTheAgentReports(t *testing.T) {
	e, id, _ := setup(t)
	b, err := e.Svc.RunnerBudget(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	if b.Known || b.Why == "" {
		t.Fatalf("%+v", b)
	}
	if _, err := e.Svc.RunnerBudget(context.Background(), "nope"); err == nil {
		t.Fatal("unknown machine")
	}
}
