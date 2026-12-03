package settings

import (
	"context"
	"errors"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
)

// CRSP522: Layers from job needs is offer until set; automatic is stored and
// audited once; a change of the pool defaults keeps it; an unknown mode is
// refused.
func TestLayersMode(t *testing.T) {
	ctx := context.Background()
	s, l := setup(t)
	if m, err := s.LayersMode(ctx); err != nil || m != LayersOffer {
		t.Fatalf("default = %q %v", m, err)
	}
	if err := s.SetLayersMode(ctx, owner, LayersAutomatic); err != nil {
		t.Fatal(err)
	}
	if err := s.SetLayersMode(ctx, owner, LayersAutomatic); err != nil {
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
	if m, _ := s.LayersMode(ctx); m != LayersAutomatic {
		t.Fatalf("after a pool change = %q", m)
	}
	var re *RangeError
	if err := s.SetLayersMode(ctx, owner, "sometimes"); !errors.As(err, &re) {
		t.Fatalf("unknown mode: %v", err)
	}
}
