package runners

import (
	"context"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// CRSP795: a machine whose agent does not answer must not keep the runner
// lookup waiting: the view of a failed runner comes back with the stored state.
func TestGetViewDoesNotWaitForAnAgentThatDoesNotAnswer(t *testing.T) {
	old := liveLookupTimeout
	liveLookupTimeout = 50 * time.Millisecond
	t.Cleanup(func() { liveLookupTimeout = old })
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	r.svc.Services = func(ctx context.Context, _ string) ([]backend.Found, error) {
		<-ctx.Done()
		return nil, ctx.Err()
	}
	if err := r.store.SetRunnerState(ctx, p.ID, Failed, RemoveFailedPrefix+"stop failed"); err != nil {
		t.Fatal(err)
	}
	done := make(chan View, 1)
	go func() {
		v, err := r.svc.GetView(ctx, p.ID)
		if err != nil {
			t.Error(err)
		}
		done <- v
	}()
	select {
	case v := <-done:
		if v.ID != p.ID {
			t.Fatalf("view of %s", v.ID)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("the lookup waits for the agent")
	}
}
