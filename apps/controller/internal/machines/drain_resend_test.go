package machines_test

import (
	"context"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// idleCounter counts the OnIdle calls: a change runs once, never twice.
func idleCounter(n *atomic.Int32) func(*machines.Options) {
	return func(o *machines.Options) {
		o.OnIdle = func(context.Context, machines.Change) error { n.Add(1); return nil }
	}
}

func updateEnv(t *testing.T, n *atomic.Int32) (*env, string, *fakeAgent) {
	t.Helper()
	e := newEnv(t, idleCounter(n))
	r, _ := e.joined("box-1")
	id := r.GetMachineId()
	fa, err := e.session(id, r.GetMachineCredential(), nil)
	if err != nil {
		t.Fatal(err)
	}
	return e, id, fa
}

func audited(e *env, action string) bool {
	for _, a := range e.Repo.AuditLog() {
		if a.Action == action {
			return true
		}
	}
	return false
}

// CRSP409: the agent never answers the first Drain. The tick sends it again
// after DrainResendAfter, the answer to the second one runs the change, once.
func TestDrainWithNoAnswerIsSentAgainAndRuns(t *testing.T) {
	var runs atomic.Int32
	e, id, fa := updateEnv(t, &runs)
	ctx := context.Background()
	ch, err := e.Svc.StartChange(ctx, "owner", id, machines.KindAgentUpdate, "update")
	if err != nil {
		t.Fatal(err)
	}
	fa.Next(isDrain) // lost: the agent does nothing with it

	e.Clk.Add(machines.DrainResendAfter - time.Second)
	tick(t, e)
	if c, _ := e.Svc.GetChange(ctx, id, ch.ID); c.Detail.Resends != 0 {
		t.Fatalf("sent again too early: %+v", c.Detail)
	}
	e.Clk.Add(2 * time.Second)
	tick(t, e)
	d := fa.Next(isDrain).GetDrain()
	if d.GetCommandId() != ch.ID || d.GetChangeKind() != machines.KindAgentUpdate {
		t.Fatalf("second drain = %+v", d)
	}
	fa.Send(drainStatus(ch.ID, true))
	waitState(t, e, id, ch.ID, machines.ChangeDone)
	if runs.Load() != 1 {
		t.Fatalf("OnIdle ran %d times", runs.Load())
	}
}

// CRSP409: after DrainNoAnswerTries Drains with no answer the change says since
// when the machine has not answered, and keeps asking; an answer clears it.
func TestDrainSaysTheMachineDoesNotAnswer(t *testing.T) {
	var runs atomic.Int32
	e, id, fa := updateEnv(t, &runs)
	ctx := context.Background()
	ch, _ := e.Svc.StartChange(ctx, "owner", id, machines.KindAgentUpdate, "update")
	fa.Next(isDrain)
	for i := 0; i < machines.DrainNoAnswerTries; i++ {
		e.Clk.Add(machines.DrainResendAfter)
		tick(t, e)
		fa.Next(isDrain)
	}
	c, _ := e.Svc.GetChange(ctx, id, ch.ID)
	if c.State != machines.ChangeWaiting || !c.Detail.NoAnswerSince.Equal(ch.StartedAt) || c.Detail.Resends != machines.DrainNoAnswerTries {
		t.Fatalf("no answer not recorded: %+v", c.Detail)
	}
	if !audited(e, "machine.drain.no_answer") {
		t.Fatal("no audit row for the missing answer")
	}
	// The agent answers at last, still busy: the notice goes away, nothing runs.
	fa.Send(drainStatus(ch.ID, false, oneJob))
	waitFor(t, "answer recorded", func() bool {
		c, _ := e.Svc.GetChange(ctx, id, ch.ID)
		return c.Detail.NoAnswerSince.IsZero() && len(c.Detail.WaitingFor) == 1
	})
	if runs.Load() != 0 {
		t.Fatal("ran while a job runs")
	}
}

// CRSP409: an agent that reconnects gets the open Drain again at once.
func TestReconnectSendsTheOpenDrainAgain(t *testing.T) {
	var runs atomic.Int32
	e := newEnv(t, idleCounter(&runs))
	r, _ := e.joined("box-1")
	id, key := r.GetMachineId(), r.GetMachineCredential()
	fa, _ := e.session(id, key, nil)
	ch, _ := e.Svc.StartChange(context.Background(), "owner", id, machines.KindAgentUpdate, "update")
	fa.Next(isDrain)
	fa.Close()
	waitFor(t, "offline", func() bool { return !e.Svc.Connected(id) })
	fb, err := e.session(id, key, nil)
	if err != nil {
		t.Fatal(err)
	}
	if d := fb.Next(isDrain).GetDrain(); d.GetCommandId() != ch.ID {
		t.Fatalf("drain after reconnect = %+v", d)
	}
	fb.Send(drainStatus(ch.ID, true))
	waitState(t, e, id, ch.ID, machines.ChangeDone)
}

// fakeHold is the built-in agent's gate as the controller sees it.
type fakeHold struct {
	mu      sync.Mutex
	running []machines.JobRef
	calls   int
}

func (h *fakeHold) hold(runners []string) (bool, []machines.JobRef) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.calls++
	return len(h.running) == 0, append([]machines.JobRef(nil), h.running...)
}

func controllerMachine(t *testing.T, e *env, id string) {
	t.Helper()
	m, _ := e.Repo.GetMachine(context.Background(), id)
	m.IsController = true
	if err := e.Repo.UpdateMachine(context.Background(), m); err != nil {
		t.Fatal(err)
	}
}

// CRSP409: on the controller's own machine the tick checks idle itself through
// the built-in agent's gate: a job that runs is waited for (R5.32), and once it
// ends the change runs with no message from the agent.
func TestControllerMachineRunsWhenIdleWithoutTheAgent(t *testing.T) {
	var runs atomic.Int32
	e, id, fa := updateEnv(t, &runs)
	controllerMachine(t, e, id)
	h := &fakeHold{running: []machines.JobRef{{Repository: "o/r", RunID: 42, Job: "build"}}}
	e.Svc.SetLocalHold(h.hold)
	ctx := context.Background()
	ch, _ := e.Svc.StartChange(ctx, "owner", id, machines.KindAgentUpdate, "update")
	fa.Next(isDrain)

	tick(t, e)
	c, _ := e.Svc.GetChange(ctx, id, ch.ID)
	if c.State != machines.ChangeWaiting || len(c.Detail.WaitingFor) != 1 || runs.Load() != 0 {
		t.Fatalf("ran while a job runs: %+v", c)
	}
	h.mu.Lock()
	h.running = nil
	h.mu.Unlock()
	tick(t, e)
	waitState(t, e, id, ch.ID, machines.ChangeDone)
	// The agent's late answer finds the change done and runs nothing again.
	fa.Send(drainStatus(ch.ID, true))
	fa.Send(heartbeat())
	fa.Next(func(m *agentv1.SessionResponse) bool { return m.GetHeartbeat() != nil })
	if runs.Load() != 1 {
		t.Fatalf("OnIdle ran %d times", runs.Load())
	}
}

// CRSP409: the controller's check and the agent's answer at the same moment
// run the change once.
func TestControllerMachineAndAgentAnswerRunOnce(t *testing.T) {
	var runs atomic.Int32
	e, id, fa := updateEnv(t, &runs)
	controllerMachine(t, e, id)
	h := &fakeHold{}
	e.Svc.SetLocalHold(h.hold)
	ch, _ := e.Svc.StartChange(context.Background(), "owner", id, machines.KindAgentUpdate, "update")
	fa.Next(isDrain)
	var wg sync.WaitGroup
	wg.Add(2)
	go func() { defer wg.Done(); fa.Send(drainStatus(ch.ID, true)) }()
	go func() { defer wg.Done(); _ = e.Svc.Tick(context.Background()) }()
	wg.Wait()
	waitState(t, e, id, ch.ID, machines.ChangeDone)
	fa.Send(heartbeat())
	fa.Next(func(m *agentv1.SessionResponse) bool { return m.GetHeartbeat() != nil })
	if runs.Load() != 1 {
		t.Fatalf("OnIdle ran %d times", runs.Load())
	}
}

// A machine that is not the controller never uses the local hold.
func TestLocalHoldIsOnlyForTheControllerMachine(t *testing.T) {
	var runs atomic.Int32
	e, id, fa := updateEnv(t, &runs)
	h := &fakeHold{}
	e.Svc.SetLocalHold(h.hold)
	ch, _ := e.Svc.StartChange(context.Background(), "owner", id, machines.KindAgentUpdate, "update")
	fa.Next(isDrain)
	tick(t, e)
	if c, _ := e.Svc.GetChange(context.Background(), id, ch.ID); c.State != machines.ChangeWaiting || h.calls != 0 {
		t.Fatalf("local hold used on an agent machine: %+v calls=%d", c.State, h.calls)
	}
}
