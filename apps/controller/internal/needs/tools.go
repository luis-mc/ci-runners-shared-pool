package needs

// Tools from job needs (CRSP860, runners R5.51). The scan reads each Linux pool
// job's run steps and the scripts they call for tools the pool image lacks
// (rpmbuild, gpg, shellcheck and the like, from internal/toolmap). The packages
// are stored with the record; the pool image gets one cached layer with them,
// never the base image. Nothing runs and nothing is installed by the scan.

import (
	"path"
	"regexp"
	"sort"
	"strings"

	"gopkg.in/yaml.v3"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/toolmap"
)

// ToolHit is one tool the jobs call, where the scan found it and the packages
// that give it.
type ToolHit struct {
	Tool     string   `json:"tool"`
	Packages []string `json:"packages"`
	// Sources are the files that call it: the workflow file or the script.
	Sources []string `json:"sources"`
}

// Why is the plain line of a hit: "gpg (package gnupg), in scripts/ci/pkg.py".
func (h ToolHit) Why() string {
	return toolmap.Hit{Tool: h.Tool, Packages: h.Packages}.Why() + ", in " + strings.Join(h.Sources, ", ")
}

// Limits of the script reading, so a large repository costs a few downloads.
const (
	MaxScripts    = 24
	MaxScriptSize = 256 << 10
)

// reScriptPath finds a path of a script a step runs (python3 scripts/ci/x.py,
// ./build.sh, bash tools/pkg.sh). Only files the caller fetched are used.
var reScriptPath = regexp.MustCompile(`(?:^|[\s"'=(;&|])((?:\.{1,2}/)?[A-Za-z0-9_][A-Za-z0-9_./-]*\.(?:py|sh|bash))(?:$|[\s"')\\;&|:])`)

// scriptPaths are the repository paths of the scripts a text names, cleaned
// (no leading ./, no .. above the root, slashes forward).
func scriptPaths(text string) []string {
	seen := map[string]bool{}
	var out []string
	for _, m := range reScriptPath.FindAllStringSubmatch(text, -1) {
		p := path.Clean(strings.TrimPrefix(m[1], "./"))
		if p == "." || p == ".." || strings.HasPrefix(p, "../") || strings.HasPrefix(p, "/") || seen[p] {
			continue
		}
		seen[p] = true
		out = append(out, p)
	}
	sort.Strings(out)
	return out
}

// runTexts are the `run:` texts of every step of one job.
func runTexts(jn *yaml.Node) []string {
	var out []string
	if steps := mapValue(jn, "steps"); steps != nil && steps.Kind == yaml.SequenceNode {
		for _, st := range steps.Content {
			if r := mapValue(st, "run"); r != nil && r.Value != "" {
				out = append(out, r.Value)
			}
		}
	}
	return out
}

// ScriptPaths lists the scripts the workflow files and the scripts already read
// call, which are not read yet (at most max). The caller reads them and calls
// again until the list is empty (a script that calls a script).
func ScriptPaths(files, have map[string][]byte, max int) []string {
	want := map[string]bool{}
	add := func(text string) {
		for _, p := range scriptPaths(text) {
			if _, ok := have[p]; !ok {
				want[p] = true
			}
		}
	}
	for p, b := range files {
		if ext := strings.ToLower(path.Ext(p)); ext != ".yml" && ext != ".yaml" {
			continue
		}
		var doc yaml.Node
		if yaml.Unmarshal(b, &doc) != nil {
			continue
		}
		jobs := jobsNode(&doc)
		if jobs == nil {
			continue
		}
		for i := 1; i < len(jobs.Content); i += 2 {
			for _, t := range runTexts(jobs.Content[i]) {
				add(t)
			}
		}
	}
	for _, b := range have {
		add(string(b))
	}
	out := make([]string, 0, len(want))
	for p := range want {
		out = append(out, p)
	}
	sort.Strings(out)
	if max > 0 && len(out) > max {
		out = out[:max]
	}
	return out
}

type toolScan struct {
	scripts map[string][]byte
	hits    map[string]*ToolHit
}

func newToolScan(scripts map[string][]byte) *toolScan {
	return &toolScan{scripts: scripts, hits: map[string]*ToolHit{}}
}

func (t *toolScan) found(text, source string) {
	for _, h := range toolmap.Detect(text) {
		have := t.hits[h.Tool]
		if have == nil {
			have = &ToolHit{Tool: h.Tool, Packages: h.Packages}
			t.hits[h.Tool] = have
		}
		for _, s := range have.Sources {
			if s == source {
				return
			}
		}
		have.Sources = append(have.Sources, source)
	}
}

// job reads one job: its run steps, and the scripts they call, two levels deep.
func (t *toolScan) job(ref JobRef, jn *yaml.Node, ns []Need) {
	if !poolJob(ns) {
		return
	}
	seen := map[string]bool{}
	var walk func(text string, depth int)
	walk = func(text string, depth int) {
		if depth > 2 {
			return
		}
		for _, p := range scriptPaths(text) {
			body, ok := t.scripts[p]
			if !ok || seen[p] {
				continue
			}
			seen[p] = true
			t.found(string(body), p)
			walk(string(body), depth+1)
		}
	}
	for _, r := range runTexts(jn) {
		t.found(r, ref.Workflow)
		walk(r, 1)
	}
}

// result is the hits sorted by tool, and the union of their packages.
func (t *toolScan) result() ([]ToolHit, []string) {
	names := make([]string, 0, len(t.hits))
	for n := range t.hits {
		names = append(names, n)
	}
	sort.Strings(names)
	var hits []ToolHit
	var all []toolmap.Hit
	for _, n := range names {
		h := *t.hits[n]
		sort.Strings(h.Sources)
		hits = append(hits, h)
		all = append(all, toolmap.Hit{Tool: h.Tool, Packages: h.Packages})
	}
	return hits, toolmap.Packages(all)
}
