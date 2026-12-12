package machinehealth

import (
	"context"
	"errors"
	"testing"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// OPS104: each try to start a pool container is handed to the audit log once.

func autoReport(starts ...*agentv1.PoolAutoStart) *agentv1.HealthReport {
	return &agentv1.HealthReport{PoolUse: &agentv1.PoolUseHealth{Known: true, AutoStarts: starts}}
}

func try(at time.Time, attempt int32, outcome string) *agentv1.PoolAutoStart {
	return &agentv1.PoolAutoStart{Container: "crsp-persistent-pool", AtUnixMs: at.UnixMilli(), Attempt: attempt, Outcome: outcome, ExitCode: 255}
}

func TestEachAutoStartIsAuditedOnceInOrder(t *testing.T) {
	ctx := context.Background()
	s, _, _ := newSvc(t)
	var got []AutoStartEvent
	s.AutoStart = func(_ context.Context, id string, e AutoStartEvent) error {
		if id != "m1" {
			t.Errorf("machine %q", id)
		}
		got = append(got, e)
		return nil
	}
	a, b := t0, t0.Add(time.Minute)
	// The agent lists the newest first here on purpose: the audit log gets them oldest first.
	if err := s.Ingest(ctx, "m1", autoReport(try(b, 2, "started"), try(a, 1, "failed"))); err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || got[0].Attempt != 1 || got[0].Outcome != "failed" || got[1].Attempt != 2 || got[0].ExitCode != 255 || !got[0].At.Equal(a) {
		t.Fatalf("%+v", got)
	}
	// The next report repeats the last 24 hours and adds one: only the new one is audited.
	c := b.Add(time.Minute)
	if err := s.Ingest(ctx, "m1", autoReport(try(a, 1, "failed"), try(b, 2, "started"), try(c, 3, "started"))); err != nil {
		t.Fatal(err)
	}
	if len(got) != 3 || got[2].Attempt != 3 {
		t.Fatalf("a repeated report writes no row twice: %+v", got)
	}
	if err := s.Ingest(ctx, "m1", autoReport(try(c, 3, "started"))); err != nil || len(got) != 3 {
		t.Fatalf("%v %+v", err, got)
	}
}

func TestAnAuditFailureIsTriedAgainWithTheNextReport(t *testing.T) {
	ctx := context.Background()
	s, _, _ := newSvc(t)
	fail := true
	var got []AutoStartEvent
	s.AutoStart = func(_ context.Context, _ string, e AutoStartEvent) error {
		if fail {
			return errors.New("the audit log is not writable")
		}
		got = append(got, e)
		return nil
	}
	rep := autoReport(try(t0, 1, "started"))
	if err := s.Ingest(ctx, "m1", rep); err == nil {
		t.Fatal("the failure is returned")
	}
	if v, err := s.View(ctx, "m1"); err != nil || !v.Reported {
		t.Fatalf("the report itself is still kept: %+v %v", v, err)
	}
	fail = false
	if err := s.Ingest(ctx, "m1", rep); err != nil || len(got) != 1 {
		t.Fatalf("%v %+v", err, got)
	}
}

func TestAutoStartsOfOneMachineDoNotHideAnothers(t *testing.T) {
	ctx := context.Background()
	s, _, _ := newSvc(t)
	n := 0
	s.AutoStart = func(context.Context, string, AutoStartEvent) error { n++; return nil }
	rep := autoReport(try(t0, 1, "started"))
	_ = s.Ingest(ctx, "m1", rep)
	_ = s.Ingest(ctx, "m2", rep)
	if n != 2 {
		t.Errorf("each machine has its own mark: %d", n)
	}
}

func TestNoAutoStartHookDropsTheEvents(t *testing.T) {
	s, _, _ := newSvc(t)
	if err := s.Ingest(context.Background(), "m1", autoReport(try(t0, 1, "started"))); err != nil {
		t.Fatal(err)
	}
}
