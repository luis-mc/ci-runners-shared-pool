package agent

import (
	"io"
	"log/slog"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cpucap"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// LOOK505: the first sync after the agent starts sets the cap even at 100, so
// an old cap left on a Job Object by an earlier agent is lifted; a second sync
// within capEvery does not set it again; a new percent does.
func TestSyncCapAppliesAtOneHundredOnFirstSync(t *testing.T) {
	var seen []int
	l := &link{cfg: Config{Sys: &fixSys{goos: "windows"}, CPUCap: cpucap.Static{R: cpucap.Result{State: cpucap.Applied}, Seen: &seen}}}
	l.cfg.Logger = discardLogger()
	set := machines.Settings{CPUCapPct: 100}
	if res := l.syncCap(t.Context(), set); res.State != cpucap.Applied {
		t.Fatalf("state = %q", res.State)
	}
	if len(seen) != 1 || seen[0] != 100 {
		t.Fatalf("first sync applied %v, want [100]", seen)
	}
	l.syncCap(t.Context(), set)
	if len(seen) != 1 {
		t.Fatalf("second sync within capEvery applied again: %v", seen)
	}
	l.syncCap(t.Context(), machines.Settings{CPUCapPct: 50})
	if len(seen) != 2 || seen[1] != 50 {
		t.Fatalf("a new percent was not applied: %v", seen)
	}
}

// LOOK505: a failed apply (the read-back differs) reaches the report with its detail.
func TestSyncCapKeepsTheFailureDetail(t *testing.T) {
	var seen []int
	r := cpucap.Result{State: cpucap.Failed, Detail: "the CPU cap should be 100% but the job object reports 50%"}
	l := &link{cfg: Config{Sys: &fixSys{goos: "windows"}, CPUCap: cpucap.Static{R: r, Seen: &seen}, Logger: discardLogger()}}
	res := l.syncCap(t.Context(), machines.Settings{})
	if res.State != cpucap.Failed || res.Detail != r.Detail {
		t.Fatalf("result = %+v", res)
	}
}

// macOS has no cap: the applier is not called and the state says so.
func TestSyncCapNotSupportedOnMac(t *testing.T) {
	var seen []int
	l := &link{cfg: Config{Sys: &fixSys{goos: "darwin"}, CPUCap: cpucap.Static{R: cpucap.Result{State: cpucap.Applied}, Seen: &seen}, Logger: discardLogger()}}
	res := l.syncCap(t.Context(), machines.Settings{})
	if res.State != cpucap.NotSupported || len(seen) != 0 {
		t.Fatalf("result = %+v, applied %v", res, seen)
	}
}

func discardLogger() *slog.Logger { return slog.New(slog.NewTextHandler(io.Discard, nil)) }
