package machines_test

import (
	"context"
	"testing"
)

// A report every few minutes with the same facts, only the free disk moving,
// writes no audit row; a real change writes one sentence (owner D184).
func TestFactsReportWritesARowOnlyOnChange(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	jr, _ := e.joined("GameRoomPC")
	id := jr.GetMachineId()
	rows := func() int {
		n := 0
		for _, a := range e.Repo.AuditLog() {
			if a.Action == "machine.facts.change" {
				n++
			}
		}
		return n
	}
	base := testFacts("GameRoomPC")
	if err := e.Svc.HandleFacts(ctx, id, "1.0.0", base); err != nil {
		t.Fatal(err)
	}
	before := rows()
	for i := 0; i < 5; i++ {
		f := testFacts("GameRoomPC")
		f.DiskFreeBytes -= int64(i+1) << 30
		f.DetectedAtUnixMs += int64(i+1) * 600000
		if err := e.Svc.HandleFacts(ctx, id, "1.0.0", f); err != nil {
			t.Fatal(err)
		}
	}
	if got := rows(); got != before {
		t.Fatalf("same facts wrote %d new rows", got-before)
	}
	stopped := testFacts("GameRoomPC")
	for _, b := range stopped.Backends {
		if b.Name == "docker" {
			b.Usable = false
		}
	}
	if err := e.Svc.HandleFacts(ctx, id, "1.0.0", stopped); err != nil {
		t.Fatal(err)
	}
	if got := rows(); got != before+1 {
		t.Fatalf("a real change wrote %d new rows", got-before)
	}
	last := e.Repo.AuditLog()[len(e.Repo.AuditLog())-1]
	if last.Detail != "GameRoomPC: Docker stopped" {
		t.Errorf("sentence %q", last.Detail)
	}
}
