package api

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler"
)

// slotsFake answers the waiting queue of a machine; the other slot calls are not used by the jobs model.
type slotsFake struct {
	scheduler.SlotQueue
	tickets []scheduler.Ticket
}

func (f slotsFake) Status(context.Context, string) (scheduler.Status, error) {
	return scheduler.Status{Tickets: f.tickets}, nil
}

func jobsModelHarness(t *testing.T, views []machines.View, tickets []scheduler.Ticket) (*harness, cookies) {
	t.Helper()
	h := newHarnessWith(t, nil, func(_ *repos.Config, o *Options) {
		o.TurnOn = &runners.TurnOnState{}
		o.Machines = turnOnMachinesFake{views: views}
		o.Slots = slotsFake{tickets: tickets}
	})
	owner, _ := h.setup(1, "alice")
	return h, owner
}

func getModel(t *testing.T, h *harness, who cookies, id string) (int, gen.MachineJobsModel) {
	t.Helper()
	res, b := h.do("GET", "/api/v1/machines/"+id+"/jobs-model", nil, who, nil)
	var m gen.MachineJobsModel
	if res.StatusCode == 200 {
		if err := json.Unmarshal(b, &m); err != nil {
			t.Fatalf("decode: %v %s", err, b)
		}
	}
	return res.StatusCode, m
}

// LOOK475 (D718, D721): the jobs model of a machine over the API.
func TestGetMachineJobsModel(t *testing.T) {
	idle := turnOnView("idle", "Idle PC", "windows", 16, 64, false)
	idle.Engine = machines.Engine{Reported: true, Usable: true}
	busy := turnOnView("busy", "Busy box", "linux", 8, 32, false)
	busy.Engine = machines.Engine{Reported: true, Usable: true}
	busy.Settings.JobLimits = map[string]int{"linux": 5}
	busy.RunningJobs = []machines.JobRef{{Repository: "o/r", RunID: 1, Job: "a"}, {Repository: "o/r", RunID: 1, Job: "b"}}
	h, who := jobsModelHarness(t, []machines.View{idle, busy}, []scheduler.Ticket{{GateID: "g1"}, {GateID: "g2"}})

	cases := []struct {
		name  string
		id    string
		check func(t *testing.T, m gen.MachineJobsModel)
		code  int
	}{
		{name: "unknown id is 404", id: "nope", code: 404},
		{name: "a machine with no jobs", id: "idle", code: 200, check: func(t *testing.T, m gen.MachineJobsModel) {
			if m.Now.Linux != nil || m.Now.Windows != nil || m.Now.Macos != nil {
				t.Errorf("now: %+v", m.Now)
			}
			if m.Capacity.Cpus.Used != 0 || m.Capacity.Cpus.Free != m.Budget.Cpus || m.Budget.TotalCpus != 16 || m.Budget.TotalMemoryGb != 64 {
				t.Errorf("capacity %+v budget %+v", m.Capacity, m.Budget)
			}
			if len(m.Systems) != 2 || m.Systems[0].Os != "linux" || m.Systems[1].Os != "windows" {
				t.Errorf("systems: %+v", m.Systems)
			}
			if m.Limits.Linux == nil || m.Limits.Windows == nil || m.Slots != *m.Limits.Linux+*m.Limits.Windows {
				t.Errorf("limits %+v slots %d", m.Limits, m.Slots)
			}
		}},
		{name: "a machine with waiting jobs and a saved limit", id: "busy", code: 200, check: func(t *testing.T, m gen.MachineJobsModel) {
			if m.Limits.Linux == nil || *m.Limits.Linux != 5 || m.Slots != 5 {
				t.Errorf("the saved limit: %+v slots %d", m.Limits, m.Slots)
			}
			if m.Now.Linux == nil || m.Now.Linux.Jobs != 2 || m.Capacity.Cpus.Used != m.Now.Linux.Cpus {
				t.Errorf("now %+v capacity %+v", m.Now, m.Capacity)
			}
			if len(m.Waiting) != 1 || m.Waiting[0].Jobs != 2 || m.Waiting[0].Os != "linux" {
				t.Errorf("waiting: %+v", m.Waiting)
			}
		}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			code, m := getModel(t, h, who, c.id)
			if code != c.code {
				t.Fatalf("status %d, want %d", code, c.code)
			}
			if c.check != nil {
				c.check(t, m)
			}
		})
	}
}

// LOOK475: the pure arithmetic of the model, by case.
func TestBuildJobsModel(t *testing.T) {
	base := jobsModelInput{MachineID: "m", OS: "linux", Cores: 16, MemoryGB: 64, BudgetCPUPct: 50, BudgetMemPct: 50, Docker: true, LinuxContainers: true}
	cases := []struct {
		name        string
		mod         func(in *jobsModelInput)
		cpus, gb    int
		linux, kept int
		slots       int
	}{
		{name: "one system takes every slot", mod: func(*jobsModelInput) {}, cpus: 8, gb: 32, linux: 4, slots: 4},
		{name: "a Windows host gives a third to Windows", mod: func(in *jobsModelInput) { in.OS = "windows" }, cpus: 8, gb: 32, linux: 3, kept: 1, slots: 4},
		{name: "a saved limit wins over the default", mod: func(in *jobsModelInput) { in.Saved = map[string]int{"linux": 9} }, cpus: 8, gb: 32, linux: 9, slots: 9},
		{name: "no Docker keeps a Linux runner", mod: func(in *jobsModelInput) { in.Docker = false }, cpus: 8, gb: 32, linux: 4, slots: 4},
		{name: "a small share still has one slot", mod: func(in *jobsModelInput) { in.BudgetCPUPct, in.BudgetMemPct = 10, 10 }, cpus: 2, gb: 6, linux: 1, slots: 1},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			in := base
			c.mod(&in)
			m := buildJobsModel(in)
			if m.Budget.Cpus != c.cpus || m.Budget.MemoryGb != c.gb {
				t.Errorf("budget %d CPUs %d GB, want %d and %d", m.Budget.Cpus, m.Budget.MemoryGb, c.cpus, c.gb)
			}
			if m.Limits.Linux == nil || *m.Limits.Linux != c.linux {
				t.Errorf("linux limit %v, want %d", m.Limits.Linux, c.linux)
			}
			if c.kept > 0 && (m.Limits.Windows == nil || *m.Limits.Windows != c.kept) {
				t.Errorf("windows limit %v, want %d", m.Limits.Windows, c.kept)
			}
			if m.Slots != c.slots {
				t.Errorf("slots %d, want %d", m.Slots, c.slots)
			}
		})
	}
	t.Run("no Docker has a kept Linux system", func(t *testing.T) {
		in := base
		in.Docker = false
		m := buildJobsModel(in)
		if len(m.Systems) != 1 || m.Systems[0].How != "kept" || m.Systems[0].NoDocker == nil || !*m.Systems[0].NoDocker {
			t.Errorf("systems: %+v", m.Systems)
		}
	})
	t.Run("running jobs add up by system and leave the rest free", func(t *testing.T) {
		in := base
		in.OS = "windows"
		in.Running = []jobUse{{OS: "windows", CPUs: 4, GB: 8}, {OS: "linux", CPUs: 2, GB: 4}, {OS: "linux", CPUs: 2, GB: 4}}
		m := buildJobsModel(in)
		if m.Now.Windows == nil || m.Now.Windows.Jobs != 1 || m.Now.Linux == nil || m.Now.Linux.Jobs != 2 || m.Now.Linux.Cpus != 4 {
			t.Errorf("now: %+v %+v", m.Now.Windows, m.Now.Linux)
		}
		if m.Capacity.Cpus.Used != 8 || m.Capacity.Cpus.Free != 0 || m.Capacity.MemoryGb.Used != 16 || m.Capacity.MemoryGb.Free != 16 {
			t.Errorf("capacity: %+v", m.Capacity)
		}
	})
	t.Run("the WSL line is for a Windows host with Linux containers", func(t *testing.T) {
		in := base
		in.OS = "windows"
		in.WSL = &machines.WSLFacts{ConfigPresent: true, MemoryBytes: 48 << 30}
		m := buildJobsModel(in)
		if m.Wsl == nil || m.Wsl.CapGb == nil || *m.Wsl.CapGb != 48 {
			t.Errorf("wsl: %+v", m.Wsl)
		}
		in.OS = "linux"
		if buildJobsModel(in).Wsl != nil {
			t.Error("a Linux machine has no WSL line")
		}
	})
}
