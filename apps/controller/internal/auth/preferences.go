package auth

import "context"

// Preferences is one user's look settings (web-console 4.9, CRSP468). Layout and Theme are ids; Mode is system, dark
// or light; TextSize is a percent; Graphs is blocks or dots.
type Preferences struct {
	Layout   string
	Theme    string
	Mode     string
	TextSize int
	Graphs   string
}

// PreferencesUpdate carries the fields a save sends; a nil field keeps what is stored.
type PreferencesUpdate struct {
	Layout   *string
	Theme    *string
	Mode     *string
	TextSize *int
	Graphs   *string
}

// DefaultPreferences is what a user with no saved record reads. The default layout is Bulletin (owner decision
// 2 Dec 2026, CRSP558); a saved layout is kept.
var DefaultPreferences = Preferences{Layout: "bulletin", Theme: "default", Mode: "system", TextSize: 100, Graphs: "blocks"}

// Modes the console offers (web-console 4.9).
var Modes = []string{"system", "dark", "light"}

// TextSizes are the text sizes in percent.
var TextSizes = []int{70, 80, 90, 100, 110, 120, 130}

// GraphStyles are the graph styles.
var GraphStyles = []string{"blocks", "dots"}

// LayoutSlugs are the 16 console layouts. The list is the one place the server reads; a test compares it with the
// console's own list.
var LayoutSlugs = []string{
	"current", "classic", "neon", "gates", "prompt", "tree", "bulletin", "phosphor",
	"mission", "pulse", "pixel", "sheet", "ledger", "greenhouse", "radar", "poolmap",
}

// ThemeIDs are the theme ids a save may carry: the default, the 12 console themes of packages/ui/src/themes.ts and
// one `<slug>-default` per layout. A test compares the 12 with the TypeScript list.
var ThemeIDs = func() []string {
	ids := []string{"default",
		"phosphor", "tokyo-night", "catppuccin", "gruvbox", "solarized", "nord",
		"terminal-green", "terminal-amber", "terminal-ice", "terminal-btop", "terminal-dracula", "terminal-mocha",
	}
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

// Preferences reads the user's own record, or the defaults when none was saved. A stored value an older build
// wrote is returned as it is.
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
	return got, nil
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
	if err := s.store.SetPreferences(ctx, p.UserID, cur); err != nil {
		return Preferences{}, err
	}
	return cur, nil
}
