package runners

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// fakeListener is an Agent that also controls listeners.
type fakeListener struct {
	*fakeAgent
	state   string // what status answers
	calls   []string
	stopErr error
}

func (f *fakeListener) ControlListener(_ context.Context, _ string, action, svc string, _, _ bool) (string, error) {
	f.calls = append(f.calls, action+":"+svc)
	switch action {
	case "stop":
		if f.stopErr != nil {
			return "", f.stopErr
		}
		f.state = "offline"
	case "start":
		f.state = "online"
	}
	return f.state, nil
}

func holdRig(t *testing.T, listener string) (*rig, Record, *fakeListener) {
	t.Helper()
	r := newRig(machine("linux", "x64", true))
	rec := r.add(t)
	fl := &fakeListener{fakeAgent: r.ag, state: listener}
	r.svc.Agent = fl
	return r, rec, fl
}

func stored(t *testing.T, r *rig, id string) Record {
	t.Helper()
	rec, err := r.store.GetRunner(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	return rec
}

// CRSP606: pause stops the listener of an idle runner, shows `paused`, writes
// one audit row; resume starts it again and writes one audit row.
func TestPauseThenResume(t *testing.T) {
	r, rec, fl := holdRig(t, "online")
	ctx := context.Background()
	v, err := r.svc.PauseRunner(ctx, rec.ID, "owner")
	if err != nil {
		t.Fatal(err)
	}
	if v.State != Paused || v.Reason != PausedReason {
		t.Fatalf("state %s (%s)", v.State, v.Reason)
	}
	if got := strings.Join(fl.calls, ","); !strings.Contains(got, "stop:"+rec.ServiceName) {
		t.Fatalf("listener calls %v", fl.calls)
	}
	if n := strings.Count(strings.Join(r.au.entries, "\n"), ActionPaused); n != 1 {
		t.Fatalf("%d paused audit rows: %v", n, r.au.entries)
	}
	if _, err := r.svc.PauseRunner(ctx, rec.ID, "owner"); err == nil {
		t.Fatal("pausing a paused runner is refused")
	}
	v, err = r.svc.ResumeRunner(ctx, rec.ID, "owner")
	if err != nil {
		t.Fatal(err)
	}
	if v.State == Paused || stored(t, r, rec.ID).State != Idle {
		t.Fatalf("resume: shown %s stored %s", v.State, stored(t, r, rec.ID).State)
	}
	if fl.state != "online" || strings.Count(strings.Join(r.au.entries, "\n"), ActionResumed) != 1 {
		t.Fatalf("listener %s audit %v", fl.state, r.au.entries)
	}
	if _, err := r.svc.ResumeRunner(ctx, rec.ID, "owner"); err == nil {
		t.Fatal("resuming a runner that is not held is refused")
	}
}

// A job that runs is never cut: the state is held at once, the listener stays
// until the job ends, and EnforceHolds stops it then.
func TestPauseWaitsForTheJob(t *testing.T) {
	r, rec, fl := holdRig(t, "busy")
	ctx := context.Background()
	if _, err := r.svc.PauseRunner(ctx, rec.ID, "owner"); err != nil {
		t.Fatal(err)
	}
	if stored(t, r, rec.ID).State != Paused {
		t.Fatal("paused at once")
	}
	for _, c := range fl.calls {
		if strings.HasPrefix(c, "stop:") {
			t.Fatalf("a busy listener was stopped: %v", fl.calls)
		}
	}
	if err := r.svc.EnforceHolds(ctx); err != nil || fl.state != "busy" {
		t.Fatalf("still busy, nothing stopped: %v %s", err, fl.state)
	}
	fl.state = "online" // the job ended
	if err := r.svc.EnforceHolds(ctx); err != nil || fl.state != "offline" {
		t.Fatalf("job ended, listener stops: %v %s", err, fl.state)
	}
}

// A stop the agent refuses because a job is assigned is a wait, not a failure.
func TestPauseJobAssignedIsAWait(t *testing.T) {
	r, rec, fl := holdRig(t, "online")
	fl.stopErr = errors.New("a job is assigned to the runner: its listener is not stopped")
	if _, err := r.svc.PauseRunner(context.Background(), rec.ID, "owner"); err != nil {
		t.Fatal(err)
	}
}

// CRSP606: drain shows `draining` and stops taking jobs; a real failure of the
// stop is told to the owner but the hold stays.
func TestDrainAndStopFailure(t *testing.T) {
	r, rec, fl := holdRig(t, "online")
	fl.stopErr = errors.New("the service would not stop")
	_, err := r.svc.DrainRunner(context.Background(), rec.ID, "owner")
	var re *RefusalError
	if !errors.As(err, &re) || !strings.Contains(re.Reason, "would not stop") {
		t.Fatalf("err = %v", err)
	}
	if stored(t, r, rec.ID).State != Draining {
		t.Fatal("the hold stays so the listener is stopped on the next round")
	}
	if _, err := r.svc.PauseRunner(context.Background(), rec.ID, "owner"); err == nil {
		t.Fatal("a draining runner is resumed before it is paused")
	}
	fl.stopErr = nil
	if err := r.svc.EnforceHolds(context.Background()); err != nil || fl.state != "offline" {
		t.Fatalf("%v %s", err, fl.state)
	}
}

func TestHoldRefusals(t *testing.T) {
	r, rec, _ := holdRig(t, "online")
	ctx := context.Background()
	r.svc.Agent = r.ag // an agent with no listener control
	var re *RefusalError
	if _, err := r.svc.PauseRunner(ctx, rec.ID, "owner"); !errors.As(err, &re) {
		t.Fatalf("no listener control: %v", err)
	}
	if _, err := r.svc.PauseRunner(ctx, "nope", "owner"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("unknown: %v", err)
	}
}

func TestPausedAndDrainingShowTheirState(t *testing.T) {
	for _, st := range []State{Paused, Draining} {
		got, why := Truth(Record{State: st}, Facts{GitHubKnown: true, ServiceKnown: true, Service: &backend.Found{Running: false}})
		if got != st || why == "" {
			t.Errorf("%s shows %s (%q)", st, got, why)
		}
	}
	if !CanTransition(Idle, Paused) || !CanTransition(Busy, Paused) || !CanTransition(Paused, Idle) || CanTransition(Paused, Busy) {
		t.Error("pause diagram")
	}
}
