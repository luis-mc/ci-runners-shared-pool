package doctor

import "testing"

func TestFillFix(t *testing.T) {
	cases := []struct {
		name string
		in   Finding
		want Fix
	}{
		{"ok untouched", Finding{Severity: OK, Fix: Fix{Text: "x. y"}}, Fix{Text: "x. y"}},
		{"fills what and target", Finding{Severity: Warn, Subject: Subject{Kind: "machine", Name: "mac1"}, Fix: Fix{Text: "Start it. Then wait."}},
			Fix{Text: "Start it. Then wait.", What: "Start it.", Target: "mac1"}},
		{"keeps set fields", Finding{Severity: Fail, Subject: Subject{Name: "m"}, Fix: Fix{Text: "t", What: "w", Target: "g"}},
			Fix{Text: "t", What: "w", Target: "g"}},
		{"controller has no target", Finding{Severity: Warn, Subject: Subject{Kind: "controller", Name: "Controller"}, Fix: Fix{Text: "t"}},
			Fix{Text: "t", What: "t"}},
		{"admin follows needs_admin", Finding{Severity: Skip, NeedsAdmin: true, Subject: Subject{Name: "m"}, Fix: Fix{Text: "t"}},
			Fix{Text: "t", What: "t", Target: "m", Admin: true}},
	}
	for _, c := range cases {
		if got := FillFix(c.in).Fix; got != c.want {
			t.Errorf("%s: got %+v want %+v", c.name, got, c.want)
		}
	}
}
