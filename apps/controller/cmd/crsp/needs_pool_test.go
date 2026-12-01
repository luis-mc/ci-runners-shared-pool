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
