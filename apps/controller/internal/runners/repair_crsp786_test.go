package runners

import (
	"context"
	"errors"
	"strings"
	"testing"
)

const containerFailure = "stop failed (exit 1): Error response from daemon: container a1c6d24e is not running"

// CRSP786 D2, D5: every registration of a pool runner fails the same way (one
// pool container behind all of them); the failure is said once.
func TestPoolRemoveSaysTheSameFailureOnce(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b"), repo(3, "c"), repo(4, "d"), repo(5, "e")}
	r, p := poolRig(t, &repos)
	r.ag.rmErr = errors.New(containerFailure)
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	err = finish(ctx)
	if err == nil {
		t.Fatal("the removal should fail while the agent fails")
	}
	if n := strings.Count(err.Error(), "is not running"); n != 1 {
		t.Errorf("the failure is said %d times, want once: %v", n, err)
	}
	if strings.Contains(err.Error(), ";") {
		t.Errorf("one failure, no list: %v", err)
	}
	rec, gerr := r.store.GetRunner(ctx, p.ID)
	if gerr != nil {
		t.Fatal(gerr)
	}
	if n := strings.Count(rec.Reason, "is not running"); n != 1 {
		t.Errorf("the runner's reason says it %d times: %q", n, rec.Reason)
	}
}

// Two different failures are both kept.
func TestPoolRemoveKeepsDifferentFailures(t *testing.T) {
	got := plainRemoveErrors([]error{errors.New("a"), errors.New("b"), errors.New("a")})
	if got != "a; b" {
		t.Errorf("got %q, want %q", got, "a; b")
	}
}

// CRSP786 D1, D4: Start on a container runner starts the pool container of its
// machine once, not one start for each registration.
func TestStartRunnerStartsThePoolContainerOnce(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b")}
	r, p := poolRig(t, &repos)
	const ref = "crsp-persistent-pool:"
	for _, k := range r.kids(t) {
		_ = r.store.DeleteRunner(ctx, k.ID)
		k.ServiceName = ref + k.Name
		if err := r.store.InsertRunner(ctx, k); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := r.svc.StartRunner(ctx, p.ID, "owner"); err != nil {
		t.Fatalf("Start on a container runner: %v", err)
	}
	if len(r.ag.started) != 1 || !strings.HasPrefix(r.ag.started[0], ref) {
		t.Fatalf("started %v, want the pool container once", r.ag.started)
	}
	if !strings.Contains(strings.Join(r.au.entries, "\n"), "runner.started") {
		t.Errorf("not recorded: %v", r.au.entries)
	}
}

// A pool container that cannot be started says why, once.
func TestStartRunnerSaysWhyThePoolContainerDoesNotStart(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	for _, k := range r.kids(t) {
		_ = r.store.DeleteRunner(ctx, k.ID)
		k.ServiceName = "crsp-persistent-pool:" + k.Name
		_ = r.store.InsertRunner(ctx, k)
	}
	r.ag.startErr = errors.New("pool create failed (exit 1): no space left on device")
	_, err := r.svc.StartRunner(ctx, p.ID, "owner")
	var re *RefusalError
	if !errors.As(err, &re) || !strings.Contains(re.Reason, "no space left on device") {
		t.Fatalf("err = %v", err)
	}
}

// poolDocker is a container backend that can start the persistent pool container.
type poolDocker struct {
	dockerStub
	up       bool
	starts   int
	startErr error
}

func (p *poolDocker) StartPersistentPool(context.Context) error {
	if p.startErr != nil {
		return p.startErr
	}
	p.starts++
	p.up = true
	return nil
}
func (p *poolDocker) PersistentPoolRunning(context.Context) (bool, error) { return p.up, nil }

// CRSP786 D1, D4: the listener command on a container ref starts the pool
// container and answers with its state; a stop is refused.
func TestLocalAgentStartsThePoolContainerForAContainerRef(t *testing.T) {
	pd := &poolDocker{}
	a := NewLocalAgent(twoReg{&stubBackend{}, pd})
	ctx := context.Background()
	const ref = "crsp-persistent-pool:gameroompc-pool-1"
	if st, err := a.ControlListener(ctx, "status", ref, false, false); err != nil || st != "offline" {
		t.Fatalf("status = %q, %v; want offline", st, err)
	}
	if st, err := a.ControlListener(ctx, "start", ref, false, true); err != nil || st != "online" || pd.starts != 1 {
		t.Fatalf("start = %q, %v, starts %d; want online once", st, err, pd.starts)
	}
	if _, err := a.ControlListener(ctx, "stop", ref, false, false); err == nil {
		t.Error("a stop of the shared pool container must be refused")
	}
	pd.startErr = errors.New("pool create failed (exit 1): no space left on device")
	if _, err := a.ControlListener(ctx, "start", ref, false, true); err == nil || !strings.Contains(err.Error(), "no space left") {
		t.Errorf("a failed start says why: %v", err)
	}
}
