package cachetrust

import "testing"

func TestOf(t *testing.T) {
	base := Facts{Event: "push", Branch: "main", DefaultBranch: "main"}
	cases := []struct {
		name string
		mod  func(f *Facts)
		want Trust
	}{
		{"push to default", func(f *Facts) {}, Trusted},
		{"schedule on default", func(f *Facts) { f.Event = "schedule" }, Trusted},
		{"dispatch on default", func(f *Facts) { f.Event = "workflow_dispatch" }, Trusted},
		{"push to other branch", func(f *Facts) { f.Branch = "feature" }, Untrusted},
		{"pull request", func(f *Facts) { f.Event = "pull_request"; f.Branch = "main" }, Untrusted},
		{"pull_request_target", func(f *Facts) { f.Event = "pull_request_target" }, Untrusted},
		{"merge queue", func(f *Facts) { f.Event = "merge_group" }, Untrusted},
		{"fork", func(f *Facts) { f.FromFork = true }, Untrusted},
		{"unnamed event", func(f *Facts) { f.Event = "deployment" }, Untrusted},
		{"no event", func(f *Facts) { f.Event = "" }, Unknown},
		{"no default branch", func(f *Facts) { f.DefaultBranch = "" }, Unknown},
		{"no branch", func(f *Facts) { f.Branch = " " }, Unknown},
		{"partial", func(f *Facts) { f.Partial = true }, Unknown},
	}
	for _, c := range cases {
		f := base
		c.mod(&f)
		got := Of(f)
		if got != c.want {
			t.Errorf("%s: got %q want %q", c.name, got, c.want)
		}
		if got.MayWrite() != (c.want == Trusted) {
			t.Errorf("%s: MayWrite wrong", c.name)
		}
	}
}

func TestParseUnknownIsNoWrite(t *testing.T) {
	for _, s := range []string{"", "TRUSTED", "yes", "x"} {
		if Parse(s).MayWrite() {
			t.Errorf("Parse(%q) may write", s)
		}
	}
	if !Parse("trusted").MayWrite() || Parse("untrusted").MayWrite() {
		t.Error("parse trusted/untrusted wrong")
	}
}

func TestOwnCode(t *testing.T) {
	for _, c := range []struct {
		f    Facts
		want bool
	}{
		{Facts{Event: "push"}, true},
		{Facts{Event: "pull_request"}, true},
		{Facts{Event: "pull_request", FromFork: true}, false},
		{Facts{Event: "push", Partial: true}, false},
		{Facts{Event: "pull_request_target"}, false},
		{Facts{Event: "workflow_run"}, false},
		{Facts{}, false},
	} {
		if got := OwnCode(c.f); got != c.want {
			t.Errorf("OwnCode(%+v) = %v", c.f, got)
		}
	}
}
