package main

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/netscan"
)

type memKV map[string]string

func (m memKV) RawSetting(_ context.Context, k string) (string, bool, error) {
	v, ok := m[k]
	return v, ok, nil
}
func (m memKV) PutRawSetting(_ context.Context, k, v, _ string) error { m[k] = v; return nil }

// LOOK498: scanning is off by default, and the permission and the ignored list survive a new store over the same table.
func TestScanStoreKeepsChoices(t *testing.T) {
	kv := memKV{}
	a := newScanStore(kv)
	if a.Enabled() {
		t.Fatal("scanning must be off by default")
	}
	a.SetEnabled(true)
	a.Ignore(netscan.Found{ID: "x1", Name: "nas"})
	b := newScanStore(kv)
	if !b.Enabled() || len(b.Ignored()) != 1 || b.Ignored()[0].Name != "nas" {
		t.Fatalf("not kept: %v %v", b.Enabled(), b.Ignored())
	}
	b.Unignore("x1")
	b.SetEnabled(false)
	if newScanStore(kv).Enabled() || len(newScanStore(kv).Ignored()) != 0 {
		t.Fatal("not removed")
	}
}
