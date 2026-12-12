package main

import (
	"context"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
)

// OPS104: the watch's snapshot becomes the pool_use of the health report.

type fakeWatch struct {
	use    []container.PoolUse
	starts []container.AutoStart
	at     time.Time
	failed string
}

func (fakeWatch) WatchLoop(context.Context, time.Duration) {}
func (fakeWatch) SetWatchConfig(container.WatchConfig)     {}
func (f fakeWatch) PoolUseSnapshot(time.Time) ([]container.PoolUse, []container.AutoStart, time.Time, string) {
	return f.use, f.starts, f.at, f.failed
}

func TestPoolUseProtoCarriesUseAndAutoStarts(t *testing.T) {
	at := time.Date(2026, 12, 12, 10, 0, 0, 0, time.UTC)
	h := poolUseProto(fakeWatch{at: at,
		use:    []container.PoolUse{{Name: "p1", Running: true, CPUPct: 230, MemBytes: 3 << 30, MemLimit: 8 << 30, CPULimit: 4, SpinFor: 11 * time.Minute, Spinning: true}, {Name: "p2", GaveUp: true}},
		starts: []container.AutoStart{{Container: "p2", At: at, Attempt: 2, Outcome: container.AutoStartFailed, ExitCode: 255, Err: "no"}}}, at)
	if !h.Known || h.ReadUnixMs != at.UnixMilli() || len(h.Containers) != 2 || len(h.AutoStarts) != 1 {
		t.Fatalf("%+v", h)
	}
	c := h.Containers[0]
	if c.CpuPct != 230 || c.MemoryBytes != 3<<30 || c.MemoryLimitBytes != 8<<30 || c.CpuLimit != 4 || c.SpinSeconds != 660 || !c.Spinning {
		t.Errorf("%+v", c)
	}
	if !h.Containers[1].GaveUp {
		t.Errorf("%+v", h.Containers[1])
	}
	if a := h.AutoStarts[0]; a.Container != "p2" || a.Attempt != 2 || a.Outcome != "failed" || a.ExitCode != 255 || a.Error != "no" || a.AtUnixMs != at.UnixMilli() {
		t.Errorf("%+v", a)
	}
}

func TestPoolUseProtoSaysWhenTheEngineWasNotRead(t *testing.T) {
	if poolUseProto(fakeWatch{}, time.Now()) != nil {
		t.Error("before the first pass there is nothing to say")
	}
	h := poolUseProto(fakeWatch{at: time.Now(), failed: "daemon down"}, time.Now())
	if h.Known || h.UnknownReason == "" || len(h.Containers) != 0 {
		t.Errorf("%+v", h)
	}
}
