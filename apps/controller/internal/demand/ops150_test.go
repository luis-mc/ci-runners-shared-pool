package demand

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// OPS150: a runner made for a job that the owner then cancelled is removed at
// once and its slot is free, so the next queued job gets a runner.
func TestCancelledJobRemovesItsRunnerAndFreesTheSlot(t *testing.T) {
	l, fr, now := newLoop(1)
	ctx := context.Background()
	l.Observe(ctx, queued(1, linuxLabels...))
	l.Dispatch(ctx)
	if len(fr.started) != 1 {
		t.Fatalf("started %d, want 1", len(fr.started))
	}
	l.Observe(ctx, queued(2, linuxLabels...))
	l.Dispatch(ctx)
	if !strings.Contains(l.Reason("m1"), "every ephemeral runner of the machine is in use") {
		t.Fatalf("job 2 should wait for the slot, reason %q", l.Reason("m1"))
	}
	*now = now.Add(10 * time.Second)
	cancelled := queued(1, linuxLabels...)
	cancelled.Status, cancelled.Conclusion = "completed", "cancelled"
	l.Observe(ctx, cancelled)
	if len(fr.removed) != 1 || fr.removed[0] != "r_crsp-job-1-1" {
		t.Fatalf("removed %v, want the runner of job 1", fr.removed)
	}
	l.Dispatch(ctx)
	if len(fr.started) != 2 || fr.started[1].Name != "crsp-job-2-1" {
		t.Fatalf("job 2 got no runner after the slot was freed: %+v", fr.started)
	}
}

// OPS150: a failed removal keeps the runner as an orphan; it stops counting
// against the slots after the grace and is tried again.
func TestOrphanRunnerWithFailedRemovalStopsCountingAndRetries(t *testing.T) {
	l, fr, now := newLoop(1)
	ctx := context.Background()
	l.Observe(ctx, queued(1, linuxLabels...))
	l.Dispatch(ctx)
	fr.removeErr = errors.New("github unreachable")
	done := queued(1, linuxLabels...)
	done.Status = "completed"
	l.Observe(ctx, done)
	if len(fr.removed) != 0 {
		t.Fatalf("removal should have failed, removed %v", fr.removed)
	}
	used := map[string]int{"m1": 1}
	l.slotsFree(used, *now)
	if used["m1"] != 1 {
		t.Fatalf("inside the grace the runner still counts, used %d", used["m1"])
	}
	*now = now.Add(orphanGrace)
	l.slotsFree(used, *now)
	if used["m1"] != 0 {
		t.Fatalf("after the grace the runner no longer counts, used %d", used["m1"])
	}
	fr.removeErr = nil
	*now = now.Add(orphanRetry)
	l.SweepIdle(ctx)
	if len(fr.removed) != 1 {
		t.Fatalf("the removal was not retried, removed %v", fr.removed)
	}
	l.mu.Lock()
	n := len(l.started)
	l.mu.Unlock()
	if n != 0 {
		t.Fatalf("the orphan is still tracked: %d", n)
	}
}

// OPS150: a cancelled job whose end no event told is found by the re-read of the
// job within about a minute; a job that is still queued keeps its runner.
func TestReconcileReadsJobStateOfWaitingRunners(t *testing.T) {
	l, fr, now := newLoop(2)
	ctx := context.Background()
	state := map[int64]string{1: "queued", 2: "queued"}
	reads := 0
	l.ReadJob = func(_ context.Context, _ int64, _, _ string, id int64) (github.Job, error) {
		reads++
		return github.Job{ID: id, Status: state[id], Conclusion: "cancelled"}, nil
	}
	l.Observe(ctx, queued(1, linuxLabels...))
	l.Observe(ctx, queued(2, linuxLabels...))
	l.Dispatch(ctx)
	if len(fr.started) != 2 {
		t.Fatalf("started %d, want 2", len(fr.started))
	}
	l.SweepIdle(ctx)
	if reads != 0 || len(fr.removed) != 0 {
		t.Fatalf("a fresh runner is not re-read: reads %d removed %v", reads, fr.removed)
	}
	state[1] = "completed"
	*now = now.Add(reconcileAfter)
	l.SweepIdle(ctx)
	if len(fr.removed) != 1 || fr.removed[0] != "r_crsp-job-1-1" {
		t.Fatalf("removed %v, want only the runner of the cancelled job", fr.removed)
	}
	before := reads
	*now = now.Add(reconcileEvery - time.Second)
	l.SweepIdle(ctx)
	if reads != before {
		t.Fatalf("the queued job was read again after %s", reconcileEvery-time.Second)
	}
	*now = now.Add(time.Second)
	l.SweepIdle(ctx)
	if reads != before+1 || len(fr.removed) != 1 {
		t.Fatalf("one more read of the queued job expected: reads %d, removed %v", reads-before, fr.removed)
	}
}

// OPS150: a runner that turns out busy (it took another job) is not removed.
func TestOrphanThatIsBusyIsLeftToItsJob(t *testing.T) {
	l, fr, _ := newLoop(1)
	ctx := context.Background()
	l.Observe(ctx, queued(1, linuxLabels...))
	l.Dispatch(ctx)
	fr.removeErr = runners.ErrRunnerBusy
	done := queued(1, linuxLabels...)
	done.Status = "completed"
	l.Observe(ctx, done)
	used := map[string]int{"m1": 1}
	l.slotsFree(used, l.Now().Add(time.Hour))
	if used["m1"] != 1 {
		t.Fatalf("a busy runner keeps its slot, used %d", used["m1"])
	}
}

// OPS150 (c): the reason names what holds the slots, in one line and with no
// clock, so it does not change each minute.
func TestReasonNamesWhatHoldsTheSlots(t *testing.T) {
	l, _, now := newLoop(2)
	ctx := context.Background()
	l.Observe(ctx, queued(1, linuxLabels...))
	l.Observe(ctx, queued(2, linuxLabels...))
	l.Dispatch(ctx)
	l.Observe(ctx, queued(3, linuxLabels...))
	l.Dispatch(ctx)
	want := "every ephemeral runner of the machine is in use (2 of 2 slots: 2 waiting for GitHub with no job yet)"
	if got := l.Reason("m1"); !strings.HasSuffix(got, want) || strings.Contains(got, "\n") {
		t.Fatalf("reason %q, want it to end with %q", got, want)
	}
	l.Observe(ctx, github.Job{ID: 1, Repository: "alice/demo", Status: "in_progress", RunnerName: "crsp-job-1-1"})
	*now = now.Add(time.Second)
	l.Dispatch(ctx)
	want = "(2 of 2 slots: 1 running a job, 1 waiting for GitHub with no job yet)"
	if got := l.Reason("m1"); !strings.HasSuffix(got, want) {
		t.Fatalf("reason %q, want it to end with %q", got, want)
	}
}

// OPS150 (b): a runner whose job ended does not hold the slot beyond the grace
// even when GitHub still lists it as waiting.
func TestEndedJobRunnerNamedInReasonWhileBeingRemoved(t *testing.T) {
	l, fr, _ := newLoop(1)
	ctx := context.Background()
	l.Observe(ctx, queued(1, linuxLabels...))
	l.Dispatch(ctx)
	fr.removeErr = errors.New("github unreachable")
	done := queued(1, linuxLabels...)
	done.Status = "completed"
	l.Observe(ctx, done)
	l.Observe(ctx, queued(2, linuxLabels...))
	l.Dispatch(ctx)
	want := "(1 of 1 slots: 1 waiting for GitHub for a job that ended, being removed)"
	if got := l.Reason("m1"); !strings.HasSuffix(got, want) {
		t.Fatalf("reason %q, want it to end with %q", got, want)
	}
}
