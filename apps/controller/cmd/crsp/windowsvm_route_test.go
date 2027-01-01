package main

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

type listMachines []machines.View

func (l listMachines) List(context.Context) ([]machines.View, error) { return l, nil }

func vmView(os string, online, accepting, usable bool) machines.View {
	return machines.View{Machine: machines.Machine{ID: "w1", Name: "win", OS: os, Online: online, Accepting: accepting,
		Backends: []machines.Backend{{Name: "hyperv", Present: true, Usable: usable, Reason: "no switch"}},
		Facts:    machines.Facts{Threads: 16, MemoryBytes: 64 << 30}}}
}

func TestWindowsVMRouteHost(t *testing.T) {
	cases := []struct {
		name string
		v    machines.View
		ok   bool
	}{
		{"usable", vmView("windows", true, true, true), true},
		{"offline", vmView("windows", false, true, true), false},
		{"paused", vmView("windows", true, false, true), false},
		{"hyperv unusable", vmView("windows", true, true, false), false},
		{"linux", vmView("linux", true, true, true), false},
	}
	for _, c := range cases {
		h, why := (&windowsVMRoute{machines: listMachines{c.v}}).Host(context.Background())
		if c.ok != (why == "" && h.MachineID == "w1") {
			t.Errorf("%s: host %+v why %q", c.name, h, why)
		}
		if c.ok && (h.CPUs != 16 || h.MemoryGiB != 64 || h.MaxVMs != maxWindowsVMs) {
			t.Errorf("%s: %+v", c.name, h)
		}
		if !c.ok && why == "" {
			t.Errorf("%s: no reason", c.name)
		}
	}
}
