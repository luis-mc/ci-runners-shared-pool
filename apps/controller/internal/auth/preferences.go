package auth

import "context"

// Preferences is one user's look settings (web-console 4.9, CRSP468). Layout and Theme are ids; Mode is system, dark
// or light; TextSize is a percent; Graphs is blocks or dots; CRT is off, subtle or full (LOOK359). An empty CRT is a look
// saved before the CRT layer: it reads as its layout's default.
type Preferences struct {
	Layout   string
	Theme    string
	Mode     string
	TextSize int
	Graphs   string
	CRT      string
}

// PreferencesUpdate carries the fields a save sends; a nil field keeps what is stored.
type PreferencesUpdate struct {
	Layout   *string
	Theme    *string
	Mode     *string
	TextSize *int
	Graphs   *string
	CRT      *string
}

// DefaultPreferences is what a user with no saved record reads: Terminal with the default colours, which resolve to
// Dracula (owner decisions D461 and D469, LOOK259; before them the default layout was Bulletin, CRSP558).
var DefaultPreferences = Preferences{Layout: "current", Theme: "default", Mode: "system", TextSize: 100, Graphs: "blocks"}

// Modes the console offers (web-console 4.9).
var Modes = []string{"system", "dark", "light"}

// TextSizes are the text sizes in percent.
var TextSizes = []int{70, 80, 90, 100, 110, 120, 130}

// GraphStyles are the graph styles.
var GraphStyles = []string{"blocks", "dots"}

// CRTStrengths are the CRT layer strengths (LOOK359).
var CRTStrengths = []string{"off", "subtle", "full"}

// DefaultCRT is the CRT a layout opens with: Terminal and Phosphor Full, every other layout Off (LOOK359, LOOK284). A record
// with no CRT of its own (a look saved before the CRT layer, or a layout just picked) shows no `crt` field, and the console
// reads it as its layout's default; the layout and the scheme stay as saved.
func DefaultCRT(layout string) string {
	if layout == "current" || layout == "phosphor" {
		return "full"
	}
	return "off"
}

// LayoutSlugs are the 10 console layouts. The list is the one place the server reads; a test compares it with the
// console's own list. Frames, Tree, Pulse, Ledger, Greenhouse and Pool Map were removed (LOOK175).
var LayoutSlugs = []string{
	"current", "neon", "gates", "prompt", "bulletin", "phosphor",
	"mission", "pixel", "sheet", "radar",
}

// MachineThemeIDs are the three 80s machine colour schemes (LOOK359, packages/ui/src/themes.ts). A test compares them
// with the TypeScript list.
var MachineThemeIDs = []string{"vt100-green", "ibm-amber", "micro-c64"}

// ThemeIDs are the theme ids a save may carry: the default, the 12 console themes of packages/ui/src/themes.ts, the 3
// machine schemes and one `<slug>-default` per layout. A test compares the 12 and the 3 with the TypeScript list.
var ThemeIDs = func() []string {
	ids := []string{"default",
		"phosphor", "tokyo-night", "catppuccin", "gruvbox", "solarized", "nord",
		"terminal-green", "terminal-amber", "terminal-ice", "terminal-btop", "terminal-dracula", "terminal-mocha",
	}
	ids = append(ids, MachineThemeIDs...)
	for _, l := range LayoutSlugs {
		ids = append(ids, l+"-default")
	}
	return ids
}()

func oneOf[T comparable](v T, list []T) bool {
	for _, x := range list {
		if x == v {
			return true
		}
	}
	return false
}

// Preferences reads the user's own record, or the defaults when none was saved. A stored layout the console no
// longer has (a removed layout, LOOK175) reads as Terminal, and a stored theme it no longer has reads as the default
// theme; the other fields are returned as stored. The stored record is not rewritten until the next save.
func (s *Service) Preferences(ctx context.Context, p Principal) (Preferences, error) {
	if err := Require(p, RoleViewer); err != nil {
		return Preferences{}, err
	}
	got, ok, err := s.store.GetPreferences(ctx, p.UserID)
	if err != nil {
		return Preferences{}, err
	}
	if !ok {
		return DefaultPreferences, nil
	}
	return withoutRemovedChoices(got), nil
}

// withoutRemovedChoices maps a layout or theme id the console no longer offers to the default one (LOOK175, D461): a
// layout not in LayoutSlugs reads as Terminal ("current"), a theme not in ThemeIDs as "default". "current-default" is
// Terminal's own palette, which is the default colours, so it reads as "default" too.
func withoutRemovedChoices(p Preferences) Preferences {
	if !oneOf(p.Layout, LayoutSlugs) {
		p.Layout = DefaultPreferences.Layout
	}
	if !oneOf(p.Theme, ThemeIDs) || p.Theme == "current-default" {
		p.Theme = DefaultPreferences.Theme
	}
	return p
}

// UpdatePreferences saves the fields sent into the user's own record and returns the result. Each new value is
// checked; a bad one refuses the whole save.
func (s *Service) UpdatePreferences(ctx context.Context, p Principal, u PreferencesUpdate) (Preferences, error) {
	cur, err := s.Preferences(ctx, p)
	if err != nil {
		return Preferences{}, err
	}
	if u.Layout != nil {
		if !oneOf(*u.Layout, LayoutSlugs) {
			return Preferences{}, Invalid("layout is not one the console has")
		}
		cur.Layout = *u.Layout
		// Picking a layout brings its own CRT (empty reads as the layout's default); a CRT sent beside it wins (LOOK359).
		cur.CRT = ""
	}
	if u.Theme != nil {
		// An older client sent the mode as "theme": with no mode beside it, that is still the mode.
		if oneOf(*u.Theme, Modes) && u.Mode == nil {
			u.Mode, u.Theme = u.Theme, nil
		}
	}
	if u.Theme != nil {
		if !oneOf(*u.Theme, ThemeIDs) {
			return Preferences{}, Invalid("theme is not one the console has")
		}
		cur.Theme = *u.Theme
	}
	if u.Mode != nil {
		if !oneOf(*u.Mode, Modes) {
			return Preferences{}, Invalid("mode must be system, dark or light")
		}
		cur.Mode = *u.Mode
	}
	if u.TextSize != nil {
		if !oneOf(*u.TextSize, TextSizes) {
			return Preferences{}, Invalid("text size must be 70, 80, 90, 100, 110, 120 or 130")
		}
		cur.TextSize = *u.TextSize
	}
	if u.Graphs != nil {
		if !oneOf(*u.Graphs, GraphStyles) {
			return Preferences{}, Invalid("graphs must be blocks or dots")
		}
		cur.Graphs = *u.Graphs
	}
	if u.CRT != nil {
		if !oneOf(*u.CRT, CRTStrengths) {
			return Preferences{}, Invalid("crt must be off, subtle or full")
		}
		cur.CRT = *u.CRT
	}
	if err := s.store.SetPreferences(ctx, p.UserID, cur); err != nil {
		return Preferences{}, err
	}
	return cur, nil
}
