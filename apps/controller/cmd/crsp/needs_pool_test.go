package main

import (
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// github-integration R5.119: what the needs match sees of a machine.
func TestPoolMachine(t *testing.T) {
	docker := machines.BackendView{Backend: machines.Backend{Name: "docker", Present: true, Usable: true}, Allowed: true}
	persistent := machines.BackendView{Backend: machines.Backend{Name: "persistent", Present: true, Usable: true}, Allowed: true}
	linux := machines.View{Machine: machines.Machine{ID: "m1", Name: "box", OS: "linux", Arch: "x64", Online: true, Accepting: true, State: machines.StateActive},
		Settings: machines.Settings{JobSlots: 3}, SlotsUsed: 1, Backends: []machines.BackendView{persistent, docker}}
	m, ok := poolMachine(linux)
	if !ok || m.ContainerOS != "linux" || !m.Ephemeral || !m.Online || m.FreeSlots != 2 {
		t.Fatalf("linux = %+v", m)
	}
	// A Windows machine whose engine runs Linux containers serves Linux containers.
	win := machines.View{Machine: machines.Machine{ID: "w", OS: "windows", State: machines.StateActive},
		Engine: machines.Engine{Reported: true, Usable: true, ContainerOS: "linux"}, Backends: []machines.BackendView{docker}}
	if m, _ := poolMachine(win); m.ContainerOS != "linux" || m.Online {
		t.Fatalf("windows = %+v", m)
	}
	// A backend the owner did not allow does not count.
	off := docker
	off.Allowed = false
	linux.Backends = []machines.BackendView{persistent, off}
	if m, _ := poolMachine(linux); m.ContainerOS != "" || m.Ephemeral {
		t.Fatalf("not allowed = %+v", m)
	}
	linux.Machine.State = "removed"
	if _, ok := poolMachine(linux); ok {
		t.Fatal("a removed machine is not in the pool")
	}
}

// CRSP888: Hyper-V or KVM alone, allowed and usable, is no one-job runner while no VM backend is built; Tart and the container engines are.
func TestPoolMachineCountsOnlyBuiltOneJobBackends(t *testing.T) {
	on := func(name string) machines.BackendView {
		return machines.BackendView{Backend: machines.Backend{Name: name, Present: true, Usable: true}, Allowed: true}
	}
	win := machines.View{Machine: machines.Machine{ID: "w", OS: "windows", State: machines.StateActive}, Backends: []machines.BackendView{on("persistent"), on("hyperv")}}
	if m, _ := poolMachine(win); m.Ephemeral {
		t.Errorf("hyperv alone: %+v", m)
	}
	lin := machines.View{Machine: machines.Machine{ID: "l", OS: "linux", State: machines.StateActive}, Backends: []machines.BackendView{on("persistent"), on("kvm")}}
	if m, _ := poolMachine(lin); m.Ephemeral {
		t.Errorf("kvm alone: %+v", m)
	}
	mac := machines.View{Machine: machines.Machine{ID: "m", OS: "macos", State: machines.StateActive}, Backends: []machines.BackendView{on("tart")}}
	if m, _ := poolMachine(mac); !m.Ephemeral {
		t.Errorf("tart: %+v", m)
	}
}

func TestForRepo(t *testing.T) {
	r := repos.Repository{ID: 7, Owner: "Acme", PoolOn: true}
	cases := []struct {
		s    runners.Scope
		want bool
	}{
		{runners.Scope{Kind: "repository", RepositoryID: 7}, true},
		{runners.Scope{Kind: "repository", RepositoryID: 8}, false},
		{runners.Scope{Kind: "organization", Organization: "acme"}, true},
		{runners.Scope{Kind: "organization", Organization: "other"}, false},
		{runners.Scope{Kind: "pool"}, true},
	}
	for _, c := range cases {
		if got := forRepo(runners.Record{Scope: c.s}, r); got != c.want {
			t.Errorf("%+v: %v", c.s, got)
		}
	}
	r.PoolOn = false
	if forRepo(runners.Record{Scope: runners.Scope{Kind: "pool"}}, r) {
		t.Error("pool runners serve pool repositories only")
	}
}

func poolRunnerFixture() (runners.Record, repos.Repository) {
	return runners.Record{ID: "p1", Name: "win-1", Scope: runners.Scope{Kind: "pool"}, State: runners.Idle},
		repos.Repository{ID: 7, Owner: "acme", PoolOn: true}
}

// CRSP638: a failed registration for the repository is not an idle runner.
func TestNeedsPoolFailedRegistrationIsNotReady(t *testing.T) {
	parent, r := poolRunnerFixture()
	regs := []runners.Record{
		{PoolRunnerID: "p1", Scope: runners.Scope{Kind: "repository", RepositoryID: 8}, State: runners.Idle},
		{PoolRunnerID: "p1", Scope: runners.Scope{Kind: "repository", RepositoryID: 7}, State: runners.Failed},
	}
	if got, _ := poolRunnerState(parent, regs, r); got != runners.Failed {
		t.Errorf("state = %s, want failed", got)
	}
	regs[1].State, regs[1].UncleanReason = runners.Idle, "left files"
	if got, unclean := poolRunnerState(parent, regs, r); got != runners.Idle || !unclean {
		t.Errorf("state = %s unclean=%v", got, unclean)
	}
}

func TestNeedsPoolRollupWhenNoRegistrationForRepo(t *testing.T) {
	parent, r := poolRunnerFixture()
	other := func(s runners.State) runners.Record {
		return runners.Record{PoolRunnerID: "p1", Scope: runners.Scope{Kind: "repository", RepositoryID: 9}, State: s}
	}
	if got, _ := poolRunnerState(parent, []runners.Record{other(runners.Failed), other(runners.Offline)}, r); got != runners.Failed {
		t.Errorf("all bad: %s, want failed", got)
	}
	if got, _ := poolRunnerState(parent, []runners.Record{other(runners.Offline)}, r); got != runners.Offline {
		t.Errorf("offline: %s", got)
	}
	if got, _ := poolRunnerState(parent, []runners.Record{other(runners.Failed), other(runners.Busy)}, r); got != runners.Idle {
		t.Errorf("one working: %s, want the runner's own state", got)
	}
	if got, _ := poolRunnerState(parent, nil, r); got != runners.Idle {
		t.Errorf("no registrations: %s", got)
	}
}
