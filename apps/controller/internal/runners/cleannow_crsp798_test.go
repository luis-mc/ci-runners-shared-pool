package runners

import (
	"context"
	"strings"
	"testing"
	"time"
)

func (r *rig) cleanEvents(subject string) []string {
	var out []string
	for _, e := range r.au.entries {
		if strings.Contains(e, "|"+ActionCleanStep+"|") && strings.Contains(e, "|"+subject+"|") {
			out = append(out, e)
		}
	}
	return out
}

// CRSP798: a Clean up now the agent answers ends clean: the flag goes, the
// runner takes jobs, and each step is an event.
func TestCleanNowEndsCleanWithAnEventForEachStep(t *testing.T) {
	ctx := context.Background()
	r := newRig(kindMachine("linux", "", true))
	rec := addPersistent(t, r)
	if err := r.svc.ReportClean(ctx, "m1", rec.Name, 0, "left C:/work/x (in use)"); err != nil {
		t.Fatal(err)
	}
	if _, err := r.svc.RequestCleanNow(ctx, rec.ID, "luis"); err != nil {
		t.Fatal(err)
	}
	if err := r.svc.ReportClean(ctx, "m1", rec.Name, 0, ""); err != nil {
		t.Fatal(err)
	}
	if r.svc.CleanNowPending("m1", rec.Name) || r.svc.Unclean(ctx, "m1", rec.Name) != "" {
		t.Fatal("the runner is not clean again")
	}
	ev := strings.Join(r.cleanEvents(rec.ID), "\n")
	for _, want := range []string{"clean-up started", "is clean and takes jobs again"} {
		if !strings.Contains(ev, want) {
			t.Errorf("events lack %q:\n%s", want, ev)
		}
	}
	if !r.au.has("runner.clean_now") {
		t.Errorf("no ask event: %v", r.au.entries)
	}
}

// CRSP798: an agent that reports a held file ends the ask as failed with that
// reason, which is also the runner's reason.
func TestCleanNowEndsFailedWithTheAgentsReason(t *testing.T) {
	ctx := context.Background()
	r := newRig(kindMachine("linux", "", true))
	rec := addPersistent(t, r)
	_ = r.svc.ReportClean(ctx, "m1", rec.Name, 0, "left C:/work/x")
	if _, err := r.svc.RequestCleanNow(ctx, rec.ID, "luis"); err != nil {
		t.Fatal(err)
	}
	why := "left C:/work/x (in use), held by com.docker.backend (pid 26100)"
	if err := r.svc.ReportClean(ctx, "m1", rec.Name, 0, why); err != nil {
		t.Fatal(err)
	}
	if r.svc.CleanNowPending("m1", rec.Name) {
		t.Fatal("still pending")
	}
	if got := r.svc.Unclean(ctx, "m1", rec.Name); got != why {
		t.Errorf("reason = %q", got)
	}
	ev := strings.Join(r.cleanEvents(rec.ID), "\n")
	if !strings.Contains(ev, "clean-up failed: "+why) {
		t.Errorf("no failure event:\n%s", ev)
	}
}

// CRSP798: an agent that never answers does not leave Cleaning up for ever:
// after the time limit the ask ends failed with one reason, the runner stays
// not clean, and the failure is an event.
func TestCleanNowEndsFailedWhenTheAgentNeverAnswers(t *testing.T) {
	ctx := context.Background()
	r := newRig(kindMachine("linux", "", true))
	rec := addPersistent(t, r)
	_ = r.svc.ReportClean(ctx, "m1", rec.Name, 0, "left C:/work/x")
	r.svc.CleanNowTimeout = 4 * time.Minute
	v, err := r.svc.RequestCleanNow(ctx, rec.ID, "luis")
	if err != nil || !v.CleanupPending {
		t.Fatalf("request: %+v %v", v, err)
	}
	r.clock = r.clock.Add(3 * time.Minute)
	if !r.svc.CleanNowPending("m1", rec.Name) {
		t.Fatal("ended before the time limit")
	}
	r.clock = r.clock.Add(time.Minute)
	if r.svc.CleanNowPending("m1", rec.Name) {
		t.Fatal("still pending after the time limit")
	}
	got := r.svc.Unclean(ctx, "m1", rec.Name)
	if !strings.Contains(got, "did not finish in 4m0s") {
		t.Errorf("reason = %q", got)
	}
	view, _ := r.svc.GetView(ctx, rec.ID)
	if view.CleanupPending || !view.CanCleanUp {
		t.Errorf("view = %+v", view)
	}
	ev := strings.Join(r.cleanEvents(rec.ID), "\n")
	if !strings.Contains(ev, "clean-up failed: Clean up now did not finish in 4m0s") {
		t.Errorf("no failure event:\n%s", ev)
	}
	// Asked again, it runs again.
	if v, err := r.svc.RequestCleanNow(ctx, rec.ID, "luis"); err != nil || !v.CleanupPending {
		t.Errorf("second ask: %+v %v", v, err)
	}
}

// OPS120: when the Linux pool of the machine is known stuck, a Clean up now
// that ran out of time says so with the fix, not "a job may still run on it".
func TestCleanNowTimeoutNamesAStuckPool(t *testing.T) {
	ctx := context.Background()
	r := newRig(kindMachine("linux", "", true))
	rec := addPersistent(t, r)
	const stuck = "Docker is stuck: a process in the Linux pool cannot be ended. Restart Docker Desktop."
	_ = r.svc.ReportClean(ctx, "m1", rec.Name, 0, stuck)
	r.svc.CleanNowTimeout = time.Minute
	if _, err := r.svc.RequestCleanNow(ctx, rec.ID, "luis"); err != nil {
		t.Fatal(err)
	}
	r.clock = r.clock.Add(2 * time.Minute)
	if r.svc.CleanNowPending("m1", rec.Name) {
		t.Fatal("still pending")
	}
	if got := r.svc.Unclean(ctx, "m1", rec.Name); got != stuck {
		t.Errorf("reason = %q", got)
	}
}

// OPS126: a Clean up now is pushed to the agent when it is asked, for the runner
// and each registration it waits for. Before, it left only as the answer to a
// report that listed the runner, and a stopped pool container lists none, so the
// ask ran out its three minutes.
func TestCleanNowIsPushedToTheAgentWhenAsked(t *testing.T) {
	ctx := context.Background()
	r := newRig(kindMachine("linux", "", true))
	rec := addPersistent(t, r)
	var pushed []string
	r.svc.PushCleanNow = func(machineID, name string) { pushed = append(pushed, machineID+"|"+name) }
	if _, err := r.svc.RequestCleanNow(ctx, rec.ID, "luis"); err != nil {
		t.Fatal(err)
	}
	if len(pushed) != 1 || pushed[0] != "m1|"+rec.Name {
		t.Fatalf("pushed %v", pushed)
	}
}
