// Package needs reads what a repository's workflows need from a runner and
// matches each need against the pool (github-integration R5.118, R5.119).
//
// Scan reads the workflow files only: it never runs repository code and never
// calls GitHub. Per job it finds the runs-on labels (a string, a list, a
// mapping with labels, a matrix value, `${{ vars.X }}` and
// `${{ fromJSON(vars.X || ...) }}` resolved against the repository's
// variables), whether the job needs a container backend (container:,
// services:, docker in a step), and the OS, architecture and size the labels
// or the CRSP_RUNS_ON_* variable name say. Jobs that need the same thing are
// one Need.
package needs

import (
	"path"
	"regexp"
	"sort"
	"strings"
	"time"

	"gopkg.in/yaml.v3"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/runson"
)

// JobRef is one job that has a need.
type JobRef struct {
	Workflow string `json:"workflow"`
	Job      string `json:"job"`
	Line     int    `json:"line"`
}

// Need is one distinct thing some jobs ask a runner for.
type Need struct {
	Key  string `json:"key"`
	OS   string `json:"os,omitempty"`   // linux, windows, macos; "" when unknown
	Arch string `json:"arch,omitempty"` // x64, arm64; "" when any
	Size string `json:"size,omitempty"` // small, medium, large; "" when any
	// Container is true when a job uses container:, services: or docker.
	Container bool `json:"container,omitempty"`
	// Hosted is true when the labels are GitHub-hosted ones.
	Hosted bool     `json:"hosted,omitempty"`
	Labels []string `json:"labels"`
	// Variable is the CRSP_RUNS_ON_* (or CRSP_<JOB>) variable the jobs read.
	Variable string `json:"variable,omitempty"`
	// VariableSet says whether Variable is set on the repository.
	VariableSet bool `json:"variable_set,omitempty"`
	// Unresolved is a runs-on expression the scan could not resolve.
	Unresolved string   `json:"unresolved,omitempty"`
	Jobs       []JobRef `json:"jobs"`
	// Database is db_env or services when the jobs expect a database (CRSP651):
	// they read the old pool's db.env, or declare a services: database. The
	// need is then about the database, not a runner's labels.
	Database string `json:"database,omitempty"`
	// Layer is the optional pool layer the jobs need (CRSP522); the need is
	// then about the layer, not a runner's labels.
	Layer string `json:"layer,omitempty"`
	// DetectedBy says what the scan found, in plain words.
	DetectedBy []string `json:"detected_by,omitempty"`
	// InstallsItself: every job of a browsers need runs playwright install
	// itself; it still needs the layer's system libraries.
	InstallsItself bool `json:"installs_itself,omitempty"`
}

// Record is the stored result of one scan of a repository.
type Record struct {
	ScannedAt time.Time `json:"scanned_at"`
	Needs     []Need    `json:"needs"`
	// BadFiles are workflow files that are not valid YAML.
	BadFiles []string `json:"bad_files,omitempty"`
	// Error says why the workflow files could not be read; Needs is then the
	// last good scan's.
	Error string `json:"error,omitempty"`
	// Vars are the repository's CRSP_* variables as the scan read them, so a
	// match never calls GitHub. Other variables are not kept.
	Vars map[string]string `json:"vars,omitempty"`
	// Tools are the tools the Linux pool jobs call that the pool image may
	// lack, with the files that call them, and ToolPackages is the union of
	// their packages (CRSP860). The pool image gets one cached layer with them.
	Tools        []ToolHit `json:"tools,omitempty"`
	ToolPackages []string  `json:"tool_packages,omitempty"`
}

var (
	reMatrix  = regexp.MustCompile(`^\$\{\{\s*matrix\.([A-Za-z_][A-Za-z0-9_-]*)\s*\}\}$`)
	rePlain   = regexp.MustCompile(`^\$\{\{\s*vars\.([A-Za-z_][A-Za-z0-9_]*)\s*\}\}$`)
	reDocker  = regexp.MustCompile(`(?m)(^|[\s;&|(])(docker|docker-compose)(\s|$)`)
	reSizeVar = regexp.MustCompile(`^CRSP_RUNS_ON_(LINUX|WINDOWS|MACOS)(?:_(SMALL|MEDIUM|LARGE))?$`)
	reHosted  = regexp.MustCompile(`(?i)^(ubuntu|windows|macos)-(latest|\d[\w.]*)(-arm|-arm64|-large|-xlarge|-intel)?$`)
)

// Scan reads every workflow file and returns the needs of their jobs. vars is
// the repository's variables (name to value). files maps a path to content.
func Scan(files map[string][]byte, vars map[string]string) Record {
	return ScanWith(files, vars, ScanInput{})
}

// ScanWith is Scan that also finds the optional pool layers the jobs need
// (CRSP522): one extra Need per layer, after the others.
func ScanWith(files map[string][]byte, vars map[string]string, in ScanInput) Record {
	paths := make([]string, 0, len(files))
	for p := range files {
		if ext := strings.ToLower(path.Ext(p)); ext == ".yml" || ext == ".yaml" {
			paths = append(paths, p)
		}
	}
	sort.Strings(paths)
	var rec Record
	for k, v := range vars {
		if strings.HasPrefix(k, "CRSP_") {
			if rec.Vars == nil {
				rec.Vars = map[string]string{}
			}
			rec.Vars[k] = v
		}
	}
	layers := newLayerScan(in)
	tools := newToolScan(in.Scripts)
	byKey := map[string]*Need{}
	var order []string
	add := func(n Need, ref JobRef) {
		n.Key = key(n)
		if have, ok := byKey[n.Key]; ok {
			have.Jobs = append(have.Jobs, ref)
			return
		}
		n.Jobs = []JobRef{ref}
		byKey[n.Key] = &n
		order = append(order, n.Key)
	}
	for _, p := range paths {
		jobs, err := runson.Parse(p, files[p])
		if err != nil {
			rec.BadFiles = append(rec.BadFiles, p)
			continue
		}
		var doc yaml.Node
		_ = yaml.Unmarshal(files[p], &doc) // runson.Parse already read it
		jobNodes := jobsNode(&doc)
		for _, j := range jobs {
			jn := mapValue(jobNodes, j.Job)
			container := usesContainer(jn)
			ref := JobRef{Workflow: p, Job: j.Job, Line: j.Line}
			ns := jobNeeds(j, jn, vars)
			for _, n := range ns {
				n.Container = container
				add(n, ref)
			}
			layers.job(ref, jn, ns)
			tools.job(ref, jn, ns)
		}
	}
	for _, k := range order {
		rec.Needs = append(rec.Needs, *byKey[k])
	}
	rec.Needs = append(rec.Needs, layers.needs()...)
	rec.Needs = append(rec.Needs, databaseNeeds(files)...)
	rec.Tools, rec.ToolPackages = tools.result()
	return rec
}

var reAndOr = regexp.MustCompile(`^\$\{\{\s*[^|]+?&&\s*'([^']+)'\s*\|\|\s*'([^']+)'\s*\}\}$`)

// jobNeeds resolves the runs-on of one job into one need per label set (a
// matrix gives one per value).
func jobNeeds(j runson.Job, jn *yaml.Node, vars map[string]string) []Need {
	switch j.Kind {
	case runson.Literal:
		return []Need{fromLabels(j.Labels)}
	case runson.Variable:
		labels, ok, _ := j.Resolve(vars)
		name := j.Var
		set := false
		for _, v := range append([]string{j.Var}, j.Vars...) {
			if _, s := vars[v]; s {
				name, set = v, true
				break
			}
		}
		if !set && len(j.Vars) > 0 {
			name = j.Vars[len(j.Vars)-1] // the most general variable: CRSP_RUNS_ON_<OS>
		}
		n := Need{Labels: []string{}}
		if ok {
			n = fromLabels(labels)
		}
		n.Variable, n.VariableSet = name, set
		varHints(&n, name)
		if !ok {
			n.Unresolved = "vars." + name
		}
		return []Need{n}
	}
	// Unresolved: a matrix value or `${{ vars.X }}`.
	expr := strings.TrimSpace(j.Expr)
	if m := rePlain.FindStringSubmatch(expr); m != nil {
		if v, set := vars[m[1]]; set && strings.TrimSpace(v) != "" {
			n := fromLabels(splitLabels(v))
			n.Variable, n.VariableSet = m[1], true
			varHints(&n, m[1])
			return []Need{n}
		}
		n := Need{Labels: []string{}, Variable: m[1], Unresolved: expr}
		varHints(&n, m[1])
		return []Need{n}
	}
	if m := reMatrix.FindStringSubmatch(expr); m != nil {
		if sets := matrixValues(jn, m[1], vars); len(sets) > 0 {
			return sets
		}
	}
	// `cond && 'a' || 'b'` with both leaves quoted literals asks for exactly
	// one of the two (CRSP638): one need for each.
	if m := reAndOr.FindStringSubmatch(expr); m != nil {
		return []Need{fromLabels([]string{m[1]}), fromLabels([]string{m[2]})}
	}
	return []Need{{Labels: []string{}, Unresolved: expr}}
}

// matrixValues reads strategy.matrix.<name> and the include entries that set
// it. Each value is a label or a list of labels; an expression is resolved
// like runs-on itself. Nil when the matrix is itself an expression.
func matrixValues(jn *yaml.Node, name string, vars map[string]string) []Need {
	strategy := mapValue(jn, "strategy")
	matrix := mapValue(strategy, "matrix")
	if matrix == nil || matrix.Kind != yaml.MappingNode {
		return nil
	}
	var out []Need
	value := func(v *yaml.Node) {
		switch v.Kind {
		case yaml.ScalarNode:
			s := strings.TrimSpace(v.Value)
			if m := rePlain.FindStringSubmatch(s); m != nil {
				if val, ok := vars[m[1]]; ok {
					n := fromLabels(splitLabels(val))
					n.Variable, n.VariableSet = m[1], true
					varHints(&n, m[1])
					out = append(out, n)
					return
				}
				n := Need{Labels: []string{}, Variable: m[1], Unresolved: s}
				varHints(&n, m[1])
				out = append(out, n)
				return
			}
			if strings.Contains(s, "${{") {
				out = append(out, Need{Labels: []string{}, Unresolved: s})
				return
			}
			out = append(out, fromLabels([]string{s}))
		case yaml.SequenceNode:
			var labels []string
			for _, c := range v.Content {
				if c.Kind != yaml.ScalarNode || strings.Contains(c.Value, "${{") {
					out = append(out, Need{Labels: []string{}, Unresolved: "matrix." + name})
					return
				}
				labels = append(labels, c.Value)
			}
			out = append(out, fromLabels(labels))
		}
	}
	if list := mapValue(matrix, name); list != nil {
		switch list.Kind {
		case yaml.SequenceNode:
			for _, v := range list.Content {
				value(v)
			}
		default:
			return nil // fromJSON(...) or another expression
		}
	}
	if inc := mapValue(matrix, "include"); inc != nil && inc.Kind == yaml.SequenceNode {
		for _, e := range inc.Content {
			if v := mapValue(e, name); v != nil {
				value(v)
			}
		}
	}
	return out
}

// splitLabels reads a variable used as `${{ vars.X }}`: one label, or a JSON
// list when it looks like one.
func splitLabels(v string) []string {
	if l, ok := runson.ParseLabelList(v); ok {
		return l
	}
	return []string{strings.TrimSpace(v)}
}

// fromLabels gives the need of a literal label set: hosted or not, OS and arch.
func fromLabels(labels []string) Need {
	n := Need{Labels: append([]string{}, labels...)}
	n.Hosted = Hosted(labels)
	for _, l := range labels {
		lo := strings.ToLower(l)
		switch {
		case lo == "linux" || strings.HasPrefix(lo, "ubuntu"):
			n.OS = "linux"
		case lo == "windows" || strings.HasPrefix(lo, "windows-"):
			n.OS = "windows"
		case lo == "macos" || strings.HasPrefix(lo, "macos-"):
			n.OS = "macos"
		}
		switch {
		case lo == "x64":
			n.Arch = "x64"
		case lo == "arm64":
			n.Arch = "arm64"
		case n.Hosted && (strings.HasSuffix(lo, "-arm") || strings.HasSuffix(lo, "-arm64")):
			n.Arch = "arm64"
		}
	}
	return n
}

// varHints reads the OS and size a CRSP_RUNS_ON_<OS>[_<SIZE>] name gives.
func varHints(n *Need, name string) {
	m := reSizeVar.FindStringSubmatch(name)
	if m == nil {
		return
	}
	if n.OS == "" {
		n.OS = strings.ToLower(m[1])
	}
	n.Size = strings.ToLower(m[2])
}

// Hosted says whether a label set asks for GitHub-hosted runners: no
// self-hosted label and every label a hosted image name.
func Hosted(labels []string) bool {
	if len(labels) == 0 || runson.SelfHosted(labels) {
		return false
	}
	for _, l := range labels {
		if !reHosted.MatchString(l) {
			return false
		}
	}
	return true
}

// usesContainer: container:, services:, a docker:// action, a docker/ action
// or a docker command in a run step.
func usesContainer(jn *yaml.Node) bool {
	if jn == nil {
		return false
	}
	if mapValue(jn, "container") != nil || mapValue(jn, "services") != nil {
		return true
	}
	steps := mapValue(jn, "steps")
	if steps == nil || steps.Kind != yaml.SequenceNode {
		return false
	}
	for _, st := range steps.Content {
		if u := mapValue(st, "uses"); u != nil {
			v := strings.ToLower(u.Value)
			if strings.HasPrefix(v, "docker://") || strings.HasPrefix(v, "docker/") {
				return true
			}
		}
		if r := mapValue(st, "run"); r != nil && reDocker.MatchString(r.Value) {
			return true
		}
	}
	return false
}

func jobsNode(doc *yaml.Node) *yaml.Node {
	if doc == nil || len(doc.Content) == 0 {
		return nil
	}
	return mapValue(doc.Content[0], "jobs")
}

func mapValue(n *yaml.Node, k string) *yaml.Node {
	if n == nil || n.Kind != yaml.MappingNode {
		return nil
	}
	for i := 0; i+1 < len(n.Content); i += 2 {
		if n.Content[i].Value == k {
			return n.Content[i+1]
		}
	}
	return nil
}

func key(n Need) string {
	l := make([]string, len(n.Labels))
	for i, s := range n.Labels {
		l[i] = strings.ToLower(s)
	}
	sort.Strings(l)
	b := func(v bool) string {
		if v {
			return "1"
		}
		return "0"
	}
	k := strings.Join([]string{n.OS, n.Arch, n.Size, b(n.Container), b(n.Hosted), strings.Join(l, ","), n.Variable, n.Unresolved}, "|")
	if n.Layer != "" {
		k += "|layer:" + n.Layer
	}
	return k
}
