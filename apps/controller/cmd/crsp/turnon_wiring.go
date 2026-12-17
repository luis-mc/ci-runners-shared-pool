package main

// LOOK433 (console port T7): the state of Turn on and the loop that makes the planned runners the moment their
// machine is Ready.

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

// turnOnRows keeps the rows of Turn on in the settings table.
type turnOnRows struct{ db *store.Store }

func (r turnOnRows) Setting(ctx context.Context, key string) (string, bool, error) {
	rows, err := r.db.ListSettings(ctx)
	if err != nil {
		return "", false, err
	}
	for _, s := range rows {
		if s.Key == key {
			return s.Value, true, nil
		}
	}
	return "", false, nil
}

func (r turnOnRows) SetSetting(ctx context.Context, key, value, by string) error {
	return r.db.WithTx(ctx, func(tx *store.Tx) error { return tx.SetSetting(key, value, by) })
}

// wireTurnOn sets the Turn on state and starts the planned runners loop; Close stops it.
func wireTurnOn(ctx context.Context, c *controller, db *store.Store) {
	c.Options.TurnOn = &runners.TurnOnState{Rows: turnOnRows{db: db}}
	loopCtx, stop := context.WithCancel(ctx)
	done := make(chan struct{})
	opts := c.Options
	go func() { defer close(done); api.RunPlannedRunners(loopCtx, opts) }()
	c.closers = append(c.closers, func() { stop(); <-done })
}
