package runners

import (
	"context"
	"errors"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerfit"
)

type fakeFit struct {
	facts FitFacts
	err   error
	os    string // the system the last call asked about
}

func (f *fakeFit) FitFacts(_ context.Context, _ Machine, os string) (FitFacts, error) {
	f.os = os
	return f.facts, f.err
}

func fitTable() []runnerfit.Class {
	return []runnerfit.Class{{Name: "small", CPUs: 2, MemoryGiB: 4}, {Name: "medium", CPUs: 4, MemoryGiB: 8}, {Name: "large", CPUs: 8, MemoryGiB: 16}}
}

func fitRig(m Machine, cpus int, mem float64) (*rig, *fakeFit) {
	r := newRig(m)
	ff := &fakeFit{facts: FitFacts{Table: fitTable(), Budget: runnerfit.Budget{Known: true, CPUs: cpus, MemoryGiB: mem, Basis: runnerfit.BasisMeasured}}}
	r.svc.RoomSource = ff
	return r, ff
}

func putRunner(t *testing.T, r *rig, id, os, kind string, size SizeClass, mut func(*Record)) {
	t.Helper()
	rec := Record{ID: id, Name: id, MachineID: "m1", OS: os, Kind: kind, SizeClass: size, Scope: Scope{Kind: ScopePool}, State: Idle}
	if mut != nil {
		mut(&rec)
	}
	if err := r.store.InsertRunner(context.Background(), rec); err != nil {
		t.Fatal(err)
	}
}

func TestPlanAddRefusesMoreThanFitsAndAddsNothing(t *testing.T) {
	ctx := context.Background()
	r, _ := fitRig(kindMachine("linux", "", false), 8, 16)
	req := AddRequest{OS: "linux", Kind: "persistent", MachineID: "m1", Count: 4, Scope: Scope{Kind: ScopePool}}
	_, err := r.svc.PlanAdd(ctx, req, "u")
	var fe *FitError
	if !errors.As(err, &fe) {
		t.Fatalf("err = %v", err)
	}
	if want := "box has room for 2 more medium runners; asked for 4"; fe.Error() != want {
		t.Fatalf("message %q, want %q", fe.Error(), want)
	}
	if fe.FitsMore != 2 || fe.Asked != 4 {
		t.Fatalf("%+v", fe)
	}
	if all, _ := r.store.ListRunners(ctx, Filter{}); len(all) != 0 {
		t.Fatalf("a partial add left %d runners", len(all))
	}
	req.Count = 2
	if _, err := r.svc.PlanAdd(ctx, req, "u"); err != nil {
		t.Fatalf("exactly what fits: %v", err)
	}
}

func TestPlanAddCountsWhatIsAlreadyThere(t *testing.T) {
	ctx := context.Background()
	r, _ := fitRig(kindMachine("linux", "", false), 8, 16)
	putRunner(t, r, "a", "linux", "persistent", SizeMedium, nil)
	// A hidden registration and a failed runner reserve nothing.
	putRunner(t, r, "reg", "linux", "persistent", SizeMedium, func(x *Record) { x.PoolRunnerID = "a" })
	putRunner(t, r, "dead", "linux", "persistent", SizeXL, func(x *Record) { x.State = Failed })
	req := AddRequest{OS: "linux", Kind: "persistent", MachineID: "m1", Count: 2, Scope: Scope{Kind: ScopePool}}
	var fe *FitError
	if _, err := r.svc.PlanAdd(ctx, req, "u"); !errors.As(err, &fe) || fe.FitsMore != 1 {
		t.Fatalf("err = %v", err)
	}
	req.Count = 1
	if _, err := r.svc.PlanAdd(ctx, req, "u"); err != nil {
		t.Fatal(err)
	}
}

func TestPlanAddTakesTheSizeAndChecksIt(t *testing.T) {
	ctx := context.Background()
	r, _ := fitRig(kindMachine("linux", "", false), 8, 16)
	req := AddRequest{OS: "linux", Kind: "persistent", MachineID: "m1", Count: 2, Size: "large", Scope: Scope{Kind: ScopePool}}
	var fe *FitError
	if _, err := r.svc.PlanAdd(ctx, req, "u"); !errors.As(err, &fe) || fe.FitsMore != 1 {
		t.Fatalf("err = %v", err)
	}
	req.Count = 1
	p, err := r.svc.PlanAdd(ctx, req, "u")
	if err != nil {
		t.Fatal(err)
	}
	if len(p.Adds) != 1 || p.Adds[0].SizeClass != SizeLarge {
		t.Fatalf("adds %+v", p.Adds)
	}
	req.Size = "huge"
	if _, err := r.svc.PlanAdd(ctx, req, "u"); err == nil {
		t.Fatal("an unknown size is refused")
	}
}

func TestPlanAddNoCheckWithoutSourceOrBudget(t *testing.T) {
	ctx := context.Background()
	m := kindMachine("linux", "", false)
	r := newRig(m)
	req := AddRequest{OS: "linux", Kind: "persistent", MachineID: "m1", Count: 9, Scope: Scope{Kind: ScopePool}}
	if _, err := r.svc.PlanAdd(ctx, req, "u"); err != nil {
		t.Fatalf("no source: %v", err)
	}
	r, ff := fitRig(m, 0, 0)
	ff.facts.Budget = runnerfit.Budget{}
	if _, err := r.svc.PlanAdd(ctx, req, "u"); err != nil {
		t.Fatalf("budget not known: %v", err)
	}
	ff.err = errors.New("boom")
	if _, err := r.svc.PlanAdd(ctx, req, "u"); err == nil {
		t.Fatal("a source that fails must not let the add through unchecked")
	}
}

func TestPlanAddEphemeralCountsCeilingSlots(t *testing.T) {
	ctx := context.Background()
	m := kindMachine("windows", "linux", true)
	r, _ := fitRig(m, 8, 16)
	putRunner(t, r, "e1", "linux", "ephemeral", SizeMedium, nil)
	req := AddRequest{OS: "linux", Kind: "ephemeral", MachineID: "m1", Count: 2, Scope: Scope{Kind: ScopePool}}
	var fe *FitError
	if _, err := r.svc.PlanAdd(ctx, req, "u"); !errors.As(err, &fe) || fe.FitsMore != 1 {
		t.Fatalf("err = %v", err)
	}
}

func TestFitAnswerForWindowsHostSharesTheDockerVM(t *testing.T) {
	ctx := context.Background()
	m := kindMachine("windows", "linux", true)
	r, ff := fitRig(m, 16, 32)
	ff.facts.Budget.DockerMemoryGiB = 8
	putRunner(t, r, "w1", "windows", "persistent", SizeMedium, nil)
	a, err := r.svc.Fit(ctx, "m1", "linux", "persistent", "")
	if err != nil {
		t.Fatal(err)
	}
	if ff.os != "linux" || a.Class != "medium" || a.FitsMore != 1 || a.HeldMemoryGiB != 8 {
		t.Fatalf("%+v", a)
	}
	putRunner(t, r, "l1", "linux", "persistent", SizeMedium, nil)
	a, _ = r.svc.Fit(ctx, "m1", "linux", "persistent", "")
	if a.FitsMore != 0 || a.Short != runnerfit.ShortDocker {
		t.Fatalf("%+v", a)
	}
	a, _ = r.svc.Fit(ctx, "m1", "windows", "persistent", "medium")
	if a.FitsMore != 2 {
		t.Fatalf("windows runners do not use the VM: %+v", a)
	}
}

func TestFitDefaultsToTheMachinesSystemAndPersistent(t *testing.T) {
	r, ff := fitRig(kindMachine("linux", "", false), 8, 16)
	a, err := r.svc.Fit(context.Background(), "m1", "", "", "")
	if err != nil || ff.os != "linux" || a.OS != "linux" || a.Kind != "persistent" || a.Class != "medium" {
		t.Fatalf("%+v %v", a, err)
	}
}

func TestFitRefusesWhatIsNotAnswerable(t *testing.T) {
	ctx := context.Background()
	r, _ := fitRig(kindMachine("linux", "", false), 8, 16)
	if _, err := r.svc.Fit(ctx, "m1", "linux", "persistent", "huge"); err == nil {
		t.Fatal("unknown size")
	}
	if _, err := r.svc.Fit(ctx, "m1", "linux", "bogus", ""); err == nil {
		t.Fatal("unknown kind")
	}
	if _, err := r.svc.Fit(ctx, "nope", "linux", "persistent", ""); err == nil {
		t.Fatal("unknown machine")
	}
	r.svc.RoomSource = nil
	if _, err := r.svc.Fit(ctx, "m1", "linux", "persistent", ""); err == nil {
		t.Fatal("no source")
	}
}

func TestCheckSizeChange(t *testing.T) {
	ctx := context.Background()
	r, _ := fitRig(kindMachine("linux", "", false), 12, 24)
	putRunner(t, r, "a", "linux", "persistent", SizeMedium, nil)
	putRunner(t, r, "b", "linux", "persistent", SizeMedium, nil)
	if err := r.svc.CheckSizeChange(ctx, "a", "large"); err != nil {
		t.Fatalf("%v", err)
	}
	var fe *FitError
	if err := r.svc.CheckSizeChange(ctx, "a", "xl"); err == nil {
		t.Fatal("xl is not in the table")
	}
	r.svc.RoomSource.(*fakeFit).facts.Table = append(fitTable(), runnerfit.Class{Name: "xl", CPUs: 16, MemoryGiB: 32})
	if err := r.svc.CheckSizeChange(ctx, "a", "xl"); !errors.As(err, &fe) {
		t.Fatalf("%v", err)
	}
	if err := r.svc.CheckSizeChange(ctx, "gone", "large"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("%v", err)
	}
}

func TestBudgetOver(t *testing.T) {
	ctx := context.Background()
	r, ff := fitRig(kindMachine("linux", "", false), 8, 16)
	putRunner(t, r, "a", "linux", "persistent", SizeMedium, nil)
	putRunner(t, r, "b", "linux", "persistent", SizeMedium, nil)
	if _, over, err := r.svc.BudgetOver(ctx, "m1"); err != nil || over {
		t.Fatalf("full is not over: %v %v", over, err)
	}
	ff.facts.Budget.CPUs, ff.facts.Budget.MemoryGiB = 4, 8
	o, over, err := r.svc.BudgetOver(ctx, "m1")
	if err != nil || !over || o.CPUs != 4 || o.MemoryGiB != 8 {
		t.Fatalf("%+v %v %v", o, over, err)
	}
	if all, _ := r.store.ListRunners(ctx, Filter{}); len(all) != 2 {
		t.Fatal("the report removed a runner")
	}
}
