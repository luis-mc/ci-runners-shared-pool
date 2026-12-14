package runners

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"
)

// scriptAgent wraps the fake agent so a test can make each call fail or watch it.
type scriptAgent struct {
	*fakeAgent
	remove func(RemoveRequest) error
	stop   func(svc string) error
	clean  func(svc string) error
	calls  int
}

func (a *scriptAgent) RemoveRunner(ctx context.Context, m string, req RemoveRequest) error {
	a.calls++
	if a.remove != nil {
		if err := a.remove(req); err != nil {
			return err
		}
	}
	return a.fakeAgent.RemoveRunner(ctx, m, req)
}

func (a *scriptAgent) StopService(ctx context.Context, m, svc string) error {
	a.calls++
	if a.stop != nil {
		if err := a.stop(svc); err != nil {
			return err
		}
	}
	return a.fakeAgent.StopService(ctx, m, svc)
}

func (a *scriptAgent) CleanUp(ctx context.Context, m, svc string) error {
	a.calls++
	if a.clean != nil {
		if err := a.clean(svc); err != nil {
			return err
		}
	}
	return a.fakeAgent.CleanUp(ctx, m, svc)
}

func scripted(r *rig) *scriptAgent {
	a := &scriptAgent{fakeAgent: r.ag}
	r.svc.Agent = a
	return a
}

func (r *rig) plan(t *testing.T, id string) RemovalPlan {
	t.Helper()
	p, err := r.svc.RemovalPlanOf(context.Background(), id)
	if err != nil {
		t.Fatalf("no plan: %v", err)
	}
	return p
}

func stepStates(p RemovalPlan) map[RemovalStepState]int {
	out := map[RemovalStepState]int{}
	for _, s := range p.Steps {
		out[s.State]++
	}
	return out
}

// CRSP810 goal 1: the plan is fixed at start (five steps for each registration,
// one for the pool runner), every step ends done, the total never changes and
// the plan stays readable after the record is gone.
func TestRemovalPlanIsFixedAtStartAndReadableAfter(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b")}
	r, p := poolRig(t, &repos)
	a := scripted(r)
	var totals []int
	a.stop = func(string) error {
		totals = append(totals, r.plan(t, p.ID).Total)
		return nil
	}
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	before := r.plan(t, p.ID)
	if before.Total != 11 || before.State != RemovalRunning || stepStates(before)[StepWaiting] != 11 {
		t.Fatalf("plan at start = %+v", before)
	}
	if err := finish(ctx); err != nil {
		t.Fatal(err)
	}
	for _, n := range totals {
		if n != 11 {
			t.Errorf("total changed to %d while running", n)
		}
	}
	after := r.plan(t, p.ID)
	if after.State != RemovalDone || !after.RecordGone || after.Total != 11 || stepStates(after)[StepDone] != 11 {
		t.Errorf("plan after = %+v", after)
	}
	if left := r.list(t); len(left) != 0 {
		t.Errorf("records left: %+v", left)
	}
	r.clock = r.clock.Add(RemovalKeep + time.Minute)
	if _, err := r.svc.RemovalPlanOf(ctx, p.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("the plan stays after its keep time: %v", err)
	}
}

// CRSP810 goal 2: removal starts from any state of the registrations and the
// runner and always finishes.
func TestRemovalStartsFromAnyState(t *testing.T) {
	for _, st := range []State{Idle, Offline, Failed, Paused, Draining, Removing, Updating} {
		t.Run(string(st), func(t *testing.T) {
			ctx := context.Background()
			repos := []PoolRepo{repo(1, "a"), repo(2, "b")}
			r, p := poolRig(t, &repos)
			offlineKids(t, r, p)
			for _, rec := range append(r.kids(t), p) {
				if err := r.store.SetRunnerState(ctx, rec.ID, st, "start state"); err != nil {
					t.Fatal(err)
				}
			}
			_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
			if err != nil {
				t.Fatal(err)
			}
			if err := finish(ctx); err != nil {
				t.Fatalf("removal from %s: %v", st, err)
			}
			if left := r.list(t); len(left) != 0 {
				t.Errorf("records left: %+v", left)
			}
		})
	}
}

// CRSP810 goal 2: a runner that failed to start is removed with its own plan.
func TestRemovalOfAFailedPersistentRunner(t *testing.T) {
	r := newRig(machine("linux", "x64", true))
	rec := r.add(t)
	ctx := context.Background()
	if err := r.store.SetRunnerState(ctx, rec.ID, Failed, "never started"); err != nil {
		t.Fatal(err)
	}
	_, finish, err := r.svc.BeginRemove(ctx, rec.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	if err := finish(ctx); err != nil {
		t.Fatal(err)
	}
	p := r.plan(t, rec.ID)
	if p.State != RemovalDone || p.Steps[0].State != StepSkipped {
		t.Errorf("plan = %+v", p)
	}
}

// CRSP810 goal 3 and 4: a service that already is gone counts as done; a step
// that fails keeps what was done, says the step, and Retry resumes the same plan.
func TestFailedStepKeepsWhatWasDoneAndRetryResumes(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b"), repo(3, "c")}
	r, p := poolRig(t, &repos)
	offlineKids(t, r, p)
	kids := r.kids(t)
	a := scripted(r)
	stuck := kids[1].ServiceName
	a.stop = func(svc string) error {
		if svc == stuck {
			return errors.New("Cannot stop the service on computer '.'")
		}
		return nil
	}
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	if err := finish(ctx); err == nil {
		t.Fatal("the removal must fail while a service will not stop")
	}
	pl := r.plan(t, p.ID)
	if pl.State != RemovalFailed || !pl.CanRetry() || pl.Total != 16 || !strings.Contains(pl.Reason, "stop "+kids[1].Name) {
		t.Fatalf("plan = %+v", pl)
	}
	if len(r.gh.deleted) != 3 {
		t.Errorf("registrations deleted on GitHub = %d, want 3 (nothing is given back)", len(r.gh.deleted))
	}
	if left := r.list(t); len(left) != 2 {
		t.Errorf("records left = %d, want the pool runner and the stuck registration", len(left))
	}
	rec, _ := r.store.GetRunner(ctx, p.ID)
	if !strings.HasPrefix(rec.Reason, RemoveFailedPrefix) {
		t.Errorf("reason = %q", rec.Reason)
	}
	v, err := r.svc.GetView(ctx, p.ID)
	if err != nil || v.State != Failed || v.Removal == nil || v.CanStart {
		t.Errorf("view = %+v %v", v, err)
	}
	if _, err := r.svc.StartRunner(ctx, p.ID, "u"); err == nil {
		t.Error("Start is offered for a runner whose removal failed")
	}
	// Retry.
	a.stop = nil
	removedBefore := len(r.ag.removed)
	_, finish, err = r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	if err := finish(ctx); err != nil {
		t.Fatal(err)
	}
	if len(r.ag.removed) != removedBefore+0 && len(r.ag.removed) > removedBefore+1 {
		t.Errorf("the retry did the finished steps again: %d agent removals", len(r.ag.removed)-removedBefore)
	}
	pl = r.plan(t, p.ID)
	if pl.State != RemovalDone || pl.Total != 16 || pl.Attempt != 2 {
		t.Errorf("plan after retry = %+v", pl)
	}
	if left := r.list(t); len(left) != 0 {
		t.Errorf("records left: %+v", left)
	}
}

// CRSP810 goal 3: a service, folder or registration that is already gone is done.
func TestGoneThingsCountAsDone(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	a := scripted(r)
	a.remove = func(RemoveRequest) error { return errors.New("runner not found") }
	a.stop = func(string) error { return errors.New("Cannot find any service with service name x") }
	a.clean = func(string) error { return errors.New("the folder does not exist") }
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	if err := finish(ctx); err != nil {
		t.Fatal(err)
	}
	if pl := r.plan(t, p.ID); pl.State != RemovalDone {
		t.Errorf("plan = %+v", pl)
	}
}

// CRSP810 goal 2 and 6: a stuck pool container does not hold the removal: the
// registration is deleted on GitHub with the controller's own access, the
// machine side fails with "Docker is stuck", and no step says a job may run.
func TestStuckDockerEndsTheMachineStepsWithTheFix(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b")}
	r, p := poolRig(t, &repos)
	offlineKids(t, r, p)
	a := scripted(r)
	a.remove = func(RemoveRequest) error {
		return errors.New("Docker is stuck: a process in the Linux pool cannot be ended")
	}
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	err = finish(ctx)
	if err == nil || !strings.Contains(err.Error(), "Docker is stuck: restart Docker Desktop") || strings.Contains(err.Error(), "a job may still run") {
		t.Fatalf("err = %v", err)
	}
	if a.calls != 1 {
		t.Errorf("the agent was asked %d times, want once: a stuck machine is not asked again", a.calls)
	}
	if len(r.gh.deleted) != 2 {
		t.Errorf("GitHub deletes = %d, want both registrations", len(r.gh.deleted))
	}
	pl := r.plan(t, p.ID)
	if pl.State != RemovalFailed || !strings.Contains(pl.Reason, "Docker is stuck: restart Docker Desktop") {
		t.Errorf("plan = %+v", pl)
	}
}

// CRSP810 goal 5: Stop after the current step ends the plan as stopped, nothing
// is undone, and Retry finishes it.
func TestStopAfterTheCurrentStep(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b")}
	r, p := poolRig(t, &repos)
	offlineKids(t, r, p)
	a := scripted(r)
	asked := false
	a.stop = func(string) error {
		if !asked {
			asked = true
			if _, err := r.svc.StopRemoval(ctx, p.ID, "u"); err != nil {
				t.Error(err)
			}
		}
		return nil
	}
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	if err := finish(ctx); err == nil {
		t.Fatal("a stopped removal is not finished")
	}
	pl := r.plan(t, p.ID)
	if pl.State != RemovalStopped || !pl.CanRetry() || stepStates(pl)[StepWaiting] == 0 {
		t.Fatalf("plan = %+v", pl)
	}
	if len(r.list(t)) == 0 {
		t.Fatal("a stopped removal deleted everything")
	}
	a.stop = nil
	_, finish, err = r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	if err := finish(ctx); err != nil {
		t.Fatal(err)
	}
	if pl := r.plan(t, p.ID); pl.State != RemovalDone {
		t.Errorf("plan = %+v", pl)
	}
	if _, err := r.svc.StopRemoval(ctx, p.ID, "u"); err == nil {
		t.Error("Stop on a finished removal is refused")
	}
}

// CRSP810 goal 4: a removal nobody drives any more never stays "removing".
func TestStuckRemovalIsSettledAsFailed(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	if _, _, err := r.svc.BeginRemove(ctx, p.ID, true, "u"); err != nil { // finish never runs
		t.Fatal(err)
	}
	if got, _ := r.svc.SettleStuckRemovals(ctx, time.Minute, "t"); len(got) != 0 {
		t.Fatalf("settled at first sight: %v", got)
	}
	r.clock = r.clock.Add(2 * time.Minute)
	got, err := r.svc.SettleStuckRemovals(ctx, time.Minute, "t")
	if err != nil || len(got) != 1 {
		t.Fatalf("settled = %v %v", got, err)
	}
	v, err := r.svc.GetView(ctx, p.ID)
	if err != nil || v.State != Failed || !strings.Contains(v.Reason, "Retry") {
		t.Errorf("view = %s %q %v", v.State, v.Reason, err)
	}
	if pl := r.plan(t, p.ID); pl.State != RemovalFailed {
		t.Errorf("plan = %+v", pl)
	}
}
