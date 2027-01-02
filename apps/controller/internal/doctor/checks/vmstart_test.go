package checks

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

type vmStartSrc struct {
	sts []doctor.VMStartState
	err error
}

func (v vmStartSrc) VMStarts(context.Context) ([]doctor.VMStartState, error) { return v.sts, v.err }

func vmStartOf(medianMs int64) doctor.VMStartState {
	return doctor.VMStartState{Machine: doctor.Machine{ID: "w1", Name: "win-1"}, Count: 12, MedianMs: medianMs, TargetMs: 90000, Slowest: "boot",
		Stages: []doctor.VMStartStage{{Name: "disk", Ms: 2000}, {Name: "boot", Ms: 70000}, {Name: "guest", Ms: 25000}}}
}

// CRSP901: no source, or no start yet, gives no row at all.
func TestVMStartReportsNothingWithoutStarts(t *testing.T) {
	if got := machineVMStart(context.Background(), doctor.Env{}); got != nil {
		t.Fatalf("no source gave %v", got)
	}
	none := doctor.VMStartState{Machine: doctor.Machine{ID: "w1", Name: "win-1"}}
	if got := machineVMStart(context.Background(), doctor.Env{VMStarts: vmStartSrc{sts: []doctor.VMStartState{none}}}); len(got) != 0 {
		t.Fatalf("no starts gave %v", got)
	}
}

// CRSP901: over the target warns and names the slowest part in words; under it is calm.
func TestVMStartTarget(t *testing.T) {
	slow := machineVMStart(context.Background(), doctor.Env{VMStarts: vmStartSrc{sts: []doctor.VMStartState{vmStartOf(97000)}}})
	if len(slow) != 1 || slow[0].Severity != doctor.Warn || !strings.Contains(slow[0].Saw, "97.0 s") ||
		!strings.Contains(slow[0].Detail, "booting Windows") || !strings.Contains(slow[0].Detail, "making the job disk 2.0 s") {
		t.Fatalf("slow %+v", slow)
	}
	ok := machineVMStart(context.Background(), doctor.Env{VMStarts: vmStartSrc{sts: []doctor.VMStartState{vmStartOf(60000)}}})
	if len(ok) != 1 || ok[0].Severity != doctor.OK || ok[0].Title != "Windows jobs start in 60.0 s on win-1" {
		t.Fatalf("ok %+v", ok)
	}
}

// CRSP901: an agent that does not answer skips the check with the reason.
func TestVMStartUnreachable(t *testing.T) {
	got := machineVMStart(context.Background(), doctor.Env{VMStarts: vmStartSrc{err: errors.New("no agent")}})
	if len(got) != 1 || got[0].Severity == doctor.Warn {
		t.Fatalf("got %+v", got)
	}
}
