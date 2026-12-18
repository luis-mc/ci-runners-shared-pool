package repos

import (
	"context"
	"testing"
)

type fakePlacer struct {
	new     []TurnOnRunner
	planned []string
}

func (f *fakePlacer) NewRunners(context.Context, Repository) ([]TurnOnRunner, error) {
	return f.new, nil
}
func (f *fakePlacer) PlanRunners(_ context.Context, _ Repository, id, _ string) error {
	f.planned = append(f.planned, id)
	return nil
}

// LOOK433 (port T7, D781): Turn on sets up the runners itself: one add_runner step per machine with no runner yet,
// and its apply records the machine so the runners are made when it is Ready.
func TestTurnOnPlansAndAppliesAddRunnerSteps(t *testing.T) {
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	f := &fakePlacer{new: []TurnOnRunner{{MachineID: "m-win", MachineName: "winbuild", OS: "windows"}}}
	e.svc.SetTurnOn(f)
	plan, err := e.svc.PlanChanges(ctx, adminP, []Change{{RepositoryID: 100, Pool: true}})
	if err != nil {
		t.Fatal(err)
	}
	var add *Step
	for i, st := range plan.Steps {
		if st.Action == ActAddRunner {
			add = &plan.Steps[i]
		}
	}
	if add == nil || add.Target != "m-win" || add.Text != "Set up a Windows runner on winbuild, sized by crsp" {
		t.Fatalf("steps %+v", plan.Steps)
	}
	if _, err := e.svc.ApplyPlan(ctx, adminP, plan.ID, yesIDs(plan)); err != nil {
		t.Fatal(err)
	}
	if len(f.planned) != 1 || f.planned[0] != "m-win" {
		t.Fatalf("planned %v", f.planned)
	}
	// Turning the pool off plans no runner.
	off, err := e.svc.PlanChanges(ctx, adminP, []Change{{RepositoryID: 100, Pool: false}})
	if err != nil {
		t.Fatal(err)
	}
	for _, st := range off.Steps {
		if st.Action == ActAddRunner {
			t.Fatalf("pool off planned %+v", st)
		}
	}
}
