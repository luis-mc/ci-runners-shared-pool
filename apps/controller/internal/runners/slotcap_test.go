package runners

import (
	"context"
	"errors"
	"strings"
	"testing"
)

// OPS55 R5.73: runners for one repository on a machine never exceed its job slots.
func TestPlanAddRefusesMoreRunnersThanSlots(t *testing.T) {
	ctx := context.Background()
	m := kindMachine("linux", "", false)
	m.JobSlots = 2
	r := newRig(m)
	pool := Scope{Kind: ScopePool}
	if _, err := r.svc.PlanAdd(ctx, AddRequest{OS: "linux", Kind: "persistent", MachineID: "m1", Count: 2, Scope: pool}, "u"); err != nil {
		t.Fatalf("two runners on two slots: %v", err)
	}
	_, err := r.svc.PlanAdd(ctx, AddRequest{OS: "linux", Kind: "persistent", MachineID: "m1", Count: 3, Scope: pool}, "u")
	var re *RefusalError
	if !errors.As(err, &re) || !strings.Contains(re.Reason, "2 job slots") || !strings.Contains(re.Reason, "Job slots") {
		t.Fatalf("three runners on two slots: %v", err)
	}
	m.JobSlots = 0
	r = newRig(m)
	if _, err := r.svc.PlanAdd(ctx, AddRequest{OS: "linux", Kind: "persistent", MachineID: "m1", Count: 5, Scope: pool}, "u"); err != nil {
		t.Fatalf("unknown slots are not checked: %v", err)
	}
}

func TestPeakCountsPoolPlusBusiestRepositoryAndSkipsRegistrationsAndFailed(t *testing.T) {
	rs := []Record{
		{MachineID: "m1", Scope: Scope{Kind: ScopePool}},
		{MachineID: "m1", Scope: Scope{Kind: ScopePool}, State: Failed},
		{MachineID: "m1", Scope: Scope{Kind: "repository", RepositoryID: 7}, PoolRunnerID: "x"},
		{MachineID: "m1", Scope: Scope{Kind: "repository", RepositoryID: 7}},
		{MachineID: "m1", Scope: Scope{Kind: "repository", RepositoryID: 8}},
		{MachineID: "m2", Scope: Scope{Kind: ScopePool}},
	}
	n, key := Peak(rs, "m1")
	if n != 2 || key != "repo:7" {
		t.Fatalf("peak = %d %q", n, key)
	}
}

// CRSP795: a machine whose Linux pool runners are all failed has none usable.
func TestLinuxPoolRunnersCountsOnlyUsable(t *testing.T) {
	mk := func(id string, st State, reason string) Record {
		return Record{ID: id, MachineID: "m1", OS: "linux", Managed: true, Kind: "persistent", Scope: Scope{Kind: ScopePool}, State: st, Reason: reason}
	}
	rs := []Record{mk("p1", Failed, ""), mk("p2", Idle, RemoveFailedPrefix+"stop failed"), mk("p3", Removing, "")}
	if total, usable := LinuxPoolRunners(rs, "m1"); total != 3 || usable != 0 {
		t.Fatalf("total %d usable %d", total, usable)
	}
	rs = append(rs, mk("p4", Idle, ""))
	if total, usable := LinuxPoolRunners(rs, "m1"); total != 4 || usable != 1 {
		t.Fatalf("total %d usable %d", total, usable)
	}
}

// OPS120: the machine's Linux runners are told stuck by their reasons.
func TestLinuxPoolWedgedReadsTheReasonsOfThisMachineOnly(t *testing.T) {
	is := func(s string) bool { return strings.HasPrefix(s, "Docker is stuck") }
	mk := func(machine, reason, failed string) Record {
		return Record{ID: "p", MachineID: machine, OS: "linux", Scope: Scope{Kind: ScopePool}, State: Failed, Reason: reason, FailedReason: failed}
	}
	if LinuxPoolWedged(nil, "m1", is) {
		t.Fatal("no runner, not stuck")
	}
	if LinuxPoolWedged([]Record{mk("m1", "stat the pool volumes: x", "")}, "m1", is) {
		t.Fatal("another reason is not the wedge")
	}
	if LinuxPoolWedged([]Record{mk("m2", "Docker is stuck: x", "")}, "m1", is) {
		t.Fatal("another machine's runner counted")
	}
	if !LinuxPoolWedged([]Record{mk("m1", "", "Docker is stuck: x")}, "m1", is) || !LinuxPoolWedged([]Record{mk("m1", "Docker is stuck: x", "")}, "m1", is) {
		t.Fatal("a stuck runner of the machine must count")
	}
}

// OPS120: a failed pool runner whose clean-up reason says Docker is stuck
// counts, so the doctor names the fix (the owner saw it only as "not clean").
func TestLinuxPoolWedgedCountsTheUncleanReason(t *testing.T) {
	is := func(s string) bool { return strings.HasPrefix(s, "Docker is stuck") }
	r := Record{ID: "p", MachineID: "m1", OS: "linux", Scope: Scope{Kind: ScopePool}, State: Failed, UncleanReason: "Docker is stuck: restart it"}
	if !LinuxPoolWedged([]Record{r}, "m1", is) {
		t.Fatal("an unclean reason of the wedge must count")
	}
	r.UncleanReason = "Clean up now did not finish in 3m0s: a job may still run on it"
	if LinuxPoolWedged([]Record{r}, "m1", is) {
		t.Fatal("the generic reason is not the wedge")
	}
}
