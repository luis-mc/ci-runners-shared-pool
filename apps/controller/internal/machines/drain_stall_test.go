package machines_test

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// CRSP421: OnIdle finds a job after the agent said idle (a stale list, or a job that has ended
// since). The change goes back to waiting, the drain is sent again, and the next idle answer runs
// it. It never sits at "needs you" with nothing left to ask.
func TestDrainWithAStaleJobListStillEnds(t *testing.T) {
	var calls atomic.Int32
	e := newEnv(t, func(o *machines.Options) {
		o.OnIdle = func(context.Context, machines.Change) error {
			if calls.Add(1) == 1 {
				return errors.Join(machines.ErrStillRunning, errors.New("a job started before the install"))
			}
			return nil
		}
	})
	r, _ := e.joined("box-1")
	id := r.GetMachineId()
	fa, err := e.session(id, r.GetMachineCredential(), nil)
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	ch, err := e.Svc.StartChange(ctx, "auto-update", id, machines.KindAgentUpdate, "update")
	if err != nil {
		t.Fatal(err)
	}
	fa.Next(isDrain)
	fa.Send(drainStatus(ch.ID, true))
	waitFor(t, "first on idle", func() bool { return calls.Load() == 1 })
	waitState(t, e, id, ch.ID, machines.ChangeWaiting)

	e.Clk.Add(machines.DrainResendAfter + time.Second)
	tick(t, e)
	if d := fa.Next(isDrain).GetDrain(); d.GetCommandId() != ch.ID {
		t.Fatalf("the drain goes out again: %+v", d)
	}
	fa.Send(drainStatus(ch.ID, true))
	waitState(t, e, id, ch.ID, machines.ChangeDone)
	if calls.Load() != 2 {
		t.Fatalf("OnIdle ran %d times", calls.Load())
	}
}

// CRSP421: the agent's idle report is the truth. A list of running jobs the controller kept from
// an older report is cleared, so the install does not find a job that ended long ago.
func TestIdleReportClearsAStaleRunningList(t *testing.T) {
	var seen atomic.Int32
	var got atomic.Int32
	var mu sync.Mutex
	var e *env
	e = newEnv(t, func(o *machines.Options) {
		o.OnIdle = func(_ context.Context, c machines.Change) error {
			mu.Lock()
			defer mu.Unlock()
			v, _ := e.Svc.Get(context.Background(), c.MachineID)
			got.Store(int32(len(v.RunningJobs)))
			seen.Add(1)
			return nil
		}
	})
	r, _ := e.joined("box-1")
	id := r.GetMachineId()
	fa, err := e.session(id, r.GetMachineCredential(), nil)
	if err != nil {
		t.Fatal(err)
	}
	e.Svc.SetRunning(id, []machines.JobRef{{Repository: "o/r", RunID: 9, Job: "old"}}, nil)
	ch, err := e.Svc.StartChange(context.Background(), "owner", id, machines.KindAgentUpdate, "update")
	if err != nil {
		t.Fatal(err)
	}
	fa.Next(isDrain)
	fa.Send(drainStatus(ch.ID, true))
	waitFor(t, "on idle", func() bool { return seen.Load() == 1 })
	if got.Load() != 0 {
		t.Fatalf("the install saw %d running jobs after an idle report", got.Load())
	}
}

// CRSP421: Resume cancels the waiting change and tells the feature that waits on it.
func TestResumeAndCancelTellTheFeatureThatWaits(t *testing.T) {
	var mu sync.Mutex
	var cancelled []string
	e := newEnv(t, func(o *machines.Options) {
		o.OnCancel = func(_ context.Context, c machines.Change, actor string) {
			mu.Lock()
			defer mu.Unlock()
			cancelled = append(cancelled, c.Kind+":"+actor)
		}
	})
	r, _ := e.joined("box-1")
	id := r.GetMachineId()
	if _, err := e.session(id, r.GetMachineCredential(), nil); err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	if _, err := e.Svc.StartChange(ctx, "auto-update", id, machines.KindAgentUpdate, "update"); err != nil {
		t.Fatal(err)
	}
	if _, err := e.Svc.Resume(ctx, "luis", id, true); err != nil {
		t.Fatal(err)
	}
	ch, err := e.Svc.StartChange(ctx, "luis", id, machines.KindServiceRestart, "restart")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.Svc.DecideChange(ctx, "luis", id, ch.ID, machines.CancelIt, 0, true); err != nil {
		t.Fatal(err)
	}
	mu.Lock()
	defer mu.Unlock()
	if len(cancelled) != 2 || cancelled[0] != machines.KindAgentUpdate+":luis" || cancelled[1] != machines.KindServiceRestart+":luis" {
		t.Fatalf("cancelled: %v", cancelled)
	}
}
