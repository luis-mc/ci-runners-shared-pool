package main

import (
	"context"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

type fakeMachines struct{ views []machines.View }

func (f fakeMachines) List(context.Context) ([]machines.View, error) { return f.views, nil }

func linuxView(allowed, usable bool) machines.View {
	return machines.View{
		Machine:  machines.Machine{ID: "m1", OS: "linux", Arch: "x64", IsController: true, Online: true, State: machines.StateActive},
		Settings: machines.Settings{State: machines.StateActive, JobSlots: 2},
		Backends: []machines.BackendView{
			{Backend: machines.Backend{Name: "persistent", Present: true, Usable: true}, Allowed: true},
			{Backend: machines.Backend{Name: "docker", Present: true, Usable: usable}, Allowed: allowed},
		},
	}
}

// R5.27, R5.9: a machine takes container runners only when its allow list
// names docker; a default machine (persistent only) takes none.
func TestHostsFollowTheAllowList(t *testing.T) {
	ctx := context.Background()
	hosts := func(v machines.View) []string {
		h, err := demandEnv{machines: fakeMachines{[]machines.View{v}}}.Hosts(ctx)
		if err != nil {
			t.Fatal(err)
		}
		var ids []string
		for _, x := range h {
			ids = append(ids, x.MachineID)
		}
		return ids
	}
	if got := hosts(linuxView(false, true)); len(got) != 0 {
		t.Fatalf("not allowed: %v", got)
	}
	if got := hosts(linuxView(true, false)); len(got) != 0 {
		t.Fatalf("not usable: %v", got)
	}
	if got := hosts(linuxView(true, true)); len(got) != 1 || got[0] != "m1" {
		t.Fatalf("allowed: %v", got)
	}
	for name, mod := range map[string]func(*machines.View){
		"offline":  func(v *machines.View) { v.Machine.Online = false },
		"windows":  func(v *machines.View) { v.Machine.OS = "windows" },
		"draining": func(v *machines.View) { v.Settings.State = machines.StateDraining },
		"no slots": func(v *machines.View) { v.Settings.JobSlots = 0 },
	} {
		v := linuxView(true, true)
		mod(&v)
		if got := hosts(v); len(got) != 0 {
			t.Errorf("%s: %v", name, got)
		}
	}
	// CRSP63: a connected machine that is not the controller's own takes
	// runners over the agent link.
	remote := linuxView(true, true)
	remote.Machine.IsController = false
	if got := hosts(remote); len(got) != 1 {
		t.Fatalf("remote machine: %v", got)
	}
	h, _ := demandEnv{machines: fakeMachines{[]machines.View{linuxView(true, true)}}}.Hosts(ctx)
	if h[0].Slots != 2 || h[0].Arch != "x64" {
		t.Fatalf("slot budget and arch: %+v", h[0])
	}
}

func TestRepoNeedsThePoolOn(t *testing.T) {
	ctx := context.Background()
	st := repos.NewMemStore()
	_ = st.UpsertRepository(ctx, repos.Repository{ID: 7, InstallationID: 1, FullName: "alice/demo", Owner: "alice", Name: "demo"})
	_ = st.UpsertRepository(ctx, repos.Repository{ID: 8, InstallationID: 1, FullName: "alice/off", Owner: "alice", Name: "off"})
	_ = st.SetRepositoryPool(ctx, 7, true, "t", time.Now())
	pol := repos.DefaultPolicy()
	pol.AllowForkPRs = true
	_ = st.UpsertPolicy(ctx, 7, pol)
	env := demandEnv{repos: st}
	r, on, err := env.Repo(ctx, "Alice/Demo")
	if err != nil || !on || r.Scope.RepositoryID != 7 || !r.AllowFork {
		t.Fatalf("pool on: %+v %v %v", r, on, err)
	}
	if _, on, _ := env.Repo(ctx, "alice/off"); on {
		t.Fatal("pool off")
	}
	if _, on, _ := env.Repo(ctx, "alice/none"); on {
		t.Fatal("unknown")
	}
}

// CRSP127, runners R5.47: a Windows machine whose engine runs Linux containers
// is a host for container runners once the container backend is allowed.
func TestHostsTakeAWindowsMachineWithLinuxContainers(t *testing.T) {
	win := func(containerOS string, usable, allowed bool) machines.View {
		v := linuxView(allowed, usable)
		v.Machine.OS = "windows"
		v.Engine = machines.Engine{Reported: true, Usable: containerOS != "", Kind: "docker-desktop", ContainerOS: containerOS}
		return v
	}
	count := func(v machines.View) int {
		h, err := demandEnv{machines: fakeMachines{[]machines.View{v}}}.Hosts(context.Background())
		if err != nil {
			t.Fatal(err)
		}
		return len(h)
	}
	if count(win("linux", true, true)) != 1 {
		t.Error("Windows with Linux containers, allowed: not a host")
	}
	if count(win("linux", true, false)) != 0 {
		t.Error("not allowed: a host")
	}
	if count(win("windows", true, true)) != 0 || count(win("", true, true)) != 0 {
		t.Error("Windows without Linux containers: a host")
	}
}

// CRSP_RUNS_ON_LINUX is written for pool-on repositories once such a machine exists
// (it serves linux with the arch label and the pool label); without the
// allowed container backend it serves only windows.
func TestLinuxVariableServedByWindowsWithLinuxContainers(t *testing.T) {
	v := linuxView(true, true)
	v.Machine.OS = "windows"
	v.Engine = machines.Engine{Reported: true, Usable: true, ContainerOS: "linux"}
	v.Machine.Accepting = true
	if got := servedOSes(v); len(got) != 2 || got[0] != "Windows" || got[1] != "Linux" {
		t.Fatalf("served %v", got)
	}
	up := upByOS([]machines.View{v})
	if !up["Linux"] || !up["Windows"] {
		t.Fatalf("up %v", up)
	}
	v.Backends[1].Allowed = false
	if got := servedOSes(v); len(got) != 1 || got[0] != "Windows" {
		t.Fatalf("not allowed: %v", got)
	}
	v.Backends[1].Allowed = true
	v.Engine.ContainerOS = "windows"
	if got := servedOSes(v); len(got) != 1 {
		t.Fatalf("windows containers: %v", got)
	}
}

// CRSP815: a host carries the room of its pool (pool size, else what it
// reported), so a job that asks for more waits.
func TestHostsCarryTheRoomOfThePool(t *testing.T) {
	ctx := context.Background()
	v := linuxView(true, true)
	v.Machine.Facts.Threads = 12
	v.Machine.Facts.MemoryBytes = 32 << 30
	h, _ := demandEnv{machines: fakeMachines{[]machines.View{v}}}.Hosts(ctx)
	if h[0].CPUs != 12 || h[0].MemoryGiB != 32 {
		t.Fatalf("reported room: %+v", h[0])
	}
	v.Settings.PoolCPUs, v.Settings.PoolMemoryGiB = 6, 16
	h, _ = demandEnv{machines: fakeMachines{[]machines.View{v}}}.Hosts(ctx)
	if h[0].CPUs != 6 || h[0].MemoryGiB != 16 {
		t.Fatalf("pool size: %+v", h[0])
	}
}

// LOOK511, CRSP859: the most jobs at once the person chose reaches the demand loop as the least of it and what the share holds;
// Automatic and an old number equal to what the share holds leave no limit.
func TestLinuxAtOnceLimitFromTheRule(t *testing.T) {
	v := machines.View{Machine: machines.Machine{ID: "m1", Facts: machines.Facts{Cores: 16, MemoryBytes: 32 << 30}},
		Settings: machines.Settings{BudgetCPUPct: 50, BudgetMemoryPct: 50}}
	// 8 CPUs and 16 GB hold 4 typical Linux jobs (2 CPUs, 4 GB).
	two, nine := 2, 9
	cases := []struct {
		name string
		st   runners.ProposalState
		want int // -1: no limit
	}{
		{"automatic", runners.ProposalState{Linux: &runners.LinuxRule{Enabled: true}}, -1},
		{"lower than the share", runners.ProposalState{Linux: &runners.LinuxRule{Enabled: true, MaxAtOnce: &two}}, 2},
		{"higher than the share is capped by it", runners.ProposalState{Linux: &runners.LinuxRule{Enabled: true, MaxAtOnce: &nine}}, 4},
		{"the old number equal to the share is automatic", runners.ProposalState{Containers: 4}, -1},
		{"another old number is the limit", runners.ProposalState{Containers: 3}, 3},
	}
	for _, c := range cases {
		got := linuxAtOnceLimit(v, c.st)
		switch {
		case c.want < 0 && got != nil, c.want >= 0 && (got == nil || *got != c.want):
			t.Errorf("%s: got %v, want %d", c.name, got, c.want)
		}
	}
}
