package main

import (
	"context"
	"io"
	"log/slog"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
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

type fakeVMSetting struct {
	repos map[string]bool
	calls []string
}

func (f *fakeVMSetting) WindowsVMRepos(context.Context) ([]string, error) {
	var out []string
	for r := range f.repos {
		out = append(out, r)
	}
	return out, nil
}

func (f *fakeVMSetting) SetWindowsVM(_ context.Context, _ audit.Actor, repo string, on bool) ([]string, error) {
	f.calls = append(f.calls, repo+"="+map[bool]string{true: "on", false: "off"}[on])
	if on {
		f.repos[repo] = true
	} else {
		delete(f.repos, repo)
	}
	return nil, nil
}

func lookupOf(v string, set bool) func(string) (string, bool) {
	return func(string) (string, bool) { return v, set }
}

// CRSP894: the list in the environment is the only way on; unset changes
// nothing; a wildcard reaches the setter, which refuses it.
func TestApplyWindowsVMRepos(t *testing.T) {
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	f := &fakeVMSetting{repos: map[string]bool{"a/old": true}}
	applyWindowsVMRepos(context.Background(), log, f, lookupOf("", false))
	if len(f.calls) != 0 {
		t.Fatalf("unset changed %v", f.calls)
	}
	applyWindowsVMRepos(context.Background(), log, f, lookupOf(" A/New , a/old ,,", true))
	if len(f.calls) != 1 || f.calls[0] != "a/new=on" {
		t.Fatalf("calls %v", f.calls)
	}
	f.calls = nil
	applyWindowsVMRepos(context.Background(), log, f, lookupOf("", true))
	if len(f.calls) != 2 {
		t.Fatalf("an empty list did not turn everything off: %v", f.calls)
	}
}
