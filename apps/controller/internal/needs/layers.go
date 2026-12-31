package needs

// Layers from job needs (CRSP522, runners R5.32). The scan finds which jobs
// need an optional pool layer; it never turns one on. Each layer the jobs need
// is one extra Need (OS linux) that carries the layer id, what the scan found
// and the jobs.

import (
	"encoding/json"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"gopkg.in/yaml.v3"
)

// BrowsersLayer is the layer id of the browsers and the libraries they load.
const BrowsersLayer = "browsers"

// LayerDef is one optional layer a job can ask for by a runs-on label.
type LayerDef struct {
	ID     string
	Labels []string
}

// ScanInput is what the scan reads beside the workflow files.
type ScanInput struct {
	// PackageJSON is the repository's root package.json; nil when it has none.
	PackageJSON []byte
	// Layers are the optional layers and the labels that ask for them.
	Layers []LayerDef
	// Scripts are the scripts the workflow steps call, by repository path,
	// read through the GitHub API (CRSP860); nil reads the workflow files only.
	Scripts map[string][]byte
}

var (
	// rePlaywright finds a step that runs Playwright: playwright, npx
	// playwright, pnpm exec playwright, yarn playwright and the like.
	rePlaywright = regexp.MustCompile(`(?m)(?:^|[\s;&|(])((?:(?:npx|bunx|yarn)\s+(?:--?[\w-]+\s+)*|pnpm\s+(?:exec\s+|dlx\s+)?)?playwright(?:\s+(?:install|test|install-deps))?)(?:\s|$)`)
	reInstall    = regexp.MustCompile(`playwright\s+install(?:\s|$)`)
	// rePackageRun finds a step that runs a Node package manager.
	rePackageRun = regexp.MustCompile(`(?m)(^|[\s;&|(])(npm|npx|pnpm|yarn|bun|bunx)(\s|$)`)
	reSpaces     = regexp.MustCompile(`\s+`)
)

// playwrightDependency says whether a package.json lists @playwright/test in
// its dependencies or devDependencies.
func playwrightDependency(pkg []byte) bool {
	if len(pkg) == 0 {
		return false
	}
	var p struct {
		Dependencies    map[string]any `json:"dependencies"`
		DevDependencies map[string]any `json:"devDependencies"`
	}
	if json.Unmarshal(pkg, &p) != nil {
		return false
	}
	_, a := p.Dependencies["@playwright/test"]
	_, b := p.DevDependencies["@playwright/test"]
	return a || b
}

// layerAcc gathers the jobs of one layer need.
type layerAcc struct {
	jobs     []JobRef
	seen     map[string]bool
	found    []string
	foundSet map[string]bool
	// browserJobs counts jobs that run Playwright; installers those that also
	// run playwright install.
	browserJobs, installers int
}

func (a *layerAcc) job(ref JobRef) {
	k := ref.Workflow + "\x00" + ref.Job
	if a.seen[k] {
		return
	}
	a.seen[k] = true
	a.jobs = append(a.jobs, ref)
}

func (a *layerAcc) detected(s string) {
	if a.foundSet[s] {
		return
	}
	a.foundSet[s] = true
	a.found = append(a.found, s)
}

type layerScan struct {
	in     ScanInput
	pkgDep bool
	byID   map[string]*layerAcc
}

func newLayerScan(in ScanInput) *layerScan {
	return &layerScan{in: in, pkgDep: playwrightDependency(in.PackageJSON), byID: map[string]*layerAcc{}}
}

func (l *layerScan) acc(id string) *layerAcc {
	a := l.byID[id]
	if a == nil {
		a = &layerAcc{seen: map[string]bool{}, foundSet: map[string]bool{}}
		l.byID[id] = a
	}
	return a
}

// poolJob says whether some need of the job can reach a Linux pool runner:
// not GitHub-hosted and not of another OS.
func poolJob(ns []Need) bool {
	for _, n := range ns {
		if !n.Hosted && (n.OS == "" || n.OS == "linux") {
			return true
		}
	}
	return false
}

// job reads one job for the layers it needs.
func (l *layerScan) job(ref JobRef, jn *yaml.Node, ns []Need) {
	// A runs-on label that asks for a layer (a label such as
	// windows-packaging reads as a Windows OS to fromLabels, so only hosted
	// label sets are left out here).
	for _, n := range ns {
		if n.Hosted {
			continue
		}
		for _, lab := range n.Labels {
			for _, d := range l.in.Layers {
				for _, want := range d.Labels {
					if strings.EqualFold(lab, want) {
						a := l.acc(d.ID)
						a.job(ref)
						a.detected("runs-on label " + strings.ToLower(lab) + " in " + ref.Workflow)
					}
				}
			}
		}
	}
	if !poolJob(ns) {
		return
	}
	// Playwright in a step, or a package.json that depends on it.
	var cmds []string
	installs, pkgRun := false, false
	if steps := mapValue(jn, "steps"); steps != nil && steps.Kind == yaml.SequenceNode {
		for _, st := range steps.Content {
			r := mapValue(st, "run")
			if r == nil {
				continue
			}
			for _, m := range rePlaywright.FindAllStringSubmatch(r.Value, -1) {
				cmds = append(cmds, reSpaces.ReplaceAllString(strings.TrimSpace(m[1]), " "))
			}
			if reInstall.MatchString(r.Value) {
				installs = true
			}
			if rePackageRun.MatchString(r.Value) {
				pkgRun = true
			}
		}
	}
	if len(cmds) == 0 && (!l.pkgDep || !pkgRun) {
		return
	}
	a := l.acc(BrowsersLayer)
	a.job(ref)
	if l.pkgDep {
		a.detected("@playwright/test in package.json")
	}
	for _, c := range cmds {
		a.detected(c + " in " + ref.Workflow)
	}
	a.browserJobs++
	if installs {
		a.installers++
	}
}

// needs is one Need per layer, by layer id.
func (l *layerScan) needs() []Need {
	ids := make([]string, 0, len(l.byID))
	for id := range l.byID {
		ids = append(ids, id)
	}
	sort.Strings(ids)
	out := make([]Need, 0, len(ids))
	for _, id := range ids {
		a := l.byID[id]
		n := Need{OS: "linux", Labels: []string{}, Layer: id, DetectedBy: a.found, Jobs: a.jobs,
			InstallsItself: a.browserJobs > 0 && a.installers == a.browserJobs && len(a.jobs) == a.browserJobs}
		n.Key = key(n)
		out = append(out, n)
	}
	return out
}

// JobNeedsLayer says whether a job of a run is one of the need's jobs: the
// same job id (a matrix job's name starts with it) or the same job name, and
// the same workflow file when the run's workflow is a path.
func JobNeedsLayer(n Need, workflow, jobName string) bool {
	for _, j := range n.Jobs {
		if !sameJob(j.Job, jobName) {
			continue
		}
		if workflow == "" || !strings.Contains(workflow, "/") || strings.HasSuffix(workflow, j.Workflow) || strings.HasSuffix(j.Workflow, workflow) {
			return true
		}
	}
	return false
}

func sameJob(id, name string) bool {
	return strings.EqualFold(id, name) || strings.HasPrefix(strings.ToLower(name), strings.ToLower(id)+" (")
}

// matchLayer matches a layer need: the layer on is Ready; otherwise the one
// press adds it (route files) or starts the image rebuild (route image).
func matchLayer(r Result, pool Pool) Result {
	n := r.Need
	st, ok := pool.Layers[n.Layer]
	if !ok {
		st = LayerNeed{}
	}
	if st.ID == "" {
		st.ID = n.Layer
	}
	if st.Title == "" {
		st.Title = n.Layer
	}
	if st.Route == "" {
		st.Route = RouteImage
	}
	if st.State == "" {
		st.State = LayerOff
	}
	st.DetectedBy = append([]string{}, n.DetectedBy...)
	st.InstallsItself = n.InstallsItself
	r.Layer = &st
	if st.State == LayerOn {
		r.Status = Ready
		return r
	}
	r.Status, r.Action = NeedsFix, ActAddLayer
	if st.Route == RouteImage {
		r.Action = ActRebuildForLayer
	}
	if LayerBuilding(st) {
		// crsp is already adding it: a neutral state, nothing is asked of the
		// user (CRSP629).
		r.Status, r.Action = GettingReady, ActNone
	}
	r.Problem = layerProblem(st)
	return r
}

// LayerBuilding says whether crsp itself is adding the layer or checking it.
func LayerBuilding(st LayerNeed) bool {
	return st.State == LayerAdding || st.State == LayerChecking
}

// layerProblem is the Why of a layer need, in the words of content.md
// "Layers from job needs words (CRSP522)".
func layerProblem(st LayerNeed) string {
	name := LayerWord(st.ID)
	Name := strings.ToUpper(name[:1]) + name[1:]
	switch st.State {
	case LayerAdding:
		if st.RunnersTotal == 0 {
			return GettingReadyWords(name)
		}
		return "Adding " + name + " layer: " + strconv.Itoa(st.RunnersRestarted) + " of " + strconv.Itoa(st.RunnersTotal) + " runners restarted."
	case LayerChecking:
		return "Checking that a browser starts."
	case LayerCheckFailed:
		why := strings.TrimSuffix(strings.TrimSpace(st.Reason), ".")
		return Name + " layer is in place, but the launch check failed: " + why +
			". Press Try again, or rebuild the image from Setup, Size and backends."
	case LayerWaitsIdle:
		return "Switching when idle: the pool moves to the new image when no job runs."
	}
	if st.Route == RouteImage {
		return Name + " layer is off on this pool, and it needs an image rebuild."
	}
	if st.InstallsItself {
		return "The jobs download the browsers themselves, but the pool lacks the system libraries the browsers need to start."
	}
	return Name + " layer is off on this pool. Found: " + strings.Join(st.DetectedBy, ", ") + "."
}

// GettingReadyWords is the Why of a layer crsp is adding itself (content.md,
// "Layers from job needs words (CRSP522)"; CRSP629).
func GettingReadyWords(name string) string {
	return "crsp is adding the " + name + " layer; jobs that need it wait until it is ready."
}

// LayerWord is the short name of a layer in sentences (content.md: {layer} is
// the layer id, such as browsers); never empty.
func LayerWord(id string) string {
	if strings.TrimSpace(id) == "" {
		return "the"
	}
	return id
}
