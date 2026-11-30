package auth

import (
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
	if len(ts) != 12 {
		t.Fatalf("the console has %d theme ids, want 12: %v", len(ts), ts)
	}
	for _, id := range ts {
		if !slices.Contains(ThemeIDs, id) {
			t.Errorf("theme id %q is in themes.ts but not in ThemeIDs", id)
		}
	}
	for _, id := range ThemeIDs {
		if id == "default" || len(id) > 8 && id[len(id)-8:] == "-default" {
			continue
		}
		if !slices.Contains(ts, id) {
			t.Errorf("theme id %q is in ThemeIDs but not in themes.ts", id)
		}
	}
	if len(LayoutSlugs) != 16 {
		t.Fatalf("%d layouts, want 16", len(LayoutSlugs))
	}
}
