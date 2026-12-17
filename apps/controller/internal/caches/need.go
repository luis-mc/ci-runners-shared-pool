package caches

import (
	"sort"
	"strings"
)

// Need is what a job's workflow asks for (D778). A job gets a cache volume
// for each kind it uses, with no switch to click.
type Need struct {
	// Uses are the `uses:` references of the job's steps, such as
	// "actions/setup-node@v4".
	Uses []string
	// Toolchains are toolchain names the image profile pins, such as "rust".
	Toolchains []string
}

func actionName(use string) string {
	use = strings.ToLower(strings.TrimSpace(use))
	if i := strings.IndexByte(use, '@'); i >= 0 {
		use = use[:i]
	}
	return use
}

// KindsFor lists the cache kinds a job needs, sorted: the Rust build cache for
// a Rust toolchain, the tool cache for any setup action or toolchain, the
// Actions cache receiver for a job that uses actions/cache.
func KindsFor(n Need) []string {
	set := map[string]bool{}
	for _, t := range n.Toolchains {
		set[KindTool] = true
		if strings.EqualFold(t, "rust") || strings.EqualFold(t, "cargo") {
			set[KindRust] = true
		}
	}
	for _, u := range n.Uses {
		a := actionName(u)
		switch {
		case a == "actions/cache" || strings.HasPrefix(a, "actions/cache/"):
			set[KindActions] = true
		case strings.HasPrefix(a, "actions/setup-"):
			set[KindTool] = true
		case strings.Contains(a, "rust-toolchain") || strings.Contains(a, "rust-cache"):
			set[KindTool], set[KindRust] = true, true
		}
	}
	out := make([]string, 0, len(set))
	for k := range set {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

// Keeps says whether the job keeps caches between jobs: it does when it needs
// any kind.
func Keeps(n Need) bool { return len(KindsFor(n)) > 0 }
