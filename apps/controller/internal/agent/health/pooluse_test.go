package health

import (
	"context"
	"testing"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// OPS104: the report carries the pool containers' CPU and memory, and says so
// when it has none; never a zero.

func TestReportCarriesPoolUseFromTheWatch(t *testing.T) {
	f := newFake("linux")
	want := &agentv1.PoolUseHealth{Known: true, Containers: []*agentv1.PoolContainerUse{{Name: "crsp-pool-a", Running: true, CpuPct: 150, MemoryBytes: 1 << 30, Spinning: true}}}
	m := NewMonitor(Config{Env: f, Sync: true, GitHubURL: "https://github.com", PoolUse: func() *agentv1.PoolUseHealth { return want }})
	got := m.Collect(context.Background()).PoolUse
	if got != want || got.Containers[0].CpuPct != 150 || !got.Containers[0].Spinning {
		t.Fatalf("%+v", got)
	}
}

func TestReportSaysWhyThereIsNoPoolUse(t *testing.T) {
	f := newFake("linux")
	none := NewMonitor(Config{Env: f, Sync: true, GitHubURL: "https://github.com"}).Collect(context.Background()).PoolUse
	if none.Known || none.UnknownReason == "" {
		t.Errorf("a machine with no pool says so: %+v", none)
	}
	early := NewMonitor(Config{Env: f, Sync: true, GitHubURL: "https://github.com", PoolUse: func() *agentv1.PoolUseHealth { return nil }}).Collect(context.Background()).PoolUse
	if early.Known || early.UnknownReason == "" {
		t.Errorf("before the first read it is not read yet, not zero: %+v", early)
	}
}
