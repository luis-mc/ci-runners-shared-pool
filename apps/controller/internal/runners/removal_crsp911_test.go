package runners

import (
	"context"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// CRSP911: a runner whose removal runs is removing in the list, whatever GitHub says of its listener. The list and the
// runner's page read one state; the runner crsp-job-...-2 showed busy with no job while its page said removing 3/5.
func TestRunnerUnderRemovalIsRemovingInEveryView(t *testing.T) {
	ctx := context.Background()
	r, rec := idleRig(t)
	r.gh.runners = []github.Runner{{ID: 4242, Name: rec.Name, Status: "online", Busy: true}}
	if _, _, err := r.svc.BeginRemove(ctx, rec.ID, true, "u"); err != nil {
		t.Fatal(err)
	}
	for _, shown := range []State{Busy, Idle, Offline, Failed} {
		vs := r.svc.withRemoval([]View{{Record: rec, State: shown}})
		if vs[0].State != Removing {
			t.Errorf("a %s runner under removal shows %s, want removing", shown, vs[0].State)
		}
		if vs[0].Removal == nil || vs[0].Reason == "" {
			t.Errorf("no plan or reason on the view: %+v", vs[0])
		}
	}
	// Without a plan the state is what the facts say.
	if vs := r.svc.withRemoval([]View{{Record: Record{ID: "other"}, State: Busy}}); vs[0].State != Busy {
		t.Errorf("a runner with no removal shows %s, want busy", vs[0].State)
	}
}

// CRSP911: the machine-side steps of an ephemeral runner (stop, clean-up) give up after a short time; a persistent
// runner keeps the whole step time.
func TestEphemeralRunnerStepsAreShort(t *testing.T) {
	s := &Service{StepTimeout: 10 * time.Minute}
	if d := s.stepDeadline(Record{Kind: "ephemeral"}); d != EphemeralStepTimeout {
		t.Errorf("ephemeral deadline = %s, want %s", d, EphemeralStepTimeout)
	}
	if d := s.stepDeadline(Record{Kind: "persistent"}); d != 10*time.Minute {
		t.Errorf("persistent deadline = %s, want the step time", d)
	}
	s.StepTimeout = 20 * time.Millisecond
	if d := s.stepDeadline(Record{Kind: "ephemeral"}); d != 20*time.Millisecond {
		t.Errorf("a shorter step time wins, got %s", d)
	}
}
