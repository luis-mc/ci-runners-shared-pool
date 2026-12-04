package settings

import (
	"context"
	"errors"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
)

// IMG8: Layers from job needs reads automatic until set; Ask first (offer) is
// stored and audited once; a change of the pool defaults keeps it; an unknown mode is
// refused.
func TestLayersMode(t *testing.T) {
	ctx := context.Background()
	s, l := setup(t)
	if m, err := s.LayersMode(ctx); err != nil || m != LayersAutomatic {
		t.Fatalf("default = %q %v", m, err)
	}
	if err := s.SetLayersMode(ctx, owner, LayersOffer); err != nil {
		t.Fatal(err)
	}
	if err := s.SetLayersMode(ctx, owner, LayersOffer); err != nil {
		t.Fatal(err)
	}
	if p, _ := l.List(ctx, audit.Filter{}); len(p.Items) != 1 || p.Items[0].Action != "settings.pool.update" {
		t.Fatalf("audit = %+v", p.Items)
	}
	p := DefaultPool
	p.DefaultJobSlots = 3
	if _, err := s.UpdatePool(ctx, owner, p); err != nil {
		t.Fatal(err)
	}
	if m, _ := s.LayersMode(ctx); m != LayersOffer {
		t.Fatalf("after a pool change = %q", m)
	}
	var re *RangeError
	if err := s.SetLayersMode(ctx, owner, "sometimes"); !errors.As(err, &re) {
		t.Fatalf("unknown mode: %v", err)
	}
}

// IMG8 (D217): a stored "offer" moves to automatic once, with one audit row;
// "Ask first" chosen after the move stays; a second run does nothing.
func TestMigrateLayersModeToAutomatic(t *testing.T) {
	ctx := context.Background()
	s, l := setup(t)
	if err := s.SetLayersMode(ctx, owner, LayersOffer); err != nil {
		t.Fatal(err)
	}
	moved, err := s.MigrateLayersModeToAutomatic(ctx)
	if err != nil || !moved {
		t.Fatalf("migrate = %v %v", moved, err)
	}
	if m, _ := s.LayersMode(ctx); m != LayersAutomatic {
		t.Fatalf("after the move = %q", m)
	}
	if err := s.SetLayersMode(ctx, owner, LayersOffer); err != nil {
		t.Fatal(err)
	}
	if moved, err := s.MigrateLayersModeToAutomatic(ctx); err != nil || moved {
		t.Fatalf("second run = %v %v", moved, err)
	}
	if m, _ := s.LayersMode(ctx); m != LayersOffer {
		t.Fatalf("Ask first after the move = %q", m)
	}
	system := 0
	p, _ := l.List(ctx, audit.Filter{})
	for _, it := range p.Items {
		if it.Action == "settings.pool.update" && it.Actor == "system" {
			system++
		}
	}
	if system != 1 {
		t.Fatalf("system audit rows = %d of %+v", system, p.Items)
	}
}
