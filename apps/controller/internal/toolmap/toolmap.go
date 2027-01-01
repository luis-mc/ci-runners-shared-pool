// Package toolmap maps the command-line tools a repository's CI calls to the
// distribution packages that give them (CRSP860). The scan reads the workflow
// files and the scripts they call, finds known tool names, and the pool image
// gets one cached layer with the matching packages (runners R5.51). The map is
// one data file, tools.json: a new tool is a one-line change.
package toolmap

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"regexp"
	"sort"
	"strings"
)

//go:embed tools.json
var data []byte

// Hit is one tool a text calls and the packages that give it.
type Hit struct {
	Tool     string   `json:"tool"`
	Packages []string `json:"packages"`
}

var table = mustLoad(data)

func mustLoad(b []byte) map[string][]string {
	var f struct {
		Tools map[string][]string `json:"tools"`
	}
	if err := json.Unmarshal(b, &f); err != nil {
		panic(fmt.Sprintf("toolmap: tools.json: %v", err))
	}
	return f.Tools
}

// Tools lists the known tool names, sorted.
func Tools() []string {
	out := make([]string, 0, len(table))
	for t := range table {
		out = append(out, t)
	}
	sort.Strings(out)
	return out
}

// PackagesOf returns the packages of a known tool.
func PackagesOf(tool string) ([]string, bool) {
	p, ok := table[tool]
	return append([]string(nil), p...), ok
}

var matchers = func() map[string]*regexp.Regexp {
	m := map[string]*regexp.Regexp{}
	for t := range table {
		// A tool is a whole word: not part of a longer name (gpg2, rpm-ostree,
		// libgpg), not a file extension (x.rpm) and not a path part (/rpm/x).
		m[t] = regexp.MustCompile(`(?:^|[^A-Za-z0-9_.\-/])` + regexp.QuoteMeta(t) + `(?:$|[^A-Za-z0-9_\-/.])`)
	}
	return m
}()

// Detect finds the known tools a script or step text calls, sorted by tool.
// Comment lines (starting with #) are skipped.
func Detect(text string) []Hit {
	var kept []string
	for _, line := range strings.Split(text, "\n") {
		if strings.HasPrefix(strings.TrimSpace(line), "#") {
			continue
		}
		kept = append(kept, line)
	}
	body := strings.Join(kept, "\n")
	var out []Hit
	for _, t := range Tools() {
		if matchers[t].MatchString(body) {
			out = append(out, Hit{Tool: t, Packages: append([]string(nil), table[t]...)})
		}
	}
	return out
}

// Packages is the sorted union of the packages of the hits, without repeats.
func Packages(hits []Hit) []string {
	set := map[string]bool{}
	for _, h := range hits {
		for _, p := range h.Packages {
			set[p] = true
		}
	}
	out := make([]string, 0, len(set))
	for p := range set {
		out = append(out, p)
	}
	sort.Strings(out)
	return out
}

// Merge is the sorted union of package lists, without repeats and blanks.
func Merge(lists ...[]string) []string {
	set := map[string]bool{}
	for _, l := range lists {
		for _, p := range l {
			if p = strings.TrimSpace(p); p != "" {
				set[p] = true
			}
		}
	}
	out := make([]string, 0, len(set))
	for p := range set {
		out = append(out, p)
	}
	sort.Strings(out)
	return out
}

// Why is the plain line for one hit: "gpg (package gnupg)".
func (h Hit) Why() string {
	return h.Tool + " (package " + strings.Join(h.Packages, ", ") + ")"
}
