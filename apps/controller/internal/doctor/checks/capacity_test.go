package checks

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

type waits map[string]int

func (w waits) WaitingBySystem(context.Context) (map[string]int, error) { return w, nil }

func runCapacity(t *testing.T, w waits, ms ...doctor.Machine) []doctor.Finding {
	t.Helper()
	reg := doctor.NewRegistry()
	for _, c := range CapacityChecks(w) {
		reg.Register(c)
	}
	e := &doctor.Engine{Registry: reg, Store: doctor.NewMemStore(), Env: func(context.Context) (doctor.Env, error) {
		return doctor.Env{Fleet: &fleet{machines: ms}}, nil
	}}
	r, err := e.Run(context.Background(), doctor.Scope{}, doctor.TriggerCLI, "test")
	if err != nil {
		t.Fatal(err)
	}
	return r.Findings
}

func TestCapacityHintForTheOneMac(t *testing.T) {
	mac := healthyMachine()
	mac.ID, mac.Name, mac.OS = "mac", "Mac mini", "darwin"
	l2 := healthyMachine()
	l2.ID = "m2"
	fs := runCapacity(t, waits{"macos": 2, "linux": 5}, healthyMachine(), l2, mac)
	if len(fs) != 1 {
		t.Fatalf("findings = %+v", fs)
	}
	f := fs[0]
	wantSaw(t, fs...)
	if f.Severity != doctor.Warn || f.CapacityHint == nil || f.CapacityHint.WaitingJobs != 2 || f.Title != "macOS jobs wait for the one Mac mini" {
		t.Fatalf("finding = %+v", f)
	}
}

func TestNoCapacityHintWhenNothingWaitsLong(t *testing.T) {
	mac := healthyMachine()
	mac.OS = "darwin"
	for name, w := range map[string]waits{"one job": {"macos": 1}, "none": {}} {
		fs := runCapacity(t, w, mac)
		if len(fs) != 1 || fs[0].Severity != doctor.OK || fs[0].CapacityHint != nil {
			t.Errorf("%s: findings = %+v", name, fs)
		}
	}
	a, b := healthyMachine(), healthyMachine()
	b.ID = "m2"
	if fs := runCapacity(t, waits{"linux": 9}, a, b); fs[0].Severity != doctor.OK {
		t.Errorf("two machines take the line: %+v", fs)
	}
}

func TestCapacityHintWithNoMachineOfTheSystem(t *testing.T) {
	fs := runCapacity(t, waits{"windows": 3}, healthyMachine())
	if len(fs) != 1 || fs[0].CapacityHint == nil || fs[0].Title != "Windows jobs wait for no online machine" {
		t.Fatalf("findings = %+v", fs)
	}
}
