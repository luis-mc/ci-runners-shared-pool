package routing

import (
	"bytes"
	"encoding/json"
	"fmt"
	"regexp"
	"sort"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/runson"
)

// RoutedJob is a job whose runs-on reads a pool variable (CRSP_RUNS_ON_<OS>, or a
// size variable such as CRSP_RUNS_ON_LINUX_LARGE), or already a per-job variable.
// A job that still reads a name older versions wrote (RUNS_ON_<OS>,
// RUNS_ON_<OS>_<SIZE>) is routed too: Base is then the new name and OldBase is
// set, so the patch rewrites it to the new name.
type RoutedJob struct {
	Path string
	Key  string
	Line int
	OS   string
	// Base is the pool variable the job falls back to, "" when none.
	Base string
	// OldBase is true when the runs-on reads the old name of Base (RUNS_ON_<OS>).
	OldBase bool
	// PerJob is true when the runs-on already reads a CRSP_ variable first.
	PerJob bool
	// Default is the labels after the last ||, empty when the job has none.
	Default []string
	// Legacy lists the variables the job read before crsp that the patch keeps
	// as fallbacks, in order: the dev-standards names CI_RUNS_ON and
	// CI_RUNS_ON_WINDOWS, and any other variable beside them (NIGHTLY_RUNS_ON).
	// Deleting the CRSP_ variables then brings back the old routing.
	Legacy []string
	// FromCI is true when the pool variable was derived from a CI_RUNS_ON name
	// and the chain holds no CRSP_RUNS_ON_ variable yet, so the patch rewrites it.
	FromCI bool
	// Chain is every variable the runs-on reads, in order (the fallback chain).
	Chain []string
}

// sizeVarRE is a pool variable: CRSP_RUNS_ON_<OS> or CRSP_RUNS_ON_<OS>_<SIZE>,
// or the same without CRSP_, the name older versions wrote (CRSP229).
var sizeVarRE = regexp.MustCompile(`^(CRSP_)?RUNS_ON_(LINUX|WINDOWS|MACOS)(_[A-Z][A-Z0-9]*)?$`)

// ciVarRE is the dev-standards runner variable: CI_RUNS_ON (Linux),
// CI_RUNS_ON_WINDOWS, and CI_RUNS_ON_<OS> or CI_RUNS_ON_<OS>_<SIZE>. A job that
// reads one is routable (CRSP402).
var ciVarRE = regexp.MustCompile(`^CI_RUNS_ON(?:_(LINUX|WINDOWS|MACOS)(_[A-Z][A-Z0-9]*)?)?$`)

// Routed reads the routed jobs of a set of workflow files, sorted by path and
// line. A job with literal labels, a matrix value or no variable is not routed.
func Routed(files map[string][]byte) []RoutedJob {
	paths := make([]string, 0, len(files))
	for p := range files {
		paths = append(paths, p)
	}
	sort.Strings(paths)
	var out []RoutedJob
	for _, p := range paths {
		jobs, err := runson.Parse(p, files[p])
		if err != nil {
			continue
		}
		for _, j := range jobs {
			if j.Kind != runson.Variable {
				continue
			}
			chain := j.Vars
			if len(chain) == 0 {
				chain = []string{j.Var}
			}
			rj := RoutedJob{Path: p, Key: j.Job, Line: j.Line, Default: j.Labels, Chain: chain}
			ciOS, ciBase, poolSeen := "", "", false
			for _, v := range chain {
				if m := sizeVarRE.FindStringSubmatch(v); m != nil {
					rj.OS, rj.Base, rj.OldBase = strings.ToLower(m[2]), PoolVarPrefix+m[2]+m[3], m[1] == ""
					poolSeen = true
				} else if IsJobVar(v) {
					rj.PerJob = true
				} else if m := ciVarRE.FindStringSubmatch(v); m != nil {
					os := m[1]
					if os == "" {
						os = "LINUX"
					}
					ciOS, ciBase = strings.ToLower(os), PoolVarPrefix+os+m[2]
					rj.Legacy = append(rj.Legacy, v)
				} else if !IsPoolVar(v) {
					rj.Legacy = append(rj.Legacy, v)
				}
			}
			if rj.Base == "" && ciBase != "" {
				rj.OS, rj.Base, rj.FromCI = ciOS, ciBase, true
			}
			if rj.Base == "" {
				continue
			}
			if poolSeen {
				rj.FromCI = false
			}
			if !rj.FromCI && !hasCI(rj.Legacy) {
				rj.Legacy = nil // an old pool name is rewritten; other variables are not ours to carry
			}
			out = append(out, rj)
		}
	}
	return out
}

func hasCI(vars []string) bool {
	for _, v := range vars {
		if ciVarRE.MatchString(v) {
			return true
		}
	}
	return false
}

// Change is one runs-on line the patch rewrites.
type Change struct {
	Job  string
	Line int
	From string
	To   string
	// Hosted is true when the job named a GitHub-hosted runner (ubuntu-latest) and
	// the change moves it to crsp only, with no hosted fallback (CRSP407).
	Hosted bool
}

// HostedJob is a job whose runs-on names a GitHub-hosted runner as a literal.
type HostedJob struct {
	Path  string
	Key   string
	Line  int
	OS    string // linux, windows or macos
	Label string // the literal, such as windows-latest
}

// hostedRE is a GitHub-hosted runner label: ubuntu-latest, ubuntu-24.04,
// windows-2022, macos-14, macos-13-xlarge.
var hostedRE = regexp.MustCompile(`^(ubuntu|windows|macos)-[A-Za-z0-9][A-Za-z0-9._-]*$`)

var hostedOS = map[string]string{"ubuntu": "linux", "windows": "windows", "macos": "macos"}

// Hosted reads the jobs of a set of workflow files whose runs-on is one
// GitHub-hosted label, written as a string or as a one-item list, sorted by path
// and line. A matrix value, a self-hosted list and any other expression are not
// hosted jobs.
func Hosted(files map[string][]byte) []HostedJob {
	paths := make([]string, 0, len(files))
	for p := range files {
		paths = append(paths, p)
	}
	sort.Strings(paths)
	var out []HostedJob
	for _, p := range paths {
		jobs, err := runson.Parse(p, files[p])
		if err != nil {
			continue
		}
		for _, j := range jobs {
			if j.Kind != runson.Literal || len(j.Labels) != 1 || !hostedRE.MatchString(j.Labels[0]) {
				continue
			}
			os := hostedOS[strings.SplitN(j.Labels[0], "-", 2)[0]]
			out = append(out, HostedJob{Path: p, Key: j.Job, Line: j.Line, OS: os, Label: j.Labels[0]})
		}
	}
	return out
}

// HostedExpression is the runs-on of a job that moves from a hosted runner to
// crsp only: no default, so a missing variable never falls back to GitHub.
func HostedExpression(varName, base string) string {
	return "${{ fromJSON(vars." + varName + " || vars." + base + ") }}"
}

// FilePatch is the new content of one workflow file.
type FilePatch struct {
	Path    string
	Old     []byte
	New     []byte
	Changes []Change
}

// Patch is the one-time workflow change: every routed runs-on becomes the
// per-job form, with the pool variable and a hosted label as fallback.
type Patch struct {
	Files []FilePatch
	// Skipped lists routed jobs whose runs-on is not on one line, so the
	// patch leaves them as they are ("path: job").
	Skipped []string
	// Hosted lists the jobs the patch moves from a GitHub-hosted runner to crsp
	// only (CRSP407). They run nowhere else once the pull request is merged.
	Hosted []HostedJob
}

// Empty says whether the patch changes nothing.
func (p Patch) Empty() bool { return len(p.Files) == 0 }

var hostedFor = map[string]string{"linux": "ubuntu-latest", "windows": "windows-latest", "macos": "macos-latest"}

// Expression is the per-job runs-on: fromJSON(vars.CRSP_E2E || vars.CRSP_RUNS_ON_LINUX || '"ubuntu-latest"').
// A default the job already had stays the last fallback.
func Expression(varName, base, os string, def []string) string {
	return expression(varName, base, os, def, nil)
}

// expression builds the runs-on of one routed job. legacy are the variables the
// job read before, kept after the pool variable. A job that had legacy
// variables and no default keeps no default: the old behaviour stays the way back.
func expression(varName, base, os string, def, legacy []string) string {
	var b strings.Builder
	b.WriteString("${{ fromJSON(vars." + varName + " || vars." + base)
	for _, v := range legacy {
		b.WriteString(" || vars." + v)
	}
	switch {
	case len(def) == 1:
		b.WriteString(" || '" + jsonString(def[0]) + "'")
	case len(def) > 1:
		b.WriteString(" || '" + jsonList(def) + "'")
	case len(legacy) == 0:
		b.WriteString(" || '" + jsonString(hostedFor[os]) + "'")
	}
	b.WriteString(") }}")
	return b.String()
}

func jsonString(s string) string { return fmt.Sprintf("%q", s) }

func jsonList(l []string) string {
	var b strings.Builder
	b.WriteByte('[')
	for i, s := range l {
		if i > 0 {
			b.WriteByte(',')
		}
		fmt.Fprintf(&b, "%q", s)
	}
	b.WriteByte(']')
	return b.String()
}

var runsOnLineRE = regexp.MustCompile(`^(\s*(?:-\s+)?runs-on:\s*)(\S.*?)(\s+#.*)?$`)

// MakePatch builds the patch for the workflow files of a repository. Variable
// names come from VarNames over every routed job key, so the patch and the
// variables the sync writes always agree.
func MakePatch(files map[string][]byte) Patch { return MakePatchWith(files, nil) }

// Resolve says which labels a routed job asks for, read from the stored
// repository variables (name to value; names compare without case): the first
// variable of the chain that is set, else the default. ok is false when the
// job names no label at all (no variable set, no default) or the value is not
// a label or a list of labels.
func (r RoutedJob) Resolve(vars map[string]string) (labels []string, ok bool) {
	for _, v := range r.Chain {
		for name, val := range vars {
			if !strings.EqualFold(name, v) || strings.TrimSpace(val) == "" {
				continue
			}
			var one string
			if json.Unmarshal([]byte(val), &one) == nil {
				return []string{one}, one != ""
			}
			var many []string
			if json.Unmarshal([]byte(val), &many) == nil {
				return many, len(many) > 0
			}
			return nil, false
		}
	}
	return r.Default, len(r.Default) > 0
}

// ReachesCrsp says whether a job that asks for these labels is not on a
// GitHub-hosted runner: at least one label is not a hosted label, so a self-hosted
// list such as ["self-hosted","linux","crsp-home"] reaches crsp.
func ReachesCrsp(labels []string) bool {
	for _, l := range labels {
		if !hostedRE.MatchString(l) {
			return true
		}
	}
	return false
}

// MakePatchWith is MakePatch for a repository whose variables are known: a
// routed job whose labels, resolved with vars, already reach crsp is left
// alone, because there is nothing to switch (LOOK117). nil vars (not read)
// keeps every routed job in the patch.
func MakePatchWith(files map[string][]byte, vars map[string]string) Patch {
	return MakePatchForRunners(files, vars, nil)
}

// reachesRunners says whether a job that asks for labels reaches a crsp runner.
// With the label sets of the crsp runners it is "some runner carries all of
// them" (so a pre-crsp label such as pool-main does not count); with nil it is
// ReachesCrsp (CRSP638).
func reachesRunners(labels []string, runners [][]string) bool {
	if runners == nil {
		return ReachesCrsp(labels)
	}
	if !ReachesCrsp(labels) {
		return false
	}
	for _, have := range runners {
		if runson.Carries(append([]string{"self-hosted"}, have...), labels) {
			return true
		}
	}
	return false
}

// MakePatchForRunners is MakePatchWith that also knows the label sets of the
// crsp runners (each with its system and architecture): a routed job whose
// labels no crsp runner carries is switched, not left alone.
func MakePatchForRunners(files map[string][]byte, vars map[string]string, runners [][]string) Patch {
	routed := Routed(files)
	hosted := Hosted(files)
	keys := make([]string, 0, len(routed)+len(hosted))
	for _, r := range routed {
		keys = append(keys, r.Key)
	}
	for _, h := range hosted {
		keys = append(keys, h.Key)
	}
	names := VarNames(keys)
	byPath := map[string][]RoutedJob{}
	for _, r := range routed {
		byPath[r.Path] = append(byPath[r.Path], r)
	}
	hostedBy := map[string][]HostedJob{}
	for _, h := range hosted {
		hostedBy[h.Path] = append(hostedBy[h.Path], h)
	}
	var patch Patch
	seen := map[string]bool{}
	paths := make([]string, 0, len(byPath)+len(hostedBy))
	for p := range byPath {
		seen[p] = true
		paths = append(paths, p)
	}
	for p := range hostedBy {
		if !seen[p] {
			paths = append(paths, p)
		}
	}
	sort.Strings(paths)
	for _, p := range paths {
		old := files[p]
		lines := strings.Split(string(old), "\n")
		fp := FilePatch{Path: p, Old: old}
		for _, r := range byPath[p] {
			if r.PerJob && !r.OldBase && !r.FromCI {
				continue
			}
			// A job that reads only a pre-crsp variable (CI_RUNS_ON) and already
			// resolves to crsp has nothing to switch. A job that reads a pool
			// variable keeps the per-job rewrite: the pool needs that form to
			// give the job its own label.
			if vars != nil && r.FromCI {
				if labels, ok := r.Resolve(vars); ok && reachesRunners(labels, runners) {
					continue
				}
			}
			if r.Line < 1 || r.Line > len(lines) {
				patch.Skipped = append(patch.Skipped, p+": "+r.Key)
				continue
			}
			ln := strings.TrimRight(lines[r.Line-1], "\r")
			m := runsOnLineRE.FindStringSubmatch(ln)
			if m == nil || !strings.Contains(m[2], "${{") {
				patch.Skipped = append(patch.Skipped, p+": "+r.Key)
				continue
			}
			to := m[1] + expression(names[r.Key], r.Base, r.OS, r.Default, r.Legacy) + m[3]
			lines[r.Line-1] = to + strings.TrimPrefix(lines[r.Line-1], ln)
			fp.Changes = append(fp.Changes, Change{Job: r.Key, Line: r.Line, From: ln, To: to})
		}
		for _, h := range hostedBy[p] {
			if h.Line < 1 || h.Line > len(lines) {
				patch.Skipped = append(patch.Skipped, p+": "+h.Key)
				continue
			}
			ln := strings.TrimRight(lines[h.Line-1], "\r")
			m := runsOnLineRE.FindStringSubmatch(ln)
			if m == nil || !isHostedValue(m[2], h.Label) {
				patch.Skipped = append(patch.Skipped, p+": "+h.Key)
				continue
			}
			to := m[1] + HostedExpression(names[h.Key], PoolVarPrefix+strings.ToUpper(h.OS)) + m[3]
			lines[h.Line-1] = to + strings.TrimPrefix(lines[h.Line-1], ln)
			fp.Changes = append(fp.Changes, Change{Job: h.Key, Line: h.Line, From: ln, To: to, Hosted: true})
			patch.Hosted = append(patch.Hosted, h)
		}
		sort.Slice(fp.Changes, func(i, j int) bool { return fp.Changes[i].Line < fp.Changes[j].Line })
		if len(fp.Changes) > 0 {
			fp.New = []byte(strings.Join(lines, "\n"))
			patch.Files = append(patch.Files, fp)
		}
	}
	return patch
}

// HostedNote is the text the pull request and the preview show when the patch
// moves jobs off GitHub-hosted runners; "" when it moves none (CRSP407).
func (p Patch) HostedNote() string {
	if len(p.Hosted) == 0 {
		return ""
	}
	var jobs, osNames []string
	seen := map[string]bool{}
	for _, h := range p.Hosted {
		jobs = append(jobs, "`"+h.Path+"` job `"+h.Key+"` (was `"+h.Label+"`)")
		if !seen[h.OS] {
			seen[h.OS] = true
			osNames = append(osNames, PoolVarPrefix+strings.ToUpper(h.OS))
		}
	}
	return "These jobs named a GitHub-hosted runner and will no longer run on GitHub-hosted runners: they run only on crsp runners, and wait when none is free. They need the repository variable " +
		strings.Join(osNames, ", ") + " (crsp writes it when the repository uses the pool): " + strings.Join(jobs, ", ") + "."
}

// isHostedValue says whether the runs-on value on its line is the label alone,
// bare, quoted or as a one-item flow list.
func isHostedValue(v, label string) bool {
	v = strings.TrimSpace(v)
	if strings.HasPrefix(v, "[") && strings.HasSuffix(v, "]") {
		v = strings.TrimSpace(v[1 : len(v)-1])
	}
	return strings.Trim(v, `'"`) == label
}

// Diff writes the patch as a unified diff that git apply takes, three lines
// of context. Every change replaces one line, so hunks never shift.
func (p Patch) Diff() string {
	var b bytes.Buffer
	for _, f := range p.Files {
		old := strings.Split(string(f.Old), "\n")
		if len(old) > 0 && old[len(old)-1] == "" {
			old = old[:len(old)-1]
		}
		fmt.Fprintf(&b, "diff --git a/%s b/%s\n--- a/%s\n+++ b/%s\n", f.Path, f.Path, f.Path, f.Path)
		newText := strings.Split(string(f.New), "\n")
		const ctx = 3
		type hunk struct{ from, to int } // 0-based inclusive line range
		var hunks []hunk
		for _, c := range f.Changes {
			lo, hi := c.Line-1-ctx, c.Line-1+ctx
			if lo < 0 {
				lo = 0
			}
			if hi > len(old)-1 {
				hi = len(old) - 1
			}
			if n := len(hunks); n > 0 && lo <= hunks[n-1].to+1 {
				hunks[n-1].to = hi
				continue
			}
			hunks = append(hunks, hunk{lo, hi})
		}
		for _, h := range hunks {
			n := h.to - h.from + 1
			fmt.Fprintf(&b, "@@ -%d,%d +%d,%d @@\n", h.from+1, n, h.from+1, n)
			for i := h.from; i <= h.to; i++ {
				if i < len(newText) && newText[i] != old[i] {
					fmt.Fprintf(&b, "-%s\n+%s\n", old[i], newText[i])
				} else {
					fmt.Fprintf(&b, " %s\n", old[i])
				}
			}
		}
	}
	return b.String()
}
