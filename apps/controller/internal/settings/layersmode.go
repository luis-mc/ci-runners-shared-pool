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
	// LayersOffer: "Ask first", a needed layer is a Needs row with a button
	// (a choice, no longer the default).
	LayersOffer = "offer"
	// LayersAutomatic: the controller adds a needed layer itself, with no
	// click (the default). An image layer builds aside and switches when the
	// pool is idle.
	LayersAutomatic = "automatic"
)

// keyLayersModeMigrated marks the one-time move of every install to automatic
// (IMG8, D217).
const keyLayersModeMigrated = "layers_from_job_needs_migrated_img8"

// LayersMode returns Layers from job needs; an unset or unknown stored value
// is automatic (IMG8): detected needs are applied with no click.
func (s *Service) LayersMode(ctx context.Context) (string, error) {
	raw, ok, err := s.raw(ctx, keyLayersMode)
	if err != nil || !ok {
		return LayersAutomatic, err
	}
	if raw == LayersOffer {
		return LayersOffer, nil
	}
	return LayersAutomatic, nil
}

// MigrateLayersModeToAutomatic moves every install to automatic once, an
// explicitly stored "offer" included, and writes one audit row (IMG8, D217).
// It reports whether it moved the mode. Later runs do nothing, so "Ask first"
// chosen after the move stays.
func (s *Service) MigrateLayersModeToAutomatic(ctx context.Context) (bool, error) {
	if _, done, err := s.raw(ctx, keyLayersModeMigrated); err != nil || done {
		return false, err
	}
	before, err := s.LayersMode(ctx)
	if err != nil {
		return false, err
	}
	actor := audit.System
	target := audit.Target{Type: "settings", ID: "pool"}
	err = s.db.WithTx(ctx, func(tx *store.Tx) error {
		if before != LayersAutomatic {
			if err := tx.SetSetting(keyLayersMode, LayersAutomatic, actor.Login); err != nil {
				return err
			}
		}
		if err := tx.SetSetting(keyLayersModeMigrated, "true", actor.Login); err != nil {
			return err
		}
		return audit.RecordTx(tx, actor, "settings.pool.update", target, map[string]any{
			"layers_from_job_needs": before + " -> " + LayersAutomatic,
			"summary":               "Layers from job needs moved to Automatic once. Ask first is still a choice in Settings, Repositories.",
		})
	})
	return err == nil, err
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
