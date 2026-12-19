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
	if l := line(t, p, LineLinuxContainer); l.Suggested.Count != 2 || !strings.Contains(l.How, "colima") {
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
	if l := line(t, p, LineWindowsHost); !l.Available || l.Suggested.Count != 4 {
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

func TestProposalLinuxKVMAndDocker(t *testing.T) {
	m := pm("srv", "linux", "x64", 16, 64, map[string]ProposalBackend{"docker": {Usable: true}, "kvm": {Usable: true, Allowed: true}})
	m.KVM = true
	p := BuildProposal(m, nil, ProposalState{}, true)
	if l := line(t, p, LineWindowsVM); !l.Available || l.Suggested.Count != 2 {
		t.Errorf("windows vm: %+v", l)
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
	if l := line(t, p, LineLinuxHost); !l.Available || l.Suggested.Count != 3 {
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

func TestProposalScalesWithShareAndSize(t *testing.T) {
	m := pm("srv", "linux", "x64", 16, 64, map[string]ProposalBackend{"docker": {Usable: true}})
	m.Slots = 4
	if l := line(t, BuildProposal(m, nil, ProposalState{}, true), LineLinuxContainer); l.Suggested.Count != 4 || l.Suggested.Size != "medium" {
		t.Errorf("60%%: %+v", l)
	}
	m.SharePct = 30
	l := line(t, BuildProposal(m, nil, ProposalState{}, true), LineLinuxContainer)
	if l.Suggested.Count != 2 || l.Suggested.Size != "medium" {
		t.Errorf("30%% (5 CPUs holds a medium job): %+v", l)
	}
	m.SharePct = 100
	if l = line(t, BuildProposal(m, nil, ProposalState{}, true), LineLinuxContainer); l.Suggested.Count != 7 {
		t.Errorf("100%%: %+v", l)
	}
}

func TestProposalMadeAndDifference(t *testing.T) {
	m := pm("win", "windows", "x64", 16, 32, nil)
	made := []ProposalMade{{"windows", "persistent", "large"}, {"windows", "persistent", "large"}, {"linux", "ephemeral", "small"}}
	appr := 60
	p := BuildProposal(m, made, ProposalState{Approved: &appr}, true)
	if l := line(t, p, LineWindowsHost); l.Made.Count != 2 || l.Made.Size != "large" {
		t.Errorf("made from runners: %+v", l)
	}
	if !p.Approved || p.Difference != nil {
		t.Errorf("approved at the same share: %+v", p)
	}
	// The share moves to 100%: the suggestion for windows-host goes from 4 to 7, and 2 are made.
	m.SharePct = 100
	p = BuildProposal(m, made, ProposalState{Approved: &appr}, true)
	if p.Difference == nil || len(p.Difference.IDs) != 1 || p.Difference.IDs[0] != LineWindowsHost {
		t.Fatalf("difference: %+v", p.Difference)
	}
	want := "crsp suggests 5 more Windows runners because the share went from 60% to 100%."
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
	st := ProposalState{Containers: 3}
	mm := pm("l", "linux", "x64", 8, 16, map[string]ProposalBackend{"docker": {Usable: true}})
	if l := line(t, BuildProposal(mm, nil, st, false), LineLinuxContainer); l.Made.Count != 0 {
		t.Errorf("switch off: %+v", l)
	}
	if l := line(t, BuildProposal(mm, nil, st, true), LineLinuxContainer); l.Made.Count != 3 {
		t.Errorf("switch on: %+v", l)
	}
}

func TestProposalChanges(t *testing.T) {
	m := pm("win", "windows", "x64", 16, 32, nil)
	made := []ProposalMade{{"windows", "persistent", "medium"}, {"windows", "persistent", "medium"}}
	p := BuildProposal(m, made, ProposalState{}, true)
	ch, err := ProposalChanges(p, map[string]LineCount{LineWindowsHost: {4, "large"}, LineLinuxContainer: {0, "small"}})
	if err != nil || len(ch) != 1 || ch[0].Add != 2 || ch[0].Size != "large" {
		t.Fatalf("add: %+v %v", ch, err)
	}
	cases := map[string]map[string]LineCount{
		ErrRemoveFromList:     {LineWindowsHost: {1, "medium"}},
		"one of small":        {LineWindowsHost: {2, "huge"}},
		"from 0 to 8":         {LineWindowsHost: {9, "small"}},
		"WSL 2":               {LineLinuxContainer: {1, "small"}},
		"not a runner line":   {"nope": {1, "small"}},
		"macOS runs only":     {LineMacTart: {1, "small"}},
		"from 0 to 8 (below)": {LineWindowsHost: {-1, "small"}},
	}
	for want, w := range cases {
		if _, err := ProposalChanges(p, w); err == nil || (!strings.Contains(err.Error(), want) && !strings.Contains(want, "(")) {
			t.Errorf("%v: got %v, want %q", w, err, want)
		}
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
