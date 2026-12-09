package store

import (
	"context"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/analytics"
)

func TestAnalyticsStateRoundTrip(t *testing.T) {
	ctx := context.Background()
	s, err := OpenForTests(ctx, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = s.Close() })
	a := s.AnalyticsState()
	now := time.Date(2026, 12, 8, 10, 0, 0, 0, time.UTC)
	if _, ok, err := a.Get(ctx, "finding-1"); err != nil || ok {
		t.Fatalf("empty store: ok %v err %v", ok, err)
	}
	until := now.Add(analytics.HideFor)
	if err := a.Put(ctx, analytics.Stored{ID: "finding-1", State: analytics.Hidden, HiddenUntil: until}, now); err != nil {
		t.Fatal(err)
	}
	if err := a.Put(ctx, analytics.Stored{ID: "finding-2", State: analytics.Applied, AppliedAt: now}, now); err != nil {
		t.Fatal(err)
	}
	got, ok, err := a.Get(ctx, "finding-1")
	if err != nil || !ok || got.State != analytics.Hidden || !got.HiddenUntil.Equal(until) || !got.AppliedAt.IsZero() {
		t.Fatalf("hidden: %+v ok %v err %v", got, ok, err)
	}
	// A second Put replaces the first.
	if err := a.Put(ctx, analytics.Stored{ID: "finding-1", State: analytics.Applied, AppliedAt: now}, now); err != nil {
		t.Fatal(err)
	}
	all, err := a.All(ctx)
	if err != nil || len(all) != 2 || all["finding-1"].State != analytics.Applied || !all["finding-2"].AppliedAt.Equal(now) {
		t.Fatalf("all: %+v err %v", all, err)
	}
	if err := a.Delete(ctx, "finding-1"); err != nil {
		t.Fatal(err)
	}
	if _, ok, _ := a.Get(ctx, "finding-1"); ok {
		t.Fatal("deleted state is still there")
	}
}
