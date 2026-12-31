package runners

// LOOK468 (owner D821, D822): the runner proposal. crsp does not make runners by itself: for each machine it SUGGESTS
// the runners it could make (system, kind, how it runs, how many, the size of a job and why), the person changes the
// counts and sizes and approves, and nothing is made before that. A line that cannot exist on the machine is returned
// too, with its reason, so the person sees why it is not offered. This file is the pure part: lines, the suggestion
// math and the difference after the share moved. The handler reads the machine and the runners and acts on Changes.

import (
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"
)

// Proposal line ids: `<system>-<how>`.
const (
	LineLinuxContainer = "linux-container"
	LineLinuxHost      = "linux-host"
	LineWindowsHost    = "windows-host"
	LineWindowsVM      = "windows-vm"
	LineMacTart        = "macos-tart"
	LineMacHost        = "macos-host"
)

// ProposalBaseShare is the share (percent of the machine's CPUs) the base counts are written for; a line that scales
// with the share is multiplied by share / ProposalBaseShare. It is the default share of a machine.
const ProposalBaseShare = 60

// Messages a person reads.
const (
	WinArmReason       = "crsp does not run Windows on ARM computers."
	macOnlyAppleReason = "macOS runs only on Apple computers."
)

// ProposalSizes are the three sizes a person can pick: the CPUs and GB of one job.
var ProposalSizes = map[string]struct{ CPUs, GB int }{
	"small":  {2, 4},
	"medium": {4, 8},
	"large":  {8, 16},
}

var proposalSizeOrder = []string{"small", "medium", "large"}

// ProposalBackend is what the machine reported about one backend.
type ProposalBackend struct {
	Usable, Present, Allowed bool
	Reason                   string
}

// ProposalMachine is the machine as the proposal reads it.
type ProposalMachine struct {
	ID, Name, OS, Arch string
	Cores              int
	MemoryGB           float64
	SharePct           int // budget_cpu_pct
	MemoryPct          int // budget_memory_pct
	Slots              int // job slots
	KVM                bool
	// ContainerLinux is true when the machine's container engine answers and runs Linux containers.
	ContainerLinux bool
	Backends       map[string]ProposalBackend
	// Learned is what crsp learned about the jobs; nil reads DefaultLearned.
	Learned *Learned
}

func (m ProposalMachine) learned() Learned {
	if m.Learned != nil {
		return *m.Learned
	}
	return DefaultLearned()
}

// LineCount is a count and a size. LOOK508 (RES26): the Count of a per-job line (a container, a VM) is how many may run at once
// (0 is Off); it takes the size each job needed before and has no size of its own; Cap is its "Never bigger than" ("" is no limit).
type LineCount struct {
	Count int    `json:"count"`
	Size  string `json:"size"`
	Cap   string `json:"cap,omitempty"`
	// Enabled and MaxAtOnce are the Linux container line's rule (LOOK511): On or Off, and the most jobs at once the person chose
	// (nil is Automatic). Only that line uses them; on a request Enabled wins over Count.
	Enabled   *bool `json:"enabled,omitempty"`
	MaxAtOnce *int  `json:"max_at_once,omitempty"`
}

// LinuxRule is the rule of the Linux container line (LOOK511): On or Off and the most jobs at once the person chose; nil MaxAtOnce is
// Automatic (as many as the share holds). It replaces the old number of containers kept in ProposalState.Containers.
type LinuxRule struct {
	Enabled   bool `json:"enabled"`
	MaxAtOnce *int `json:"max_at_once"`
}

// MigrateLinuxCount reads the old Linux container number: 0 was Off; a number equal to what the share holds now is On with Automatic;
// any other number is On with that most jobs at once.
func MigrateLinuxCount(old, atOnce int) LinuxRule {
	switch {
	case old <= 0:
		return LinuxRule{}
	case old == atOnce:
		return LinuxRule{Enabled: true}
	}
	n := old
	return LinuxRule{Enabled: true, MaxAtOnce: &n}
}

// LinuxRuleOf is the Linux container rule kept for the machine; a machine that only has the old number is migrated (the new value is
// written at the next make).
func (st ProposalState) LinuxRuleOf(atOnce int) LinuxRule {
	if st.Linux != nil {
		return *st.Linux
	}
	return MigrateLinuxCount(st.Containers, atOnce)
}

// LinuxSlots is how many containers may run at once under a rule: 0 when it is Off or the share holds none, else the chosen most
// jobs at once (never above what the share holds), or what the share holds when Automatic.
func (r LinuxRule) LinuxSlots(atOnce int) int {
	if !r.Enabled || atOnce < 1 {
		return 0
	}
	if r.MaxAtOnce != nil {
		return min(*r.MaxAtOnce, atOnce)
	}
	return atOnce
}

// LearnedClass is a class of jobs crsp learned (Job sizes) and what one job of it needs.
type LearnedClass struct {
	ID       string
	CPUs, GB float64
}

// LearnedJob is the typical job of a system.
type LearnedJob struct{ CPUs, GB float64 }

// Learned is what crsp learned about the jobs (LOOK470, D823): the classes of Linux jobs and the typical job of each
// system. A system without a learned size is absent from Typical: crsp never guesses it.
type Learned struct {
	Classes []LearnedClass
	Typical map[string]LearnedJob
}

// DefaultLearned is the learned sizes until a measured source replaces them: light, normal and heavy Linux jobs, and a
// typical Linux and Windows job. macOS has none yet.
func DefaultLearned() Learned {
	return Learned{
		Classes: []LearnedClass{{"light", 1, 2}, {"normal", 2, 4}, {"heavy", 4, 8}},
		Typical: map[string]LearnedJob{"linux": {2, 4}, "windows": {4, 8}},
	}
}

// ProposalFix is what fixes a reason: a label and an address of the console.
type ProposalFix struct{ Label, To string }

// ProposalLine is one line of the proposal.
type ProposalLine struct {
	ID, System, Kind, How string
	Available             bool
	Why                   string
	Fix                   *ProposalFix
	// Waiting is why a per-job line that is on makes no runner now (CRSP831).
	Waiting string
	Max     int
	UpTo    bool
	// AtOnce is how many typical jobs the share holds at once (LOOK511); only the Linux container line has it, 0 means too small.
	AtOnce          int
	Suggested, Made LineCount
	// MadeSlots is how many runner records (or containers at once) stand behind a per-job line; LOOK508: it equals Made.Count.
	MadeSlots int
}

// ProposalDifference is what changed since the person approved: asked again, never changed by itself.
type ProposalDifference struct {
	Text []string
	IDs  []string
}

// Proposal is the runners crsp suggests for one machine and what is made now.
type Proposal struct {
	MachineID, MachineName string
	Approved               bool
	SharePct               int
	CPUs, MemoryGB         int
	Lines                  []ProposalLine
	Learned                Learned
	Difference             *ProposalDifference
}

// ProposalMade is what exists on the machine now: a runner's line is read from its system and kind.
type ProposalMade struct {
	ID, OS, Kind, Size string
	// Created orders the runners of a line: a lower count removes the newest first.
	Created time.Time
}

// ProposalState is what the person decided on one machine: kept in TurnOnState.
type ProposalState struct {
	// Approved is the share the person approved at; Kept the share they answered "Keep as is" at. Nil: never.
	Approved *int `json:"approved_share,omitempty"`
	Kept     *int `json:"kept_share,omitempty"`
	// Containers is how many Linux containers may run at once (they are not runner records).
	// Deprecated (LOOK511): the old number, still read for a machine saved before Linux holds `Linux`; written as 0 from the next make.
	Containers int `json:"containers,omitempty"`
	// Linux is the Linux container rule (LOOK511); nil on a machine saved before it, which reads Containers.
	Linux *LinuxRule `json:"linux,omitempty"`
	// Sizes is the size chosen for each line, by line id; a line with runners reads its size from them.
	Sizes map[string]string `json:"sizes,omitempty"`
	// Caps is "Never bigger than" of each per-job line, by line id (LOOK470, D823); a missing line has no limit.
	Caps map[string]string `json:"caps,omitempty"`
}

type lineTemplate struct {
	id, system, kind, how string
	max                   int
	upTo                  bool
}

var lineTemplates = map[string]lineTemplate{
	LineLinuxContainer: {LineLinuxContainer, "linux", "ephemeral", "Container per job", 24, true},
	LineLinuxHost:      {LineLinuxHost, "linux", "persistent", "On the machine", 4, false},
	LineWindowsHost:    {LineWindowsHost, "windows", "persistent", "On the machine", 8, false},
	LineWindowsVM:      {LineWindowsVM, "windows", "ephemeral", "Windows VM per job (KVM)", 8, true},
	LineMacTart:        {LineMacTart, "macos", "ephemeral", "Tart VM per job", 2, true},
	LineMacHost:        {LineMacHost, "macos", "persistent", "On the Mac", 1, false},
}

func clampInt(n, lo, hi int) int {
	if n < lo {
		return lo
	}
	if n > hi {
		return hi
	}
	return n
}

func roundDiv(a, b int) int { return (a*2 + b) / (b * 2) }

// budgetAt is the CPUs and GB of the machine's share.
func budgetAt(m ProposalMachine, pct int) (cpus, gb int) {
	cpus = roundDiv(m.Cores*pct, 100)
	gb = int(m.MemoryGB*float64(m.MemoryPct)/100 + 0.5)
	return cpus, gb
}

// found is what crsp found, in one line: the cores and memory and the share they are measured against.
func found(m ProposalMachine, pct int) string {
	_ = pct // LOOK470 (D823): the share is not repeated here; the sliders are the one place
	return fmt.Sprintf("%d cores and %d GB.", m.Cores, int(m.MemoryGB+0.5))
}

type spec struct {
	t         lineTemplate
	available bool
	why       func(pct int) string
	fix       *ProposalFix
	// base is the count at ProposalBaseShare; scales says the share multiplies it.
	base   int
	scales bool
}

func (m ProposalMachine) backend(name string) ProposalBackend { return m.Backends[name] }

func readyPath(m ProposalMachine) string { return "/pool/machines/" + m.ID + "/ready" }

// WindowsVMBackendBuilt says that a backend in this binary can start a Windows VM for one job. None is built (CRSP888), so
// the proposal offers no Windows VM runner and the needs match counts no machine as able to run one. Tests of the
// line itself set it.
var WindowsVMBackendBuilt = false

// specsOf is the lines the machine can have, then the ones it cannot but a person might expect.
func specsOf(m ProposalMachine) []spec {
	var out []spec
	no := func(id, why string, fix *ProposalFix) spec {
		return spec{t: lineTemplates[id], why: func(int) string { return why }, fix: fix}
	}
	docker := m.backend("docker")
	dockerHere := docker.Usable || m.ContainerLinux
	dockerReason := docker.Reason
	if dockerReason == "" {
		dockerReason = "Docker is not installed."
	}
	arm := m.Arch == "arm64"
	withHow := func(id, how string) lineTemplate {
		t := lineTemplates[id]
		t.how = how
		return t
	}
	switch m.OS {
	case "windows":
		out = append(out, spec{t: lineTemplates[LineWindowsHost], available: true, base: clampInt(roundDiv(m.Cores, 4), 1, 4), scales: true,
			why: func(pct int) string { return "About one runner for every 4 cores. " + found(m, pct) }})
		wsl := m.backend("wsl2")
		switch {
		case wsl.Usable && dockerHere:
			out = append(out, spec{t: withHow(LineLinuxContainer, "Container per job (WSL 2)"), available: true, base: m.Slots, scales: true,
				why: func(pct int) string {
					return "WSL 2 and Docker answer. Each Linux job gets its own container. " + found(m, pct)
				}})
		case wsl.Usable:
			out = append(out, no(LineLinuxContainer, "Linux needs Docker in WSL 2. "+dockerReason, &ProposalFix{"Install Docker", readyPath(m)}))
		case wsl.Present:
			reason := wsl.Reason
			if reason == "" {
				reason = "WSL 2 does not answer."
			}
			out = append(out, no(LineLinuxContainer, "Linux needs WSL 2. "+reason, &ProposalFix{"Turn on WSL", readyPath(m)}))
		default:
			out = append(out, no(LineLinuxContainer, "Linux needs WSL 2, and it is not installed on this PC.", &ProposalFix{"Install WSL 2", readyPath(m)}))
		}
		out = append(out, no(LineMacTart, macOnlyAppleReason, nil))
	case "linux":
		if dockerHere {
			out = append(out, spec{t: withHow(LineLinuxContainer, "Container per job (Docker)"), available: true, base: m.Slots, scales: true,
				why: func(pct int) string { return "Docker answers. Each Linux job gets its own container. " + found(m, pct) }})
		} else {
			out = append(out, no(LineLinuxContainer, dockerReason, &ProposalFix{"Install Docker", readyPath(m)}))
		}
		hostBase := 0
		if !dockerHere {
			hostBase = clampInt(roundDiv(m.Cores, 2), 1, 3)
		}
		out = append(out, spec{t: lineTemplates[LineLinuxHost], available: true, base: hostBase, scales: !dockerHere,
			why: func(pct int) string {
				if dockerHere {
					return "Optional. A persistent Linux runner keeps caches between jobs; crsp suggests one only when a repository asks for it."
				}
				return "No container engine here, so Linux jobs run on persistent runners on the machine. " + found(m, pct)
			}})
		kvm := m.backend("kvm")
		switch {
		case m.KVM && !arm && !WindowsVMBackendBuilt:
			// CRSP888: no backend in this binary starts a Windows VM (D689 removed the Linux KVM one; Hyper-V is not built).
			out = append(out, no(LineWindowsVM, "crsp cannot run Windows virtual machines yet.", nil))
		case m.KVM && !arm:
			allowed := kvm.Allowed || kvm == ProposalBackend{} // no kvm backend reported: the machine's KVM flag decides
			base := 0
			if allowed {
				base = 2
			}
			out = append(out, spec{t: lineTemplates[LineWindowsVM], available: true, base: base, scales: true,
				why: func(pct int) string {
					if allowed {
						return "KVM is on, so each Windows job gets its own virtual machine. " + found(m, pct)
					}
					return "KVM is there, but Windows virtual machines are not turned on for this machine. Turn it on here by choosing a count."
				}})
		case arm:
			out = append(out, no(LineWindowsVM, WinArmReason, nil))
		default:
			out = append(out, no(LineWindowsVM, "Windows virtual machines need KVM, and this machine has none.", nil))
		}
		out = append(out, no(LineMacTart, macOnlyAppleReason, nil))
	case "macos":
		if m.backend("tart").Usable {
			out = append(out, spec{t: lineTemplates[LineMacTart], available: true, base: 2,
				why: func(int) string {
					return "Tart is installed. Each macOS job gets its own VM; an Apple limit allows 2 at a time."
				}})
		} else {
			out = append(out, no(LineMacTart, "Tart is not installed on this Mac.", &ProposalFix{"Install Tart", readyPath(m)}))
		}
		out = append(out, spec{t: lineTemplates[LineMacHost], available: true, base: 1,
			why: func(int) string {
				return "One persistent runner on the Mac itself, for jobs that need the real desktop or hardware."
			}})
		if dockerHere {
			out = append(out, spec{t: withHow(LineLinuxContainer, "Container per job (Docker, colima)"), available: true, base: max(2, m.Slots), scales: true,
				why: func(pct int) string {
					return "Docker (colima) answers, so Linux jobs get their own container. " + found(m, pct)
				}})
		} else {
			out = append(out, no(LineLinuxContainer, "Docker is not installed on this Mac, so there are no Linux containers.", &ProposalFix{"Install Docker", readyPath(m)}))
		}
		out = append(out, no(LineWindowsVM, WinArmReason, nil))
	}
	// What the machine can run first, in the order above; what it cannot after.
	var avail, gone []spec
	for _, s := range out {
		if s.available {
			avail = append(avail, s)
		} else {
			gone = append(gone, s)
		}
	}
	return append(avail, gone...)
}

// sizeForSystem is the smallest size that holds a typical job of the system (Medium when nothing is learned, Large when none holds it).
func sizeForSystem(l Learned, system string) string {
	t, ok := l.Typical[system]
	if !ok {
		return "medium"
	}
	for _, name := range proposalSizeOrder {
		if sz := ProposalSizes[name]; float64(sz.CPUs) >= t.CPUs && float64(sz.GB) >= t.GB {
			return name
		}
	}
	return "large"
}

// suggestMap is what crsp suggests at a share, always within it (D823): a per-job line is a count of jobs at once (LOOK508): as
// many jobs of the learned size as the share holds (a line the share does not scale keeps its own count); a persistent line is a count of runners of the learned size of its system, fewer when they would not
// all fit, and the lines in order share what is left. Only when not even one fits at the learned size does a smaller
// size come in.
func suggestMap(m ProposalMachine, specs []spec, pct int) map[string]LineCount {
	cpus, gb := budgetAt(m, pct)
	learned := m.learned()
	out := map[string]LineCount{}
	for _, s := range specs {
		switch {
		case !s.available:
			out[s.t.id] = LineCount{Size: "medium"}
			continue
		case s.t.kind == "ephemeral":
			c := LineCount{Size: "medium"}
			if s.base > 0 {
				n := s.base
				if s.scales {
					n = jobsThatFit(m, pct, s.t.system)
				}
				c.Count = clampInt(n, 1, s.t.max)
			}
			out[s.t.id] = c
			continue
		}
		want := 0
		if s.base > 0 {
			n := s.base
			if s.scales {
				n = roundDiv(s.base*pct, ProposalBaseShare)
			}
			want = clampInt(n, 1, s.t.max)
		}
		first := 0
		for i, name := range proposalSizeOrder {
			if name == sizeForSystem(learned, s.t.system) {
				first = i
			}
		}
		got := LineCount{Size: sizeForSystem(learned, s.t.system)}
		if want > 0 {
			for i := first; i >= 0; i-- {
				h := ProposalSizes[proposalSizeOrder[i]]
				if n := min(want, cpus/h.CPUs, gb/h.GB); n >= 1 {
					got = LineCount{Count: n, Size: proposalSizeOrder[i]}
					break
				}
			}
		}
		h := ProposalSizes[got.Size]
		cpus -= got.Count * h.CPUs
		gb -= got.Count * h.GB
		out[s.t.id] = got
	}
	return out
}

// LinuxAtOnce is how many typical Linux jobs the share holds at once: the least of the line's limit, the share's CPUs over the typical
// job's CPUs and its GB over the job's GB (2 CPUs and 4 GB when none is learned). 0 when the share holds none (LOOK511).
func LinuxAtOnce(m ProposalMachine, pct int) int {
	cpus, gb := budgetAt(m, pct)
	t, ok := m.learned().Typical["linux"]
	if !ok || t.CPUs <= 0 || t.GB <= 0 {
		t = LearnedJob{2, 4}
	}
	return clampInt(min(int(float64(cpus)/t.CPUs), int(float64(gb)/t.GB)), 0, lineTemplates[LineLinuxContainer].max)
}

// jobsThatFit is how many jobs of the typical learned size of a system the share holds (2 CPUs and 4 GB when none is learned).
func jobsThatFit(m ProposalMachine, pct int, system string) int {
	cpus, gb := budgetAt(m, pct)
	t, ok := m.learned().Typical[system]
	if !ok {
		t = LearnedJob{2, 4}
	}
	return min(int(float64(cpus)/t.CPUs), int(float64(gb)/t.GB))
}

// LineOfRunner is the proposal line a runner of the machine belongs to, or "" (a Linux container is not a runner
// record of a line: its count is kept in the state).
func LineOfRunner(os, kind string) string {
	switch {
	case kind == "persistent" && os == "windows":
		return LineWindowsHost
	case kind == "persistent" && os == "linux":
		return LineLinuxHost
	case kind == "persistent" && os == "macos":
		return LineMacHost
	case kind == "ephemeral" && os == "windows":
		return LineWindowsVM
	case kind == "ephemeral" && os == "macos":
		return LineMacTart
	}
	return ""
}

// ProposalSizeName is the proposal's name of a runner size class; xl is shown as large.
func ProposalSizeName(c SizeClass) string {
	switch c {
	case SizeSmall:
		return "small"
	case SizeLarge, SizeXL:
		return "large"
	}
	return "medium"
}

var systemWord = map[string]string{"linux": "Linux", "windows": "Windows", "macos": "macOS"}

// BuildProposal is the proposal for one machine: made are the runners that exist on it, st what the person decided.
func BuildProposal(m ProposalMachine, made []ProposalMade, st ProposalState, containersOn bool) Proposal {
	pct := m.SharePct
	cpus, gb := budgetAt(m, pct)
	specs := specsOf(m)
	byLine := map[string][]string{}
	for _, r := range made {
		if id := LineOfRunner(r.OS, r.Kind); id != "" {
			byLine[id] = append(byLine[id], r.Size)
		}
	}
	p := Proposal{MachineID: m.ID, MachineName: m.Name, SharePct: pct, CPUs: cpus, MemoryGB: gb, Learned: m.learned()}
	sugs := suggestMap(m, specs, pct)
	total := 0
	atOnce := LinuxAtOnce(m, pct)
	for _, s := range specs {
		sug := sugs[s.t.id]
		mc := LineCount{Size: sug.Size}
		slots := 0
		if s.available {
			if sz, ok := st.Sizes[s.t.id]; ok && validSize(sz) {
				mc.Size = sz
			}
			switch {
			case s.t.id == LineLinuxContainer:
				rule := st.LinuxRuleOf(atOnce)
				if containersOn {
					slots = rule.LinuxSlots(atOnce)
				}
				on := slots > 0
				mc.Enabled = &on
				if on {
					mc.MaxAtOnce = rule.MaxAtOnce
				}
			case s.t.kind == "ephemeral":
				slots = len(byLine[s.t.id])
			default:
				if sizes := byLine[s.t.id]; len(sizes) > 0 {
					mc.Count, mc.Size = len(sizes), sizes[0]
				}
			}
			if s.t.kind == "ephemeral" {
				// A per-job line has no size of its own (D823); its count is how many may run at once (LOOK508).
				mc.Size = "medium"
				mc.Count = slots
				if c, ok := st.Caps[s.t.id]; ok && validSize(c) {
					mc.Cap = c
				}
			}
		}
		total += mc.Count
		l := ProposalLine{ID: s.t.id, System: s.t.system, Kind: s.t.kind, How: s.t.how, Available: s.available,
			Why: s.why(pct), Fix: s.fix, Max: s.t.max, UpTo: s.t.upTo, Suggested: sug, Made: mc, MadeSlots: slots}
		if s.t.id == LineLinuxContainer && s.available {
			// LOOK511: the suggestion is On with Automatic when the share holds a typical job, else Off.
			l.AtOnce = atOnce
			if l.Suggested.Count > 0 {
				l.Suggested.Count = atOnce
			}
			on := l.Suggested.Count > 0
			l.Suggested.Enabled = &on
		}
		p.Lines = append(p.Lines, l)
	}
	// Runners that exist count as approved even when the person never used this page.
	p.Approved = st.Approved != nil || total > 0
	if !p.Approved {
		return p
	}
	ref := ProposalBaseShare
	switch {
	case st.Kept != nil:
		ref = *st.Kept
	case st.Approved != nil:
		ref = *st.Approved
	}
	if ref == pct {
		return p
	}
	var d ProposalDifference
	beforeMap := suggestMap(m, specs, ref)
	for i, s := range specs {
		if !s.available {
			continue
		}
		before, now, madeNow := beforeMap[s.t.id].Count, p.Lines[i].Suggested.Count, p.Lines[i].Made.Count
		if before == now || now == madeNow {
			continue
		}
		diff := now - madeNow
		abs := diff
		more := "more"
		if diff < 0 {
			abs, more = -diff, "fewer"
		}
		noun := "VM"
		switch {
		case s.t.kind == "persistent":
			noun = "runner"
		case strings.HasPrefix(strings.ToLower(s.t.how), "container"):
			noun = "container"
		}
		if abs != 1 {
			noun += "s"
		}
		d.IDs = append(d.IDs, s.t.id)
		d.Text = append(d.Text, fmt.Sprintf("crsp suggests %d %s %s %s because the share went from %d%% to %d%%.", abs, more, systemWord[s.t.system], noun, ref, pct))
	}
	if len(d.Text) > 0 {
		p.Difference = &d
	}
	return p
}

func validSize(s string) bool { _, ok := ProposalSizes[s]; return ok }

// ProposalError is a refused make: the console shows the message.
type ProposalError struct{ Msg string }

func (e *ProposalError) Error() string { return e.Msg }

// ProposalChange is what a make does on one line.
type ProposalChange struct {
	ID string
	// Add and Remove are runners to add and remove (a persistent line, or the VMs of a per-job line).
	Add, Remove int
	// Count is the wanted count; for a per-job line the wanted slots at once (0 is Off).
	Count int
	Size  string
	// Cap is "Never bigger than" of a per-job line ("" is no limit).
	Cap string
	// Linux is the rule a make saves for the Linux container line (LOOK511); nil for every other line.
	Linux *LinuxRule
}

// ProposalChanges checks the wanted counts against the proposal and says what to do. Nothing is done when it returns
// an error. Lines are in the proposal's order; a line left out of wanted is not changed. A persistent count below what
// is made removes the difference (D823); a per-job line is a count of jobs at once like any other (LOOK508): the count is
// clamped from 0 (Off) up to the line's limit.
func ProposalChanges(p Proposal, wanted map[string]LineCount) ([]ProposalChange, error) {
	known := map[string]ProposalLine{}
	for _, l := range p.Lines {
		known[l.ID] = l
	}
	ids := make([]string, 0, len(wanted))
	for id := range wanted {
		ids = append(ids, id)
	}
	sort.Strings(ids)
	for _, id := range ids {
		if _, ok := known[id]; !ok {
			return nil, &ProposalError{Msg: fmt.Sprintf("%q is not a runner line of this machine.", id)}
		}
	}
	var out []ProposalChange
	for _, l := range p.Lines {
		w, ok := wanted[l.ID]
		if !ok {
			continue
		}
		if !l.Available {
			if w.Count == 0 {
				continue
			}
			return nil, &ProposalError{Msg: l.Why}
		}
		if !validSize(w.Size) {
			return nil, &ProposalError{Msg: "The size is one of small, medium and large."}
		}
		if w.Cap != "" && !validSize(w.Cap) {
			return nil, &ProposalError{Msg: "The limit is one of small, medium and large, or none."}
		}
		c := ProposalChange{ID: l.ID, Size: w.Size}
		if l.ID == LineLinuxContainer {
			rule, err := linuxRuleWanted(p, l, w)
			if err != nil {
				return nil, err
			}
			c.Cap, c.Size = w.Cap, w.Cap
			c.Linux, c.Count = &rule, rule.LinuxSlots(l.AtOnce)
			out = append(out, c)
			continue
		}
		if l.Kind == "ephemeral" {
			// The runners of a per-job line take no size of their own: the limit is the largest they may be (empty: the default class).
			c.Cap, c.Size = w.Cap, w.Cap
			c.Count = clampInt(w.Count, 0, l.Max)
			if l.ID != LineLinuxContainer {
				c.Add, c.Remove = max(0, c.Count-l.MadeSlots), max(0, l.MadeSlots-c.Count)
			}
			out = append(out, c)
			continue
		}
		if w.Count < 0 || w.Count > l.Max {
			return nil, &ProposalError{Msg: fmt.Sprintf("The count of %s is from 0 to %d.", l.ID, l.Max)}
		}
		c.Count = w.Count
		c.Add, c.Remove = max(0, w.Count-l.Made.Count), max(0, l.Made.Count-w.Count)
		out = append(out, c)
	}
	return out, nil
}

// IsProposalError reports a refused make.
func IsProposalError(err error) (*ProposalError, bool) {
	var pe *ProposalError
	if errors.As(err, &pe) {
		return pe, true
	}
	return nil, false
}

// LineSystemKind is the OS and runner kind a line adds runners of.
func LineSystemKind(id string) (os, kind string, ok bool) {
	t, ok := lineTemplates[id]
	return t.system, t.kind, ok && id != LineLinuxContainer
}

// LineKind is the runner kind of a line (persistent or ephemeral).
func LineKind(id string) (string, bool) {
	t, ok := lineTemplates[id]
	return t.kind, ok
}

// LinuxTooSmall is the reason a Linux container line cannot be turned On while the share holds no typical job (LOOK511).
func LinuxTooSmall(p Proposal) string {
	t, ok := p.Learned.Typical["linux"]
	if !ok {
		t = LearnedJob{2, 4}
	}
	return fmt.Sprintf("Cannot be turned on: this machine's share (%d CPUs, %d GB) is smaller than one typical Linux job (%g CPUs and %g GB). Raise the share, or lower the job size in Job sizes.", p.CPUs, p.MemoryGB, t.CPUs, t.GB)
}

// linuxRuleWanted reads what a request asks of the Linux container line (LOOK511): Enabled wins over Count, MaxAtOnce is the chosen limit
// (nil is Automatic). A request with only a count (before LOOK511) means On at that count: Automatic when it holds what the share
// does, else that most jobs at once. Turning it On while the share holds no typical job is refused with the reason.
func linuxRuleWanted(p Proposal, l ProposalLine, w LineCount) (LinuxRule, error) {
	enabled := w.Count > 0
	if w.Enabled != nil {
		enabled = *w.Enabled
	}
	if !enabled {
		return LinuxRule{}, nil
	}
	if l.AtOnce < 1 {
		return LinuxRule{}, &ProposalError{Msg: LinuxTooSmall(p)}
	}
	most := w.MaxAtOnce
	if w.Enabled == nil && w.Count > 0 && w.Count < l.AtOnce {
		n := w.Count
		most = &n
	}
	if most != nil && (*most < 1 || *most > l.Max) {
		return LinuxRule{}, &ProposalError{Msg: fmt.Sprintf("Most jobs at once is from 1 to %d.", l.Max)}
	}
	return LinuxRule{Enabled: true, MaxAtOnce: most}, nil
}
