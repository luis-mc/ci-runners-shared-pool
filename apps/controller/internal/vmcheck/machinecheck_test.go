package vmcheck

import (
	"context"
	"errors"
	"sync/atomic"
	"testing"
	"time"
)

func waitCheck(t *testing.T, c *Checks, id, want string) MachineCheck {
	t.Helper()
	tick := time.NewTicker(2 * time.Millisecond)
	defer tick.Stop()
	deadline := time.NewTimer(2 * time.Second)
	defer deadline.Stop()
	for {
		mc, ok := c.Get(id)
		if !ok {
			t.Fatalf("no check %s", id)
		}
		if mc.State == want {
			return mc
		}
		select {
		case <-tick.C:
		case <-deadline.C:
			t.Fatalf("check %+v, want %s", mc, want)
		}
	}
}

// TestChecksRunStepsInOrder: a step that is not done yet keeps the next one later; the
// check passes when every step is done, and names the job of the check.
func TestChecksRunStepsInOrder(t *testing.T) {
	var ready atomic.Bool
	src := func(string) ([]Probe, CheckJob) {
		return []Probe{
			{Name: "one", Run: func(context.Context) (bool, string, error) { return ready.Load(), "", nil }},
			{Name: "two", Run: func(context.Context) (bool, string, error) { return true, "fine", nil }},
		}, CheckJob{Repo: "o/r", Workflow: "crsp check", To: "/runs/1"}
	}
	c := NewChecks(src, time.Millisecond, time.Second)
	mc := c.Start("m1")
	if mc.State != CheckRunning || mc.Rows[0].Status != RowActive || mc.Rows[1].Status != RowLater || mc.Job.Workflow != "crsp check" {
		t.Fatalf("%+v", mc)
	}
	ready.Store(true)
	mc = waitCheck(t, c, mc.ID, CheckPassed)
	if mc.Rows[1].Detail != "fine" || mc.Rows[0].Status != RowDone {
		t.Fatalf("%+v", mc)
	}
	if n, ok := c.Newest("m1"); !ok || n.ID != mc.ID {
		t.Fatalf("newest %+v", n)
	}
}

// TestChecksFailLateAndOnError: a step past its time fails with its Late problem; a
// step's error fails at once; a retry runs the same id again.
func TestChecksFailLateAndOnError(t *testing.T) {
	var mode atomic.Int32
	src := func(string) ([]Probe, CheckJob) {
		return []Probe{{Name: "agent", Late: "not connected", Run: func(context.Context) (bool, string, error) {
			switch mode.Load() {
			case 1:
				return false, "", errors.New("removed")
			case 2:
				return true, "", nil
			}
			return false, "", nil
		}}}, CheckJob{}
	}
	c := NewChecks(src, time.Millisecond, 30*time.Millisecond)
	mc := c.Start("m1")
	mc = waitCheck(t, c, mc.ID, CheckFailed)
	if mc.Problem != "not connected" || mc.Rows[0].Status != RowFailed {
		t.Fatalf("%+v", mc)
	}
	mode.Store(1)
	if r, ok := c.Retry(mc.ID); !ok || r.Attempt != 2 || r.State != CheckRunning {
		t.Fatalf("%+v", r)
	}
	if mc = waitCheck(t, c, mc.ID, CheckFailed); mc.Problem != "removed" {
		t.Fatalf("%+v", mc)
	}
	mode.Store(2)
	c.Retry(mc.ID)
	waitCheck(t, c, mc.ID, CheckPassed)
	if _, ok := c.Retry("mc_nope"); ok {
		t.Fatal("unknown id retried")
	}
}
