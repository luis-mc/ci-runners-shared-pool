package runners

import (
	"context"
	"strings"
	"testing"
)

func pm(id, os, arch string, cores int, gb float64, bk map[string]ProposalBackend) ProposalMachine {
	return ProposalMachine{ID: id, Name: id, OS: os, Arch: arch, Cores: cores, MemoryGB: gb, SharePct: 60, MemoryPct: 85, Slots: 2, Backends: bk}
}

func line(t *testing.T, p Proposal, id string) ProposalLine {
	t.Helper()
	for _, l := range p.Lines {
		if l.ID == id {
			return l
		}
	}
	t.Fatalf("no line %s in %+v", id, p.Lines)
	return ProposalLine{}
}

func TestProposalMacWithDocker(t *testing.T) {
	m := pm("mac", "macos", "arm64", 10, 32, map[string]ProposalBackend{"tart": {Usable: true}, "docker": {Usable: true}})
	p := BuildProposal(m, nil, ProposalState{}, true)
	if p.Approved || p.SharePct != 60 || p.CPUs != 6 {
		t.Fatalf("pending mac: %+v", p)
	}
	for _, id := range []string{LineMacTart, LineMacHost, LineLinuxContainer} {
		if l := line(t, p, id); !l.Available {
			t.Errorf("%s should be available", id)
		}
	}
	if l := line(t, p, LineMacTart); l.Suggested.Count != 2 || !l.UpTo {
		t.Errorf("tart: %+v", l)
	}
	if l := line(t, p, LineMacHost); l.Suggested.Count != 1 || l.Kind != "persistent" {
		t.Errorf("mac host: %+v", l)
	}
	if l := line(t, p, LineLinuxContainer); l.Suggested.Count != 3 || !strings.Contains(l.How, "colima") {
		t.Errorf("containers: %+v", l)
	}
	if l := line(t, p, LineWindowsVM); l.Available || l.Why != WinArmReason {
		t.Errorf("windows vm on a Mac: %+v", l)
	}
	if p.Lines[len(p.Lines)-1].Available {
		t.Errorf("unavailable lines come last")
	}
}

func TestProposalWindowsWithoutWSL(t *testing.T) {
	m := pm("win", "windows", "x64", 16, 32, nil)
	p := BuildProposal(m, nil, ProposalState{}, true)
	if l := line(t, p, LineWindowsHost); !l.Available || l.Suggested.Count != 2 || l.Suggested.Size != "medium" {
		t.Errorf("windows host: %+v", l)
	}
	l := line(t, p, LineLinuxContainer)
	if l.Available || l.Fix == nil || l.Fix.To != "/pool/machines/win/ready" || !strings.Contains(l.Why, "WSL 2") {
		t.Errorf("linux greyed with a fix: %+v", l)
	}
	if line(t, p, LineMacTart).Available {
		t.Errorf("macOS on a PC")
	}
	m.Backends = map[string]ProposalBackend{"wsl2": {Present: true, Reason: "WSL 2 is stopped."}}
	l = line(t, BuildProposal(m, nil, ProposalState{}, true), LineLinuxContainer)
	if l.Available || l.Fix.Label != "Turn on WSL" || !strings.Contains(l.Why, "stopped") {
		t.Errorf("wsl present but not ready: %+v", l)
	}
	m.Backends = map[string]ProposalBackend{"wsl2": {Present: true, Usable: true}, "docker": {Usable: true}}
	if l = line(t, BuildProposal(m, nil, ProposalState{}, true), LineLinuxContainer); !l.Available || !strings.Contains(l.How, "WSL 2") {
		t.Errorf("wsl ready: %+v", l)
	}
}

// withWindowsVMBackend pretends a Windows VM backend is built, so the tests of the line itself keep running (CRSP888).
func withWindowsVMBackend(t *testing.T) {
	t.Helper()
	WindowsVMBackendBuilt = true
	t.Cleanup(func() { WindowsVMBackendBuilt = false })
}

// CRSP888: KVM alone offers no Windows VM runner while no backend is built; the line says why and suggests nothing.
func TestProposalKVMAloneOffersNoWindowsVM(t *testing.T) {
	m := pm("srv", "linux", "x64", 16, 64, map[string]ProposalBackend{"docker": {Usable: true}, "kvm": {Usable: true, Allowed: true}})
	m.KVM = true
	l := line(t, BuildProposal(m, nil, ProposalState{}, true), LineWindowsVM)
	if l.Available || l.Suggested.Count != 0 || !strings.Contains(l.Why, "cannot run Windows virtual machines yet") {
		t.Errorf("kvm alone: %+v", l)
	}
	// A Windows machine still gets its real lines and no Windows VM line.
	w := pm("pc", "windows", "x64", 16, 32, map[string]ProposalBackend{"hyperv": {Present: true, Usable: true, Allowed: true}, "wsl2": {Present: true, Usable: true}, "docker": {Usable: true}})
	p := BuildProposal(w, nil, ProposalState{}, true)
	if l := line(t, p, LineWindowsHost); !l.Available || l.Suggested.Count < 1 {
		t.Errorf("windows host: %+v", l)
	}
	if l := line(t, p, LineLinuxContainer); !l.Available {
		t.Errorf("windows linux container: %+v", l)
	}
}

func TestProposalLinuxKVMAndDocker(t *testing.T) {
	withWindowsVMBackend(t)
	m := pm("srv", "linux", "x64", 16, 64, map[string]ProposalBackend{"docker": {Usable: true}, "kvm": {Usable: true, Allowed: true}})
	m.KVM = true
	p := BuildProposal(m, nil, ProposalState{}, true)
	if l := line(t, p, LineWindowsVM); !l.Available || l.Suggested.Count != 2 {
		t.Errorf("windows vm (LOOK508: 10 CPUs and 54 GB hold 2 Windows jobs of 4 CPUs and 8 GB): %+v", l)
	}
	if l := line(t, p, LineLinuxHost); l.Suggested.Count != 0 {
		t.Errorf("with docker the host line is optional: %+v", l)
	}
	m.Backends["kvm"] = ProposalBackend{Usable: true}
	if l := line(t, BuildProposal(m, nil, ProposalState{}, true), LineWindowsVM); l.Suggested.Count != 0 || !strings.Contains(l.Why, "not turned on") {
		t.Errorf("kvm not allowed: %+v", l)
	}
	m.KVM = false
	if l := line(t, BuildProposal(m, nil, ProposalState{}, true), LineWindowsVM); l.Available || !strings.Contains(l.Why, "need KVM") {
		t.Errorf("no kvm: %+v", l)
	}
}

func TestProposalLinuxWithoutDocker(t *testing.T) {
	m := pm("box", "linux", "x64", 8, 16, map[string]ProposalBackend{"docker": {Reason: "Docker is not installed."}})
	p := BuildProposal(m, nil, ProposalState{}, true)
	if l := line(t, p, LineLinuxContainer); l.Available || l.Fix == nil || l.Fix.Label != "Install Docker" {
		t.Errorf("containers: %+v", l)
	}
	if l := line(t, p, LineLinuxHost); !l.Available || l.Suggested.Count != 2 || l.Suggested.Size != "small" { // D823: 5 CPUs of the share hold 2 Small
		t.Errorf("linux host suggested: %+v", l)
	}
}

func TestProposalArmLinuxNoWindowsVM(t *testing.T) {
	m := pm("pi", "linux", "arm64", 8, 16, map[string]ProposalBackend{"docker": {Usable: true}, "kvm": {Usable: true, Allowed: true}})
	m.KVM = true
	if l := line(t, BuildProposal(m, nil, ProposalState{}, true), LineWindowsVM); l.Available || l.Why != "crsp does not run Windows on ARM computers." {
		t.Errorf("arm: %+v", l)
	}
}

// LOOK508 (RES26): a per-job line is a count of jobs at once, as many jobs of the learned size as the share holds; a persistent
// line is a count of runners of the learned size, fewer when they would not all fit the share.
func TestProposalPerJobOnOffAndPersistentFitsShare(t *testing.T) {
	m := pm("srv", "linux", "x64", 16, 64, map[string]ProposalBackend{"docker": {Usable: true}})
	m.Slots = 4
	for _, pct := range []int{30, 60, 100} {
		m.SharePct = pct
		// 16 cores, 64 GB: the share holds floor(cpus/2) Linux jobs of 2 CPUs and 4 GB (memory is not the limit).
		want := map[int]int{30: 2, 60: 5, 100: 8}[pct]
		if l := line(t, BuildProposal(m, nil, ProposalState{}, true), LineLinuxContainer); l.Suggested.Count != want || l.Suggested.Cap != "" {
			t.Errorf("%d%%: a per-job line is the jobs that fit, %d: %+v", pct, want, l)
		}
	}
	m.Slots = 0
	if l := line(t, BuildProposal(m, nil, ProposalState{}, true), LineLinuxContainer); l.Suggested.Count != 0 {
		t.Errorf("no slots is Off: %+v", l)
	}
	// A Linux host runner (no Docker): learned Linux job 2 CPUs 4 GB is Small; 3 of them need 6 CPUs, 12 GB.
	h := pm("box", "linux", "x64", 8, 16, map[string]ProposalBackend{"docker": {Reason: "Docker is not installed."}})
	h.SharePct = 100
	if l := line(t, BuildProposal(h, nil, ProposalState{}, true), LineLinuxHost); l.Suggested.Count != 3 || l.Suggested.Size != "small" {
		t.Errorf("100%% of 8 CPUs: %+v", l)
	}
	h.SharePct = 30 // 2 CPUs: one Small runner holds it
	if l := line(t, BuildProposal(h, nil, ProposalState{}, true), LineLinuxHost); l.Suggested.Count != 1 || l.Suggested.Size != "small" {
		t.Errorf("30%% of 8 CPUs: %+v", l)
	}
	// Windows: learned 4 CPUs 8 GB is Medium; 16 cores at 60% is 10 CPUs and 27 GB, so 2 fit, not the 4 the cores suggest.
	w := pm("win", "windows", "x64", 16, 32, nil)
	if l := line(t, BuildProposal(w, nil, ProposalState{}, true), LineWindowsHost); l.Suggested.Count != 2 || l.Suggested.Size != "medium" {
		t.Errorf("windows host within the share: %+v", l)
	}
	// Not even one Medium fits: a smaller size comes in.
	w.SharePct = 20
	if l := line(t, BuildProposal(w, nil, ProposalState{}, true), LineWindowsHost); l.Suggested.Count != 1 || l.Suggested.Size != "small" {
		t.Errorf("windows host at 20%%: %+v", l)
	}
}

// LOOK470 (D823): the learned sizes travel with the proposal and macOS has none (crsp never guesses it).
func TestProposalLearnedSizes(t *testing.T) {
	m := pm("mac", "macos", "arm64", 10, 32, map[string]ProposalBackend{"tart": {Usable: true}})
	p := BuildProposal(m, nil, ProposalState{}, true)
	if len(p.Learned.Classes) != 3 || p.Learned.Typical["linux"].CPUs != 2 || p.Learned.Typical["windows"].GB != 8 {
		t.Errorf("learned: %+v", p.Learned)
	}
	if _, ok := p.Learned.Typical["macos"]; ok {
		t.Errorf("macOS has no learned size: %+v", p.Learned.Typical)
	}
	if got := sizeForSystem(p.Learned, "macos"); got != "medium" {
		t.Errorf("no learned size reads Medium: %s", got)
	}
	own := Learned{Typical: map[string]LearnedJob{"linux": {8, 16}}}
	m.Learned = &own
	if got := BuildProposal(m, nil, ProposalState{}, true).Learned; got.Typical["linux"].CPUs != 8 {
		t.Errorf("a machine's own learned sizes: %+v", got)
	}
}

// LOOK470 (D823): "Never bigger than" is kept per per-job line; a persistent line has none.
func TestProposalCapKept(t *testing.T) {
	m := pm("srv", "linux", "x64", 16, 64, map[string]ProposalBackend{"docker": {Usable: true}})
	st := ProposalState{Containers: 4, Caps: map[string]string{LineLinuxContainer: "small", LineLinuxHost: "large", "x": "huge"}}
	p := BuildProposal(m, nil, st, true)
	if l := line(t, p, LineLinuxContainer); l.Made.Cap != "small" || l.Made.Count != 4 || l.MadeSlots != 4 {
		t.Errorf("container cap and On: %+v", l)
	}
	if l := line(t, p, LineLinuxHost); l.Made.Cap != "" {
		t.Errorf("a persistent line has no cap: %+v", l)
	}
}

// LOOK508: the suggested count of a per-job line is how many jobs of the learned size the share holds, at most the limit (LOOK511: 0 when the share holds none);
// a line the share does not scale keeps its own count.
func TestPerJobSuggestedCount(t *testing.T) {
	m := pm("srv", "linux", "x64", 16, 64, map[string]ProposalBackend{"docker": {Usable: true}})
	if l := line(t, BuildProposal(m, nil, ProposalState{}, true), LineLinuxContainer); l.Suggested.Count != 5 { // 10 CPUs, 54 GB
		t.Errorf("linux 2 CPUs: %+v", l)
	}
	m.SharePct = 2
	// LOOK511: a share that holds no typical job suggests Off (the switch cannot be turned on), not one container that would not fit.
	if l := line(t, BuildProposal(m, nil, ProposalState{}, true), LineLinuxContainer); l.Suggested.Count != 0 || l.AtOnce != 0 {
		t.Errorf("too small is Off: %+v", l)
	}
	mac := pm("mini", "macos", "arm64", 8, 16, map[string]ProposalBackend{"tart": {Usable: true}})
	if l := line(t, BuildProposal(mac, nil, ProposalState{}, true), LineMacTart); l.Suggested.Count != 2 {
		t.Errorf("macOS Tart keeps its own count of 2: %+v", l)
	}
}

func TestProposalMadeAndDifference(t *testing.T) {
	m := pm("win", "windows", "x64", 16, 32, nil)
	made := []ProposalMade{{OS: "windows", Kind: "persistent", Size: "large"}, {OS: "windows", Kind: "persistent", Size: "large"}, {OS: "linux", Kind: "ephemeral", Size: "small"}}
	appr := 60
	p := BuildProposal(m, made, ProposalState{Approved: &appr}, true)
	if l := line(t, p, LineWindowsHost); l.Made.Count != 2 || l.Made.Size != "large" {
		t.Errorf("made from runners: %+v", l)
	}
	if !p.Approved || p.Difference != nil {
		t.Errorf("approved at the same share: %+v", p)
	}
	// The share moves to 100%: the suggestion for windows-host goes from 2 to 3 (the memory of the share holds 3 Medium), and 2 are made.
	m.SharePct = 100
	p = BuildProposal(m, made, ProposalState{Approved: &appr}, true)
	if p.Difference == nil || len(p.Difference.IDs) != 1 || p.Difference.IDs[0] != LineWindowsHost {
		t.Fatalf("difference: %+v", p.Difference)
	}
	want := "crsp suggests 1 more Windows runner because the share went from 60% to 100%."
	if p.Difference.Text[0] != want {
		t.Errorf("text %q, want %q", p.Difference.Text[0], want)
	}
	// Keep as is: the share answered at is the reference.
	kept := 100
	if p = BuildProposal(m, made, ProposalState{Approved: &appr, Kept: &kept}, true); p.Difference != nil {
		t.Errorf("kept: %+v", p.Difference)
	}
	// Runners that exist make it approved even with no state.
	if p = BuildProposal(m, made, ProposalState{}, true); !p.Approved {
		t.Errorf("runners exist: %+v", p)
	}
	// Containers off: made 0.
	st := ProposalState{Containers: 2} // the old number: what the 8 cores and 16 GB share holds, so it is read as On with Automatic
	mm := pm("l", "linux", "x64", 8, 16, map[string]ProposalBackend{"docker": {Usable: true}})
	if l := line(t, BuildProposal(mm, nil, st, false), LineLinuxContainer); l.Made.Count != 0 || l.MadeSlots != 0 {
		t.Errorf("switch off: %+v", l)
	}
	if l := line(t, BuildProposal(mm, nil, st, true), LineLinuxContainer); l.Made.Count != 2 || l.MadeSlots != 2 || l.AtOnce != 2 || l.Made.Enabled == nil || !*l.Made.Enabled || l.Made.MaxAtOnce != nil {
		t.Errorf("switch on: %+v", l)
	}
}

func TestProposalChanges(t *testing.T) {
	m := pm("win", "windows", "x64", 16, 32, nil)
	made := []ProposalMade{{OS: "windows", Kind: "persistent", Size: "medium"}, {OS: "windows", Kind: "persistent", Size: "medium"}}
	p := BuildProposal(m, made, ProposalState{}, true)
	ch, err := ProposalChanges(p, map[string]LineCount{LineWindowsHost: {Count: 4, Size: "large"}, LineLinuxContainer: {Size: "small"}})
	if err != nil || len(ch) != 1 || ch[0].Add != 2 || ch[0].Remove != 0 || ch[0].Size != "large" {
		t.Fatalf("add: %+v %v", ch, err)
	}
	// D823: a count below what is made removes the difference (it used to be refused).
	ch, err = ProposalChanges(p, map[string]LineCount{LineWindowsHost: {Count: 1, Size: "medium"}})
	if err != nil || len(ch) != 1 || ch[0].Add != 0 || ch[0].Remove != 1 || ch[0].Count != 1 {
		t.Fatalf("remove one: %+v %v", ch, err)
	}
	ch, _ = ProposalChanges(p, map[string]LineCount{LineWindowsHost: {Count: 0, Size: "medium"}})
	if len(ch) != 1 || ch[0].Remove != 2 {
		t.Fatalf("remove all: %+v", ch)
	}
	cases := map[string]map[string]LineCount{
		"one of small":        {LineWindowsHost: {Count: 2, Size: "huge"}},
		"limit is one of":     {LineWindowsHost: {Count: 2, Size: "small", Cap: "huge"}},
		"from 0 to 8":         {LineWindowsHost: {Count: 9, Size: "small"}},
		"WSL 2":               {LineLinuxContainer: {Count: 1, Size: "small"}},
		"not a runner line":   {"nope": {Count: 1, Size: "small"}},
		"macOS runs only":     {LineMacTart: {Count: 1, Size: "small"}},
		"from 0 to 8 (below)": {LineWindowsHost: {Count: -1, Size: "small"}},
	}
	for want, w := range cases {
		if _, err := ProposalChanges(p, w); err == nil || (!strings.Contains(err.Error(), want) && !strings.Contains(want, "(")) {
			t.Errorf("%v: got %v, want %q", w, err, want)
		}
	}
}

// LOOK508: a per-job line is a count of runners like any other: the count is made, clamped from 0 (Off) to the line's limit, and the cap goes with it.
func TestProposalChangesPerJob(t *testing.T) {
	withWindowsVMBackend(t)
	m := pm("srv", "linux", "x64", 16, 64, map[string]ProposalBackend{"docker": {Usable: true}, "kvm": {Usable: true, Allowed: true}})
	m.KVM = true
	made := []ProposalMade{{OS: "windows", Kind: "ephemeral", Size: "medium"}, {OS: "windows", Kind: "ephemeral", Size: "medium"}, {OS: "windows", Kind: "ephemeral", Size: "medium"}}
	p := BuildProposal(m, made, ProposalState{}, true)
	ch, err := ProposalChanges(p, map[string]LineCount{
		LineLinuxContainer: {Count: 3, Size: "medium", Cap: "small"},
		LineWindowsVM:      {Count: 2, Size: "medium"},
	})
	if err != nil || len(ch) != 2 {
		t.Fatalf("counts: %+v %v", ch, err)
	}
	if ch[0].ID != LineLinuxContainer || ch[0].Count != 3 || ch[0].Cap != "small" || ch[0].Add != 0 || ch[0].Linux == nil || !ch[0].Linux.Enabled || ch[0].Linux.MaxAtOnce == nil || *ch[0].Linux.MaxAtOnce != 3 {
		t.Errorf("containers: %+v", ch[0])
	}
	if ch[1].ID != LineWindowsVM || ch[1].Count != 2 || ch[1].Add != 0 || ch[1].Remove != 1 {
		t.Errorf("windows VMs: 3 made, 2 wanted: %+v", ch[1])
	}
	ch, _ = ProposalChanges(p, map[string]LineCount{LineWindowsVM: {Count: 0, Size: "medium"}})
	if len(ch) != 1 || ch[0].Count != 0 || ch[0].Remove != 3 {
		t.Errorf("off: %+v", ch)
	}
	ch, err = ProposalChanges(p, map[string]LineCount{LineLinuxContainer: {Count: 99, Size: "medium"}, LineWindowsVM: {Count: 5, Size: "medium"}})
	if err != nil || ch[0].Count != 5 || ch[0].Linux == nil || ch[0].Linux.MaxAtOnce != nil || ch[1].Count != 5 || ch[1].Add != 2 {
		t.Errorf("an old count above what the share holds (5) is On with Automatic: %+v %v", ch, err)
	}
}

func TestProposalStateRoundTrip(t *testing.T) {
	s := &TurnOnState{}
	ctx := context.Background()
	if st, err := s.RunnerProposal(ctx, "a"); err != nil || st.Approved != nil {
		t.Fatalf("empty: %+v %v", st, err)
	}
	n := 60
	if err := s.SetRunnerProposal(ctx, "a", "x", ProposalState{Approved: &n, Containers: 2, Sizes: map[string]string{LineLinuxContainer: "small"}}); err != nil {
		t.Fatal(err)
	}
	st, _ := s.RunnerProposal(ctx, "a")
	if *st.Approved != 60 || st.Containers != 2 || st.Sizes[LineLinuxContainer] != "small" {
		t.Errorf("%+v", st)
	}
	if other, _ := s.RunnerProposal(ctx, "b"); other.Approved != nil {
		t.Errorf("another machine: %+v", other)
	}
}

// LOOK511 (CRSP859): the Linux container line is On or Off and a most-jobs-at-once limit; the line carries what the share holds.
func TestLinuxRuleMigrationFromTheOldNumber(t *testing.T) {
	two := 2
	for _, c := range []struct {
		old, atOnce int
		want        LinuxRule
	}{
		{0, 5, LinuxRule{}},                               // the old 0 was Off
		{5, 5, LinuxRule{Enabled: true}},                  // equal to what the share holds: Automatic
		{2, 5, LinuxRule{Enabled: true, MaxAtOnce: &two}}, // any other number is the limit
	} {
		got := MigrateLinuxCount(c.old, c.atOnce)
		if got.Enabled != c.want.Enabled || (got.MaxAtOnce == nil) != (c.want.MaxAtOnce == nil) || (got.MaxAtOnce != nil && *got.MaxAtOnce != *c.want.MaxAtOnce) {
			t.Errorf("old %d at once %d: %+v, want %+v", c.old, c.atOnce, got, c.want)
		}
	}
	// A new rule wins over the old number.
	st := ProposalState{Containers: 9, Linux: &LinuxRule{Enabled: true, MaxAtOnce: &two}}
	if r := st.LinuxRuleOf(5); !r.Enabled || r.MaxAtOnce == nil || *r.MaxAtOnce != 2 || r.LinuxSlots(5) != 2 {
		t.Errorf("new rule: %+v", r)
	}
	// The limit is never above what the share holds; Off and a too small share are 0.
	if (LinuxRule{Enabled: true, MaxAtOnce: &two}).LinuxSlots(1) != 1 || (LinuxRule{Enabled: true}).LinuxSlots(0) != 0 || (LinuxRule{}).LinuxSlots(5) != 0 {
		t.Error("slots")
	}
}

func TestProposalLinuxLineAtOnceAndStates(t *testing.T) {
	m := pm("srv", "linux", "x64", 16, 64, map[string]ProposalBackend{"docker": {Usable: true}})
	m.Slots = 4
	// 16 cores at 60% = 10 CPUs: 5 typical jobs of 2 CPUs and 4 GB.
	p := BuildProposal(m, nil, ProposalState{}, true)
	l := line(t, p, LineLinuxContainer)
	if l.AtOnce != 5 || l.Suggested.Count != 5 || l.Suggested.Enabled == nil || !*l.Suggested.Enabled {
		t.Errorf("at once: %+v", l)
	}
	if l.Made.Enabled == nil || *l.Made.Enabled || l.Made.Count != 0 {
		t.Errorf("never set is Off (the old 0): %+v", l)
	}
	// On with Automatic, then lowered, then the share moves and Automatic follows it while a limit stays.
	auto := ProposalState{Linux: &LinuxRule{Enabled: true}}
	if l = line(t, BuildProposal(m, nil, auto, true), LineLinuxContainer); l.Made.Count != 5 || l.Made.MaxAtOnce != nil || !*l.Made.Enabled {
		t.Errorf("on automatic: %+v", l)
	}
	three := 3
	lowered := ProposalState{Linux: &LinuxRule{Enabled: true, MaxAtOnce: &three}}
	if l = line(t, BuildProposal(m, nil, lowered, true), LineLinuxContainer); l.Made.Count != 3 || l.Made.MaxAtOnce == nil || *l.Made.MaxAtOnce != 3 {
		t.Errorf("lowered: %+v", l)
	}
	m.SharePct = 100
	if l = line(t, BuildProposal(m, nil, auto, true), LineLinuxContainer); l.Made.Count != 8 {
		t.Errorf("automatic follows the share: %+v", l)
	}
	if l = line(t, BuildProposal(m, nil, lowered, true), LineLinuxContainer); l.Made.Count != 3 {
		t.Errorf("a limit stays when the share grows: %+v", l)
	}
	// Too small a share: at once is 0 and the line is Off even with a saved On rule.
	m.SharePct = 5
	if l = line(t, BuildProposal(m, nil, auto, true), LineLinuxContainer); l.AtOnce != 0 || l.Made.Count != 0 || l.Suggested.Count != 0 {
		t.Errorf("too small: %+v", l)
	}
}

func TestProposalChangesLinuxRule(t *testing.T) {
	m := pm("srv", "linux", "x64", 16, 64, map[string]ProposalBackend{"docker": {Usable: true}})
	m.Slots = 4
	p := BuildProposal(m, nil, ProposalState{}, true)
	on, off, two, zero := true, false, 2, 0
	for _, c := range []struct {
		name   string
		w      LineCount
		count  int
		enable bool
		most   *int
	}{
		{"on automatic", LineCount{Size: "medium", Enabled: &on}, 5, true, nil},
		{"on lowered", LineCount{Size: "medium", Enabled: &on, MaxAtOnce: &two}, 2, true, &two},
		{"enabled wins over the count", LineCount{Count: 3, Size: "medium", Enabled: &off}, 0, false, nil},
		{"old count equal to the share is automatic", LineCount{Count: 5, Size: "medium"}, 5, true, nil},
		{"old zero is off", LineCount{Count: 0, Size: "medium"}, 0, false, nil},
	} {
		ch, err := ProposalChanges(p, map[string]LineCount{LineLinuxContainer: c.w})
		if err != nil || len(ch) != 1 || ch[0].Linux == nil || ch[0].Count != c.count || ch[0].Linux.Enabled != c.enable || (ch[0].Linux.MaxAtOnce == nil) != (c.most == nil) {
			t.Errorf("%s: %+v %v", c.name, ch, err)
		}
	}
	if _, err := ProposalChanges(p, map[string]LineCount{LineLinuxContainer: {Size: "medium", Enabled: &on, MaxAtOnce: &zero}}); err == nil {
		t.Error("a limit of 0 is refused")
	}
	// On is refused with the reason when the share holds no typical job.
	m.SharePct = 5
	small := BuildProposal(m, nil, ProposalState{}, true)
	_, err := ProposalChanges(small, map[string]LineCount{LineLinuxContainer: {Size: "medium", Enabled: &on}})
	if pe, ok := IsProposalError(err); !ok || !strings.Contains(pe.Msg, "smaller than one typical Linux job") {
		t.Errorf("too small: %v", err)
	}
	if _, err = ProposalChanges(small, map[string]LineCount{LineLinuxContainer: {Size: "medium", Enabled: &off}}); err != nil {
		t.Errorf("Off is always allowed: %v", err)
	}
}
