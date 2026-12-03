package settings

import (
	"context"
	"fmt"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

// Layers from job needs (CRSP522): what the controller does with a pool layer
// a repository's jobs need. It lives under its own key, beside the pool
// defaults, so a change to the defaults that does not name it keeps it.

const keyLayersMode = "layers_from_job_needs"

// Modes of Layers from job needs.
const (
	// LayersOffer: a needed layer is a Needs row with a button (the default).
	LayersOffer = "offer"
	// LayersAutomatic: the controller adds a needed layer itself; an image
	// rebuild only while the pool is idle.
	LayersAutomatic = "automatic"
)

// LayersMode returns Layers from job needs; an unset or unknown stored value
// is offer.
func (s *Service) LayersMode(ctx context.Context) (string, error) {
	raw, ok, err := s.raw(ctx, keyLayersMode)
	if err != nil || !ok || raw != LayersAutomatic {
		return LayersOffer, err
	}
	return LayersAutomatic, nil
}

// SetLayersMode stores Layers from job needs and writes one audit row; an
// unchanged value writes nothing.
func (s *Service) SetLayersMode(ctx context.Context, actor audit.Actor, mode string) error {
	target := audit.Target{Type: "settings", ID: "pool"}
	if mode != LayersOffer && mode != LayersAutomatic {
		msg := fmt.Sprintf("layers_from_job_needs must be %s or %s", LayersOffer, LayersAutomatic)
		_ = audit.New(s.db).RecordRefused(ctx, actor, "settings.pool.update", target, map[string]any{"summary": msg})
		return &RangeError{Problems: []string{msg}}
	}
	before, err := s.LayersMode(ctx)
	if err != nil {
		return err
	}
	if before == mode {
		return nil
	}
	return s.db.WithTx(ctx, func(tx *store.Tx) error {
		if err := tx.SetSetting(keyLayersMode, mode, actor.Login); err != nil {
			return err
		}
		return audit.RecordTx(tx, actor, "settings.pool.update", target, map[string]any{"layers_from_job_needs": before + " -> " + mode})
	})
}
