package runners

import (
	"context"
	"errors"
	"testing"
)

// LOOK433 (port T7, R3-4, D807): the planned runners are made the moment their machine is Ready.

func TestPlannedForWindowsNativeMacTwoTartVMs(t *testing.T) {
	if r, ok := PlannedFor("windows"); !ok || r.Kind != "persistent" || r.Count != 1 {
		t.Fatalf("windows %+v", r)
	}
	if r, ok := PlannedFor("macos"); !ok || r.Kind != "ephemeral" || r.Count != 2 {
		t.Fatalf("macos %+v", r)
	}
	if _, ok := PlannedFor("linux"); ok {
		t.Fatal("linux jobs run in fresh containers; no planned runner")
	}
}

func TestSyncPlannedMakesRunnersWhenTheMachineIsReady(t *testing.T) {
	ctx := context.Background()
	s := &TurnOnState{}
	if err := s.Plan(ctx, "win", "owner"); err != nil {
		t.Fatal(err)
	}
	_ = s.Plan(ctx, "win", "owner") // twice keeps one
	_ = s.Plan(ctx, "mac", "owner")
	if ids, _ := s.Planned(ctx); len(ids) != 2 {
		t.Fatalf("planned %v", ids)
	}
	var asked []string
	mk := func(_ context.Context, id string, r PlannedRunner) error {
		asked = append(asked, id+":"+r.Kind)
		return nil
	}
	machines := []PlannedMachine{{ID: "win", OS: "windows"}, {ID: "mac", OS: "macos", Ready: true}, {ID: "other", OS: "windows", Ready: true}}
	if _, err := s.SyncPlanned(ctx, machines, mk); err != nil {
		t.Fatal(err)
	}
	if len(asked) != 1 || asked[0] != "mac:ephemeral" {
		t.Fatalf("asked %v: only the Ready planned Mac", asked)
	}
	// The Windows machine turns Ready: its runner is made with no second Turn on; the Mac is not asked twice.
	machines[0].Ready = true
	if _, err := s.SyncPlanned(ctx, machines, mk); err != nil {
		t.Fatal(err)
	}
	if len(asked) != 2 || asked[1] != "win:persistent" {
		t.Fatalf("asked %v", asked)
	}
	// A machine that has its runner already gets none.
	if due := DueRunners([]string{"win"}, []PlannedMachine{{ID: "win", OS: "windows", Ready: true, HasRunner: true}}); len(due) != 0 {
		t.Fatalf("due %v", due)
	}
}

func TestSyncPlannedTriesAFailedMakeAgain(t *testing.T) {
	ctx := context.Background()
	s := &TurnOnState{}
	_ = s.Plan(ctx, "win", "owner")
	machines := []PlannedMachine{{ID: "win", OS: "windows", Ready: true}}
	calls := 0
	fail := func(context.Context, string, PlannedRunner) error { calls++; return errors.New("agent away") }
	if _, err := s.SyncPlanned(ctx, machines, fail); err == nil {
		t.Fatal("want the error")
	}
	if _, err := s.SyncPlanned(ctx, machines, fail); err == nil || calls != 2 {
		t.Fatalf("calls %d: a failed make is tried again", calls)
	}
}

func TestKeptRunnerSettingsAndChoices(t *testing.T) {
	ctx := context.Background()
	s := &TurnOnState{}
	if v, _ := s.KeptRunners(ctx); v != DefaultKeptRunnerSettings {
		t.Fatalf("default %+v", v)
	}
	days := 3
	if v, err := s.SetKeptRunners(ctx, nil, &days, "owner"); err != nil || v.RecycleJobs != 100 || v.RecycleDays != 3 {
		t.Fatalf("set %+v %v", v, err)
	}
	zero := 0
	if _, err := s.SetKeptRunners(ctx, &zero, nil, "owner"); !errors.Is(err, ErrBadRecycle) {
		t.Fatalf("err %v", err)
	}
	if err := s.SetLinuxContainers(ctx, "pc", false, "owner"); err != nil {
		t.Fatal(err)
	}
	if v, _ := s.LinuxContainers(ctx); v["pc"] {
		t.Fatalf("switch %v", v)
	}
	_, _ = s.MergeChoices(ctx, 7, ReviewChoices{Ticked: map[string]bool{"a": true}}, "owner")
	c, _ := s.MergeChoices(ctx, 7, ReviewChoices{Machine: map[string]string{"windows": "win"}}, "owner")
	if !c.Ticked["a"] || c.Machine["windows"] != "win" || c.Hosted == nil {
		t.Fatalf("choices %+v", c)
	}
	if c, _ := s.Choices(ctx, 8); len(c.Ticked) != 0 {
		t.Fatalf("other repository %+v", c)
	}
}

func TestDesktopMark(t *testing.T) {
	ctx := context.Background()
	s := &TurnOnState{}
	if err := s.SetDesktop(ctx, "office", true, "owner"); err != nil {
		t.Fatal(err)
	}
	if got, _ := s.Desktops(ctx); !got["office"] || got["other"] {
		t.Fatalf("office marked, other not: %v", got)
	}
	if err := s.SetDesktop(ctx, "office", false, "owner"); err != nil {
		t.Fatal(err)
	}
	if got, _ := s.Desktops(ctx); len(got) != 0 {
		t.Fatalf("unmarked: %v", got)
	}
}
