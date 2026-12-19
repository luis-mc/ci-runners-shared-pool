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
	ErrRemoveFromList  = "Remove runners from the list on this page, one by one."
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
}

// LineCount is a count and a size.
type LineCount struct {
	Count int    `json:"count"`
	Size  string `json:"size"`
}

// ProposalFix is what fixes a reason: a label and an address of the console.
type ProposalFix struct{ Label, To string }

// ProposalLine is one line of the proposal.
type ProposalLine struct {
	ID, System, Kind, How string
	Available             bool
	Why                   string
	Fix                   *ProposalFix
	Max                   int
	UpTo                  bool
	Suggested, Made       LineCount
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
	Difference             *ProposalDifference
}

// ProposalMade is what exists on the machine now: a runner's line is read from its system and kind.
type ProposalMade struct {
	OS, Kind, Size string
}

// ProposalState is what the person decided on one machine: kept in TurnOnState.
type ProposalState struct {
	// Approved is the share the person approved at; Kept the share they answered "Keep as is" at. Nil: never.
	Approved *int `json:"approved_share,omitempty"`
	Kept     *int `json:"kept_share,omitempty"`
	// Containers is how many Linux containers may run at once (they are not runner records).
	Containers int `json:"containers,omitempty"`
	// Sizes is the size chosen for each line, by line id; a line with runners reads its size from them.
	Sizes map[string]string `json:"sizes,omitempty"`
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

// fitAt is the largest size, from want down, that one job of the machine's share holds.
func fitAt(m ProposalMachine, want string, pct int) string {
	cpus, gb := budgetAt(m, pct)
	from := 0
	for i, s := range proposalSizeOrder {
		if s == want {
			from = i
		}
	}
	for i := from; i >= 0; i-- {
		sz := ProposalSizes[proposalSizeOrder[i]]
		if sz.CPUs <= cpus && sz.GB <= gb {
			return proposalSizeOrder[i]
		}
	}
	return "small"
}

// found is what crsp found, in one line: the cores and memory and the share they are measured against.
func found(m ProposalMachine, pct int) string {
	cpus, gb := budgetAt(m, pct)
	return fmt.Sprintf("%d cores and %d GB, share %d%% (%d CPUs, %d GB).", m.Cores, int(m.MemoryGB+0.5), pct, cpus, gb)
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

// suggestAt is what crsp suggests for a line at a share of the machine's CPUs.
func suggestAt(m ProposalMachine, s spec, pct int) LineCount {
	if !s.available {
		return LineCount{Size: "medium"}
	}
	count := 0
	if s.base > 0 {
		n := s.base
		if s.scales {
			n = roundDiv(s.base*pct, ProposalBaseShare)
		}
		count = clampInt(n, 1, s.t.max)
	}
	return LineCount{Count: count, Size: fitAt(m, "medium", pct)}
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
	p := Proposal{MachineID: m.ID, MachineName: m.Name, SharePct: pct, CPUs: cpus, MemoryGB: gb}
	total := 0
	for _, s := range specs {
		sug := suggestAt(m, s, pct)
		mc := LineCount{Size: sug.Size}
		if s.available {
			if sz, ok := st.Sizes[s.t.id]; ok && validSize(sz) {
				mc.Size = sz
			}
			if s.t.id == LineLinuxContainer {
				if containersOn {
					mc.Count = st.Containers
				}
			} else if sizes := byLine[s.t.id]; len(sizes) > 0 {
				mc.Count, mc.Size = len(sizes), sizes[0]
			}
		}
		total += mc.Count
		l := ProposalLine{ID: s.t.id, System: s.t.system, Kind: s.t.kind, How: s.t.how, Available: s.available,
			Why: s.why(pct), Fix: s.fix, Max: s.t.max, UpTo: s.t.upTo, Suggested: sug, Made: mc}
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
	for i, s := range specs {
		if !s.available {
			continue
		}
		before, now, madeNow := suggestAt(m, s, ref).Count, p.Lines[i].Suggested.Count, p.Lines[i].Made.Count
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

// ErrProposalBelowMade is a count under what is made on a runner line: runners are removed one by one, never here.
var ErrProposalBelowMade = &ProposalError{Msg: ErrRemoveFromList}

// ProposalChange is what a make does on one line.
type ProposalChange struct {
	ID    string
	Add   int // runners to add (persistent and ephemeral lines)
	Count int // the wanted count
	Size  string
}

// ProposalChanges checks the wanted counts against the proposal and says what to do. Nothing is done when it returns
// an error. Lines are in the proposal's order; a line left out of wanted is not changed.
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
		if w.Count < 0 || w.Count > l.Max {
			return nil, &ProposalError{Msg: fmt.Sprintf("The count of %s is from 0 to %d.", l.ID, l.Max)}
		}
		if l.ID != LineLinuxContainer && w.Count < l.Made.Count {
			return nil, ErrProposalBelowMade
		}
		c := ProposalChange{ID: l.ID, Count: w.Count, Size: w.Size}
		if l.ID != LineLinuxContainer {
			c.Add = w.Count - l.Made.Count
		}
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
