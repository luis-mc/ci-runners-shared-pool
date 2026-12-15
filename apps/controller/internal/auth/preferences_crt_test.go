package auth

import (
	"context"
	"testing"
)

// LOOK359: the CRT layer is saved with the look; a save may carry it, a bad value is refused, and picking a layout drops
// the stored value so the console reads that layout's default.
func TestPreferencesCRT(t *testing.T) {
	ctx := context.Background()
	store := NewMemStore()
	svc := New(store, Config{})
	p := Principal{UserID: 7, Login: "ann", Role: RoleViewer}
	str := func(s string) *string { return &s }

	got, err := svc.Preferences(ctx, p)
	if err != nil || got.CRT != "" {
		t.Fatalf("a user with no record has no CRT of their own: %+v %v", got, err)
	}
	got, err = svc.UpdatePreferences(ctx, p, PreferencesUpdate{CRT: str("subtle")})
	if err != nil || got.CRT != "subtle" {
		t.Fatalf("subtle not saved: %+v %v", got, err)
	}
	// A save of another field keeps it.
	got, _ = svc.UpdatePreferences(ctx, p, PreferencesUpdate{Theme: str("micro-c64")})
	if got.CRT != "subtle" || got.Theme != "micro-c64" {
		t.Errorf("a scheme save changed the CRT or lost the scheme: %+v", got)
	}
	if _, err := svc.UpdatePreferences(ctx, p, PreferencesUpdate{CRT: str("max")}); err == nil {
		t.Error("an unknown CRT strength was accepted")
	}
	// A layout pick without a CRT drops the stored one; a CRT beside it wins.
	got, _ = svc.UpdatePreferences(ctx, p, PreferencesUpdate{Layout: str("radar")})
	if got.CRT != "" {
		t.Errorf("a layout pick kept the old CRT: %+v", got)
	}
	got, _ = svc.UpdatePreferences(ctx, p, PreferencesUpdate{Layout: str("phosphor"), CRT: str("off")})
	if got.CRT != "off" {
		t.Errorf("a CRT sent with the layout was lost: %+v", got)
	}
}

func TestDefaultCRTPerLayout(t *testing.T) {
	for _, l := range LayoutSlugs {
		want := "off"
		if l == "current" || l == "phosphor" {
			want = "full"
		}
		if got := DefaultCRT(l); got != want {
			t.Errorf("%s: %s, want %s", l, got, want)
		}
	}
}
