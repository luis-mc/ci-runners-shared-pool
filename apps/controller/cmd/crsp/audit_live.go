package main

// Audit rows on the live stream (CRSP613): each committed row becomes one audit.added event.

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/events"
)

// auditNotifier returns the function the store calls after an audit row commits. It reads the row back
// (the sentence is built at read time) on its own goroutine, so the writer never waits for it.
func auditNotifier(ctx context.Context, logger *slog.Logger, log *audit.Log, pub events.Publisher) func(id int64) {
	return func(id int64) {
		go func() {
			rctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
			defer cancel()
			ev, ok, err := log.Get(rctx, id)
			if err != nil {
				logger.Warn("audit row not sent to the live view", "err", err)
				return
			}
			if !ok {
				return
			}
			if b, err := json.Marshal(api.AuditEventJSON(ev)); err == nil {
				pub.Publish(events.AuditAdded, b)
			}
		}()
	}
}
