package main

import (
	"context"
	"encoding/json"
	"log/slog"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/events"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

type capturePub struct {
	mu  sync.Mutex
	got chan []byte
	typ events.Type
}

func (p *capturePub) Publish(t events.Type, data []byte) {
	p.mu.Lock()
	p.typ = t
	p.mu.Unlock()
	p.got <- data
}

// CRSP613: every committed audit row is published as one audit.added event carrying the row as the list shows it.
func TestAuditRowIsPublishedOnInsert(t *testing.T) {
	ctx := context.Background()
	db, err := store.OpenForTests(ctx, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	log := audit.New(db)
	pub := &capturePub{got: make(chan []byte, 4)}
	db.SetAuditNotify(auditNotifier(ctx, slog.Default(), log, pub))

	if err := log.Record(ctx, audit.Actor{Login: "luis-mc", Source: audit.SourceWeb}, "settings.update", audit.Target{Type: "setting", ID: "x"}, map[string]any{"summary": "changed x"}); err != nil {
		t.Fatal(err)
	}
	select {
	case b := <-pub.got:
		var ev struct {
			ID     int64  `json:"id"`
			Action string `json:"action"`
			Actor  string `json:"actor"`
			Kind   string `json:"kind"`
		}
		if err := json.Unmarshal(b, &ev); err != nil {
			t.Fatal(err)
		}
		pub.mu.Lock()
		typ := pub.typ
		pub.mu.Unlock()
		if typ != events.AuditAdded || ev.ID == 0 || ev.Action != "settings.update" || ev.Actor != "luis-mc" || ev.Kind != "person" {
			t.Fatalf("event %s %+v", typ, ev)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("no audit.added event was published")
	}
}

// D201: inside a Doctor fix the machine service and the runner service write no row of their own.
func TestCoveredContextWritesNoServiceRow(t *testing.T) {
	ctx := context.Background()
	db, err := store.OpenForTests(ctx, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	rec := audit.New(db)
	repo := auditedRepo{rec: rec}
	count := func() int {
		page, err := rec.List(ctx, audit.Filter{})
		if err != nil {
			t.Fatal(err)
		}
		return len(page.Items)
	}
	if err := repo.Audit(audit.WithCovered(ctx), "luis-mc", "machine.resume", "m1", "resumed"); err != nil || count() != 0 {
		t.Fatalf("covered: err %v, rows %d", err, count())
	}
	runnerAudit{}.Audit(audit.WithCovered(ctx), "luis-mc", "runner.remove", "m1", "r1", "removed") // nil auth: would panic if it wrote
}
