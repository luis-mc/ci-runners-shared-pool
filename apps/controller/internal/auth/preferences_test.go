package auth

import (
	"context"
	"os"
	"regexp"
	"slices"
	"testing"
)

// The 12 console theme ids live in packages/ui/src/themes.ts; the server reads its own list, so this test keeps the
// two the same (CRSP468).
func TestThemeIDsMatchTheConsoleThemes(t *testing.T) {
	b, err := os.ReadFile("../../../../packages/ui/src/themes.ts")
	if err != nil {
		t.Fatal(err)
	}
	src := string(b)
	block := func(name string) string {
		m := regexp.MustCompile(`(?s)export const ` + name + `[^=]*= \[(.*?)\n\];`).FindStringSubmatch(src)
		if m == nil {
			t.Fatalf("%s not found in themes.ts", name)
		}
		return m[1]
	}
	idRe := regexp.MustCompile(`id: '([a-z-]+)'`)
	var ts []string
	for _, m := range idRe.FindAllStringSubmatch(block("THEMES"), -1) {
		ts = append(ts, m[1])
	}
	for _, m := range idRe.FindAllStringSubmatch(block("TERMINAL_PALETTE_CHOICES"), -1) {
		ts = append(ts, "terminal-"+m[1])
	}
	// The three 80s machine schemes (LOOK359) have their own list on the server and in themes.ts.
	var machines []string
	for _, m := range regexp.MustCompile(`id: '([a-z0-9-]+)'`).FindAllStringSubmatch(block("MACHINE_SCHEME_CHOICES"), -1) {
		machines = append(machines, m[1])
	}
	if !slices.Equal(machines, MachineThemeIDs) {
		t.Errorf("machine scheme ids: themes.ts has %v, MachineThemeIDs has %v", machines, MachineThemeIDs)
	}
	for _, id := range machines {
		if !slices.Contains(ThemeIDs, id) {
			t.Errorf("machine scheme id %q is in themes.ts but not in ThemeIDs", id)
		}
	}
	if len(ts) != 12 {
		t.Fatalf("the console has %d theme ids, want 12: %v", len(ts), ts)
	}
	for _, id := range ts {
		if !slices.Contains(ThemeIDs, id) {
			t.Errorf("theme id %q is in themes.ts but not in ThemeIDs", id)
		}
	}
	for _, id := range ThemeIDs {
		if id == "default" || slices.Contains(MachineThemeIDs, id) || len(id) > 8 && id[len(id)-8:] == "-default" {
			continue
		}
		if !slices.Contains(ts, id) {
			t.Errorf("theme id %q is in ThemeIDs but not in themes.ts", id)
		}
	}
	if len(LayoutSlugs) != 10 {
		t.Fatalf("%d layouts, want 10", len(LayoutSlugs))
	}
	for _, gone := range []string{"classic", "tree", "pulse", "ledger", "greenhouse", "poolmap"} {
		if slices.Contains(LayoutSlugs, gone) || slices.Contains(ThemeIDs, gone+"-default") {
			t.Errorf("removed layout %q is still accepted", gone)
		}
	}
}

// A saved record that names a layout the console no longer has (Frames, Tree, Pulse, Ledger, Greenhouse, Pool Map;
// LOOK175) reads as Terminal ("current") with the default theme (D461, LOOK259: the default layout is Terminal, was Bulletin); a record that still holds valid choices is returned as stored.
func TestPreferencesOfARemovedLayoutFallBackToTerminal(t *testing.T) {
	ctx := context.Background()
	for _, gone := range []string{"classic", "tree", "pulse", "ledger", "greenhouse", "poolmap"} {
		store := NewMemStore()
		svc := New(store, Config{})
		p := Principal{UserID: 7, Login: "ann", Role: RoleViewer}
		_ = store.SetPreferences(ctx, 7, Preferences{Layout: gone, Theme: gone + "-default", Mode: "dark", TextSize: 120, Graphs: "dots"})
		got, err := svc.Preferences(ctx, p)
		if err != nil {
			t.Fatal(err)
		}
		want := Preferences{Layout: "current", Theme: "default", Mode: "dark", TextSize: 120, Graphs: "dots"}
		if got != want {
			t.Errorf("%s: got %+v, want %+v", gone, got, want)
		}
	}
	store := NewMemStore()
	svc := New(store, Config{})
	p := Principal{UserID: 7, Login: "ann", Role: RoleViewer}
	kept := Preferences{Layout: "radar", Theme: "nord", Mode: "light", TextSize: 90, Graphs: "blocks"}
	_ = store.SetPreferences(ctx, 7, kept)
	if got, _ := svc.Preferences(ctx, p); got != kept {
		t.Errorf("a record with valid choices changed: %+v", got)
	}
}

// LOOK259 D461/D469: a user with no record reads Terminal with the default colours, and "current-default" (Terminal's
// own palette, which is the default colours) reads as "default".
func TestPreferencesNoRecordReadsTerminalDefault(t *testing.T) {
	ctx := context.Background()
	store := NewMemStore()
	svc := New(store, Config{})
	p := Principal{UserID: 7, Login: "ann", Role: RoleViewer}
	got, err := svc.Preferences(ctx, p)
	if err != nil {
		t.Fatal(err)
	}
	want := Preferences{Layout: "current", Theme: "default", Mode: "system", TextSize: 100, Graphs: "blocks"}
	if got != want {
		t.Errorf("got %+v, want %+v", got, want)
	}
	_ = store.SetPreferences(ctx, 7, Preferences{Layout: "radar", Theme: "current-default", Mode: "light", TextSize: 90, Graphs: "dots"})
	got, _ = svc.Preferences(ctx, p)
	if got.Layout != "radar" || got.Theme != "default" {
		t.Errorf("current-default must read as default and keep the layout: %+v", got)
	}
	// current-default stays accepted on save.
	cd := "current-default"
	if _, err := svc.UpdatePreferences(ctx, p, PreferencesUpdate{Theme: &cd}); err != nil {
		t.Errorf("current-default refused: %v", err)
	}
}
