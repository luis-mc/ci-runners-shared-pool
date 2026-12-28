package needs

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/runson"
)

// Statuses of a need and of a repository (R5.119).
const (
	Ready       = "ready"
	NeedsRunner = "needs_runner"
	NeedsFix    = "needs_fix"
	// GettingReady: crsp itself is adding what a need lacks (a layer being
	// built); nothing is asked of the user (CRSP629).
	GettingReady = "getting_ready"
	NotServed    = "not_served"
	NotScanned   = "not_scanned"
)

// Actions: the one next step of a need.
const (
	ActNone           = "none"
	ActAddRunner      = "add_runner"
	ActAddMachine     = "add_machine"
	ActFixVariables   = "fix_variables"
	ActFixRunner      = "fix_runner"
	ActChangeWorkflow = "change_workflow"
	ActHostedFallback = "hosted_fallback"
	// ActSetVariable: the jobs read a repository variable whose labels no
	// runner has, while a healthy runner of the right system exists. One
	// press sets the variable to that runner's labels (CRSP505).
	ActSetVariable = "set_variable"
	// ActAddLayer: the jobs need a pool layer the pool lacks, and the layer is
	// files in the dependency volume, so one press adds it to the running
	// pool with no image rebuild (CRSP522, route files).
	ActAddLayer = "add_layer"
	// ActRebuildForLayer: the jobs need a pool layer that needs root-level
	// system changes, so one press turns it on and starts the image rebuild
	// with drain (CRSP522, route image, runners R5.35).
	ActRebuildForLayer = "rebuild_for_layer"
)

// Layer routes (CRSP522): how a layer reaches a pool.
const (
	RouteFiles = "files"
	RouteImage = "image"
)

// Layer states of a pool (CRSP522).
const (
	LayerOff         = "off"
	LayerAdding      = "adding"
	LayerChecking    = "checking"
	LayerOn          = "on"
	LayerCheckFailed = "check_failed"
	LayerWaitsIdle   = "waits_idle"
)

// LayerNeed is a pool layer a need's jobs ask for (CRSP522).
type LayerNeed struct {
	ID, Title string
	Route     string
	State     string
	Reason    string
	// DetectedBy says what the scan found, in plain words.
	DetectedBy []string
	// InstallsItself: the jobs download the browsers themselves; they still
	// need the layer's system libraries.
	InstallsItself    bool
	PlaywrightVersion string
	RunnersRestarted  int
	RunnersTotal      int
	// Build is the image build that brings the layer (route image), while
	// one runs (CRSP629).
	Build *LayerBuild
}

// LayerBuild is the progress of an image build that brings a layer: the
// step it is at, how many steps there are and how long such a build
// typically takes (CRSP629).
type LayerBuild struct {
	Step, StepsTotal int
	StepName         string
	TypicalSeconds   float64
	StartedAt        time.Time
}

// Fix is the value one press writes for a set_variable need.
type Fix struct {
	Variable string
	// Value is the JSON label list the pool's runners really carry.
	Value string
	// Runners are the healthy runners that carry Value's labels.
	Runners []string
}

// Machine is one pool machine as the matcher sees it.
type Machine struct {
	ID, Name string
	OS       string // linux, windows, macos
	Arch     string // x64, arm64
	// ContainerOS is the OS of the containers the machine can run with an
	// allowed, usable container backend; "" when it has none.
	ContainerOS string
	// Ephemeral says the machine has an allowed, usable ephemeral backend.
	Ephemeral bool
	Online    bool // online and accepting jobs
	FreeSlots int
	// Caps are the capability labels the machine has (today "kvm": /dev/kvm
	// is present and usable). A job that asks for one runs only on a machine
	// that has it.
	Caps []string
}

// has says the machine has the capability.
func (m Machine) has(cap string) bool {
	for _, c := range m.Caps {
		if strings.EqualFold(c, cap) {
			return true
		}
	}
	return false
}

// machineCaps are the labels a machine itself provides, so the words and the
// machine pick can name a machine that has them.
var machineCaps = map[string]bool{"kvm": true}

// needCaps are the machine capabilities the labels ask for.
func needCaps(labels []string) []string {
	var out []string
	for _, l := range labels {
		if l = strings.ToLower(l); machineCaps[l] {
			out = append(out, l)
		}
	}
	return out
}

// Runner is one runner as the matcher sees it.
type Runner struct {
	Name, MachineID string
	OS, Arch        string
	Kind            string // persistent or ephemeral
	State           string // runners.State
	Labels          []string
	// ForRepo says the runner's scope lets the repository use it.
	ForRepo bool
	// Container says the runner can start containers (its machine has a
	// usable container backend for the runner's OS).
	Container bool
	Unclean   bool
}

// Pool is the machines and runners at the time of the match.
type Pool struct {
	Machines []Machine
	Runners  []Runner
	// Layers is the state of each optional layer on the Linux pools that
	// serve the repository, by layer id (CRSP522). A layer that is missing
	// is off, with route image.
	Layers map[string]LayerNeed
}

// Repo is what the matcher needs to know of the repository.
type Repo struct {
	PoolOn         bool
	EphemeralOnly  bool
	HostedFallback bool
	// Vars are the repository's variables; Expected are the CRSP_RUNS_ON_*
	// values the product writes for it.
	Vars     map[string]string
	Expected map[string]string
	// Database says the repository's profile lists the postgres service, which
	// gives each job a database on a pool runner (CRSP651).
	Database bool
}

// AddRunner prefills the Add runners wizard.
type AddRunner struct {
	OS          string
	MachineID   string
	MachineName string
	Count       int
	Labels      []string
	Kind        string
}

// Result is one need with its match.
type Result struct {
	Need
	Status    string
	Problem   string
	Action    string
	ServedBy  []string
	AddRunner *AddRunner
	Fix       *Fix
	Layer     *LayerNeed
}

// takes says whether a runner state can take a job now or soon.
func takes(state string) bool {
	switch state {
	case "idle", "busy", "creating", "updating":
		return true
	}
	return false
}

// generic labels every crsp runner of an OS carries; they are not prefilled.
func generic(l string) bool {
	switch strings.ToLower(l) {
	case "self-hosted", "linux", "windows", "macos", "x64", "arm64":
		return true
	}
	return false
}

// Match matches every need against the pool.
func Match(rec Record, pool Pool, repo Repo) []Result {
	out := make([]Result, 0, len(rec.Needs))
	for _, n := range rec.Needs {
		out = append(out, matchOne(n, pool, repo))
	}
	return out
}

// Status is the status of the whole repository: needs_runner over needs_fix
// over ready; a repository whose jobs all ask GitHub-hosted runners is
// not_served.
func Status(scanned bool, rs []Result) string {
	if !scanned {
		return NotScanned
	}
	has := map[string]bool{}
	for _, r := range rs {
		has[r.Status] = true
	}
	switch {
	case has[NeedsRunner]:
		return NeedsRunner
	case has[NeedsFix]:
		return NeedsFix
	case has[GettingReady]:
		return GettingReady
	case has[Ready]:
		return Ready
	case has[NotServed]:
		return NotServed
	}
	return Ready // no job asks for a runner at all
}

func osTitle(os string) string {
	switch os {
	case "linux":
		return "Linux"
	case "windows":
		return "Windows"
	case "macos":
		return "macOS"
	}
	return "this system"
}

func matchOne(n Need, pool Pool, repo Repo) Result {
	r := Result{Need: n, ServedBy: []string{}, Action: ActNone}
	if n.Layer != "" {
		return matchLayer(r, pool)
	}
	if n.Database != "" {
		return matchDatabase(r, repo)
	}
	// A CRSP_RUNS_ON_* variable that is missing or differs from what the
	// product writes: the fix is the repair plan.
	if want, managed := repo.Expected[n.Variable]; managed && repo.PoolOn {
		got, set := repo.Vars[n.Variable]
		if !set || !sameJSONLabels(got, want) {
			r.Status, r.Action = NeedsFix, ActFixVariables
			if !set {
				r.Problem = n.Variable + " is not set, so these jobs do not reach the pool."
			} else {
				r.Problem = n.Variable + " is " + got + " but the pool expects " + want + "."
			}
			return r
		}
	}
	if n.Unresolved != "" && len(n.Labels) == 0 {
		r.Status, r.Action = NeedsFix, ActChangeWorkflow
		if n.Variable != "" {
			r.Problem = "These jobs read " + n.Variable + ", which is not set on the repository."
			if strings.HasPrefix(n.Variable, "CRSP_") && repo.PoolOn {
				r.Action = ActFixVariables
			}
		} else {
			r.Problem = "crsp could not tell which runner these jobs ask for (runs-on " + n.Unresolved + ")."
		}
		return r
	}
	if n.Hosted {
		// Switching the runs-on lines is the way onto the pool; Hosted fallback
		// stays a second option on the page (CRSP630).
		r.Status, r.Action = NotServed, ActChangeWorkflow
		r.Problem = "These jobs name GitHub's own runners (" + strings.Join(n.Labels, ", ") + "), so they still run on GitHub. " +
			"To run them on your pool, switch them to crsp runners: crsp opens one pull request that changes these runs-on lines."
		return r
	}
	var candidates []Runner // right system for the need
	for _, ru := range pool.Runners {
		if !ru.ForRepo || ru.State == "removing" {
			continue
		}
		if n.OS != "" && ru.OS != n.OS {
			continue
		}
		if n.Arch != "" && ru.Arch != "" && ru.Arch != n.Arch {
			continue
		}
		candidates = append(candidates, ru)
	}
	var carry []Runner // candidates that carry every label
	for _, ru := range candidates {
		if runson.Carries(append(append([]string{"self-hosted"}, ru.Labels...), implied(ru)...), n.Labels) {
			carry = append(carry, ru)
		}
	}
	var blocked []string
	for _, ru := range carry {
		switch {
		case !takes(ru.State):
			blocked = append(blocked, ru.Name+" is "+strings.ReplaceAll(ru.State, "_", " "))
		case ru.Unclean:
			blocked = append(blocked, ru.Name+" is not clean")
		case repo.EphemeralOnly && ru.Kind != "ephemeral":
			blocked = append(blocked, ru.Name+" keeps state between jobs, and this repository takes fresh runners only")
		case n.Container && !ru.Container:
			blocked = append(blocked, ru.Name+" cannot start containers")
		default:
			r.ServedBy = append(r.ServedBy, ru.Name)
		}
	}
	sort.Strings(r.ServedBy)
	if len(r.ServedBy) > 0 {
		r.Status = Ready
		return r
	}
	if len(blocked) > 0 {
		r.Status, r.Action = NeedsFix, ActFixRunner
		r.Problem = "A runner has the labels but cannot take these jobs: " + strings.Join(blocked, "; ") + "."
		return r
	}
	if n.Variable != "" && n.VariableSet {
		if fix, ok := variableFix(n, candidates, repo); ok {
			r.Status, r.Action, r.Fix = NeedsFix, ActSetVariable, &fix
			missing := missingLabels(candidates, n.Labels)
			r.Problem = fmt.Sprintf("%s asks for %s, which no runner has. Set it to %s, the labels of %s.",
				n.Variable, strings.Join(missing, ", "), fix.Value, strings.Join(fix.Runners, ", "))
			return r
		}
	}
	if len(candidates) > 0 {
		missing := missingLabels(candidates, n.Labels)
		// A variable from an old pool (not a CRSP_* one) names a label no crsp
		// runner has: the way out is the switch to crsp runners (CRSP638).
		if n.Variable != "" && n.VariableSet && !strings.HasPrefix(n.Variable, "CRSP_") {
			r.Status, r.Action = NeedsFix, ActChangeWorkflow
			r.Problem = n.Variable + " asks for " + strings.Join(missing, ", ") + ", a label no crsp runner has. Switch to crsp runners."
			return r
		}
		// A literal capability label (runs-on: [self-hosted, kvm]) is not a
		// line the switch changes: the fix is a runner that carries it.
		if n.Variable == "" && n.Unresolved == "" {
			if fix, ok := literalLabelFix(n, candidates, missing, pool, repo); ok {
				fix.Problem = systemWords(candidates, n.OS) + " runners exist, but none carries " + strings.Join(missing, ", ") + ", which these jobs ask for." + fix.Suffix
				return fix.Result(r)
			}
		}
		r.Status, r.Action = NeedsFix, ActChangeWorkflow
		r.Problem = fmt.Sprintf("%s runners exist, but none carries %s, which these jobs ask for.", systemWords(candidates, n.OS), strings.Join(missing, ", "))
		return r
	}
	// Nobody serves it: which runner to add, and where it fits.
	r.Status = NeedsRunner
	os := n.OS
	if os == "" {
		os = "linux"
	}
	add := &AddRunner{OS: os, Count: 1, Labels: []string{}, Kind: "persistent"}
	if repo.EphemeralOnly {
		add.Kind = "ephemeral"
	}
	// Labels read from a repository variable may be stale (an old pool's): the
	// runner is added with crsp's own labels and the variable is set after.
	fromVar := n.Variable != "" && n.VariableSet && !strings.HasPrefix(n.Variable, "CRSP_")
	for _, l := range n.Labels {
		if !generic(l) && !fromVar {
			add.Labels = append(add.Labels, l)
		}
	}
	r.AddRunner = add
	if m, ok := bestMachine(pool.Machines, os, n.Arch, n.Container, add.Kind == "ephemeral", needCaps(n.Labels)); ok {
		add.MachineID, add.MachineName = m.ID, m.Name
		r.Action = ActAddRunner
		r.Problem = "No " + osTitle(os) + " runner can take these jobs. Add one on " + m.Name + "."
		if caps := needCaps(n.Labels); len(caps) > 0 {
			r.Problem = "No " + osTitle(os) + " runner can take these jobs. " + m.Name + " has " + strings.Join(caps, ", ") + ": add a runner there."
		}
		return r
	}
	r.Action = ActAddMachine
	what := osTitle(os)
	if n.Arch != "" {
		what += " " + n.Arch
	}
	r.Problem = "No machine in the pool runs " + what + " jobs"
	if n.Container {
		r.Problem += " with containers"
	}
	r.Problem += ". Add a " + osTitle(os) + " machine first, then a runner on it."
	return r
}

// literalFix is the Add runner answer for a literal capability label.
type literalFix struct {
	Problem string
	// Suffix names the machine that has the capability the label asks for.
	Suffix string
	Add    *AddRunner
}

// Result fills the need's result with the fix.
func (f literalFix) Result(r Result) Result {
	r.Status, r.Action, r.AddRunner, r.Problem = NeedsRunner, ActAddRunner, f.Add, f.Problem
	return r
}

// literalLabelFix: add one runner that carries the missing labels, on the
// best machine of the need's system (linux by default).
func literalLabelFix(n Need, candidates []Runner, missing []string, pool Pool, repo Repo) (literalFix, bool) {
	var labels []string
	for _, l := range missing {
		if !generic(l) {
			labels = append(labels, l)
		}
	}
	if len(labels) == 0 {
		return literalFix{}, false
	}
	os := n.OS
	if os == "" {
		os = "linux"
	}
	add := &AddRunner{OS: os, Count: 1, Labels: labels, Kind: "persistent"}
	if repo.EphemeralOnly {
		add.Kind = "ephemeral"
	}
	m, ok := bestMachine(pool.Machines, os, n.Arch, n.Container, add.Kind == "ephemeral", needCaps(n.Labels))
	if !ok {
		return literalFix{}, false
	}
	add.MachineID, add.MachineName = m.ID, m.Name
	f := literalFix{Add: add}
	if caps := needCaps(n.Labels); len(caps) > 0 {
		f.Suffix = " " + m.Name + " has " + strings.Join(caps, ", ") + ": add a runner there."
	}
	return f, true
}

// systemWords names the systems of the runners that exist ("Linux and Windows
// runners"); "" runners say just "Runners" when no system is known.
func systemWords(rs []Runner, os string) string {
	if os != "" {
		return osTitle(os)
	}
	seen := map[string]bool{}
	var names []string
	for _, ru := range rs {
		if t := osTitle(ru.OS); t != "this system" && !seen[t] {
			seen[t] = true
			names = append(names, t)
		}
	}
	sort.Strings(names)
	switch len(names) {
	case 0:
		return "Some"
	case 1:
		return names[0]
	}
	return strings.Join(names[:len(names)-1], ", ") + " and " + names[len(names)-1]
}

// implied labels GitHub gives every self-hosted runner: its OS and arch.
func implied(ru Runner) []string {
	var out []string
	if ru.OS != "" {
		out = append(out, ru.OS)
	}
	if ru.Arch != "" {
		out = append(out, ru.Arch)
	}
	return out
}

func missingLabels(rs []Runner, want []string) []string {
	have := map[string]bool{"self-hosted": true}
	for _, ru := range rs {
		for _, l := range append(ru.Labels, implied(ru)...) {
			have[strings.ToLower(l)] = true
		}
	}
	var out []string
	for _, l := range want {
		if !have[strings.ToLower(l)] {
			out = append(out, l)
		}
	}
	if len(out) == 0 {
		return want
	}
	return out
}

// bestMachine picks the machine a runner is added on, the same one every
// time. It must have the OS (or run its containers when the need is Linux
// with containers) and every capability the jobs ask for, so a machine that
// cannot take the jobs is never named. Order: online first, then the machine
// of the OS itself before one that only runs its containers (a Windows PC
// with Linux containers), then the most free slots, then the name.
func bestMachine(ms []Machine, os, arch string, container, ephemeral bool, caps []string) (Machine, bool) {
	var fit []Machine
	for _, m := range ms {
		ok := m.OS == os || m.ContainerOS == os
		if !ok || (arch != "" && m.Arch != "" && m.Arch != arch) {
			continue
		}
		if container && m.ContainerOS != os {
			continue
		}
		if ephemeral && !m.Ephemeral {
			continue
		}
		for _, c := range caps {
			ok = ok && m.has(c)
		}
		if !ok {
			continue
		}
		fit = append(fit, m)
	}
	if len(fit) == 0 {
		return Machine{}, false
	}
	sort.SliceStable(fit, func(i, j int) bool {
		if fit[i].Online != fit[j].Online {
			return fit[i].Online
		}
		if (fit[i].OS == os) != (fit[j].OS == os) {
			return fit[i].OS == os
		}
		if fit[i].FreeSlots != fit[j].FreeSlots {
			return fit[i].FreeSlots > fit[j].FreeSlots
		}
		return fit[i].Name < fit[j].Name
	})
	return fit[0], true
}

func sameJSONLabels(a, b string) bool {
	la, oka := runson.ParseLabelList(a)
	lb, okb := runson.ParseLabelList(b)
	if !oka || !okb {
		return strings.TrimSpace(a) == strings.TrimSpace(b)
	}
	if len(la) != len(lb) {
		return false
	}
	return runson.Carries(la, lb) && runson.Carries(lb, la)
}

// variableFix picks the labels to write into a variable whose labels no runner
// carries: the custom label most healthy runners of the need's system share
// (ties by name), after self-hosted, the system and the architecture the need
// asks for. No healthy runner, no fix.
func variableFix(n Need, candidates []Runner, repo Repo) (Fix, bool) {
	count := map[string]int{}
	carriers := map[string][]string{}
	healthy := 0
	var names []string
	for _, ru := range candidates {
		if !takes(ru.State) || ru.Unclean || (repo.EphemeralOnly && ru.Kind != "ephemeral") || (n.Container && !ru.Container) {
			continue
		}
		healthy++
		names = append(names, ru.Name)
		for _, l := range ru.Labels {
			if !generic(l) {
				lo := strings.ToLower(l)
				count[lo]++
				carriers[lo] = append(carriers[lo], ru.Name)
			}
		}
	}
	if healthy == 0 || n.OS == "" {
		return Fix{}, false
	}
	best := ""
	for l, c := range count {
		if best == "" || c > count[best] || (c == count[best] && l < best) {
			best = l
		}
	}
	labels := []string{"self-hosted", n.OS}
	if n.Arch != "" {
		labels = append(labels, n.Arch)
	}
	by := names
	if best != "" {
		labels = append(labels, best)
		by = carriers[best]
	}
	sort.Strings(by)
	q := make([]string, len(labels))
	for i, l := range labels {
		q[i] = `"` + l + `"`
	}
	return Fix{Variable: n.Variable, Value: "[" + strings.Join(q, ",") + "]", Runners: by}, true
}

// ID is the stable id of a need within its repository, as the API sends it.
func ID(key string) string {
	sum := sha256.Sum256([]byte(key))
	return hex.EncodeToString(sum[:6])
}

// TurnOnWords words the needs of a repository whose pool is off (CRSP630).
// live is the match as things stand, after the same needs matched as if the
// pool were on. A need that waits for a runner the live match does not count
// only because the pool is off keeps its status (it is true now) but says what
// to do: turn the pool on, and which runners then take the jobs.
func TurnOnWords(live, after []Result) []Result {
	for i := range live {
		if i >= len(after) || live[i].Status != NeedsRunner || after[i].Status != Ready || len(after[i].ServedBy) == 0 {
			continue
		}
		live[i].Action, live[i].AddRunner = ActNone, nil
		live[i].Problem = "Turn the pool on for this repository; then " + strings.Join(after[i].ServedBy, ", ") + " take these jobs."
	}
	return live
}
