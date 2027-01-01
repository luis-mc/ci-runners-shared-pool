package main

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/fixes"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

type fakeFixLink struct {
	out      agentlink.FixOutcome
	err      error
	noSvc    bool
	noDNS    bool
	canPeer  map[string]bool
	restart  map[string]bool
	calls    []string
	peerArgs [4]string
	block    chan struct{}
	entered  chan struct{}
}

func (f *fakeFixLink) wait() {
	if f.block != nil {
		close(f.entered)
		<-f.block
	}
}
func (f *fakeFixLink) StartEngine(_ context.Context, id string) (agentlink.FixOutcome, error) {
	f.calls = append(f.calls, "engine "+id)
	f.wait()
	return f.out, f.err
}
func (f *fakeFixLink) CanRestartRunnerServices(string) bool { return !f.noSvc }
func (f *fakeFixLink) RestartRunnerServices(_ context.Context, id string) (agentlink.FixOutcome, error) {
	f.calls = append(f.calls, "services "+id)
	return f.out, f.err
}
func (f *fakeFixLink) CanFixContainerDNS(string) bool { return !f.noDNS }
func (f *fakeFixLink) FixContainerDNS(_ context.Context, id string) (agentlink.FixOutcome, error) {
	f.calls = append(f.calls, "dns "+id)
	return f.out, f.err
}
func (f *fakeFixLink) CleanDisk(_ context.Context, id string, _ ...agentv1.CleanTarget) (agentlink.FixOutcome, error) {
	f.calls = append(f.calls, "disk "+id)
	return f.out, f.err
}
func (f *fakeFixLink) PeerReconnect(_ context.Context, peer, target, mac, ip string) (agentlink.FixOutcome, error) {
	f.calls = append(f.calls, "peer "+peer)
	f.peerArgs = [4]string{peer, target, mac, ip}
	f.wait()
	return f.out, f.err
}
func (f *fakeFixLink) CanFixEngine(string) bool        { return true }
func (f *fakeFixLink) CanBePeer(id string) bool        { return f.canPeer[id] }
func (f *fakeFixLink) PeerCanRestart(p, _ string) bool { return f.restart[p] }

type fakeFixMachines struct{ all []machines.Machine }

func (f fakeFixMachines) Get(_ context.Context, id string) (machines.View, error) {
	for _, m := range f.all {
		if m.ID == id {
			return machines.View{Machine: m}, nil
		}
	}
	return machines.View{}, machines.ErrNotFound
}
func (f fakeFixMachines) List(context.Context) ([]machines.View, error) {
	var out []machines.View
	for _, m := range f.all {
		out = append(out, machines.View{Machine: m})
	}
	return out, nil
}

func mach(id, name string, online bool, mac, ip string) machines.Machine {
	m := machines.Machine{ID: id, Name: name, Online: online}
	if mac != "" {
		m.Facts.MACAddresses = []string{mac}
	}
	if ip != "" {
		m.Facts.IPAddresses = []string{ip}
	}
	return m
}

const targetMAC = "aa:bb:cc:dd:ee:01"

// Guard 6: the peer is a machine of this pool, online, on the target's network, chosen by crsp; the addresses
// sent are the stored ones of the target. Every refusal case comes first.
func TestReconnectPeerChoice(t *testing.T) {
	target := mach("t", "Target", false, targetMAC, "192.168.1.20")
	cases := map[string]struct {
		pool []machines.Machine
		peer map[string]bool
		want string // "" means no peer: manual steps
	}{
		"peer on another network":   {pool: []machines.Machine{target, mach("p", "P", true, "", "10.0.0.5")}, peer: map[string]bool{"p": true}},
		"peer offline":              {pool: []machines.Machine{target, mach("p", "P", false, "", "192.168.1.5")}, peer: map[string]bool{"p": true}},
		"peer agent too old":        {pool: []machines.Machine{target, mach("p", "P", true, "", "192.168.1.5")}, peer: map[string]bool{}},
		"peer is the target itself": {pool: []machines.Machine{target}, peer: map[string]bool{"t": true}},
		"peer removed from the pool": {pool: []machines.Machine{target, func() machines.Machine {
			m := mach("p", "P", true, "", "192.168.1.5")
			m.RemovedAt = time.Now()
			return m
		}()}, peer: map[string]bool{"p": true}},
		"peer has a public address":   {pool: []machines.Machine{target, mach("p", "P", true, "", "203.0.113.20")}, peer: map[string]bool{"p": true}},
		"target has no stored MAC":    {pool: []machines.Machine{mach("t", "Target", false, "", "192.168.1.20"), mach("p", "P", true, "", "192.168.1.5")}, peer: map[string]bool{"p": true}},
		"target has a public address": {pool: []machines.Machine{mach("t", "Target", false, targetMAC, "8.8.8.8"), mach("p", "P", true, "", "8.8.8.1")}, peer: map[string]bool{"p": true}},
		"same network wins":           {pool: []machines.Machine{target, mach("far", "A", true, "", "10.0.0.5"), mach("near", "Z", true, "", "192.168.1.5")}, peer: map[string]bool{"far": true, "near": true}, want: "near"},
		"restart path first":          {pool: []machines.Machine{target, mach("a", "A", true, "", "192.168.1.6"), mach("b", "B", true, "", "192.168.1.7")}, peer: map[string]bool{"a": true, "b": true}, want: "b"},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			l := &fakeFixLink{canPeer: c.peer, restart: map[string]bool{"b": name == "restart path first"}}
			tg := target
			for _, m := range c.pool {
				if m.ID == "t" {
					tg = m
				}
			}
			mac, ip, peer, ok := choosePeer(l, tg, c.pool)
			if (c.want == "") == ok || peer != c.want {
				t.Fatalf("peer %q ok %v, want %q", peer, ok, c.want)
			}
			if ok && (mac != targetMAC || ip != "192.168.1.20") {
				t.Fatalf("addresses not the stored ones: %s %s", mac, ip)
			}
		})
	}
}

func TestReconnectSendsStoredAddressesOnly(t *testing.T) {
	pool := []machines.Machine{mach("t", "Target", false, "AA-BB-CC-DD-EE-01", "192.168.1.20"), mach("p", "P", true, "", "192.168.1.5")}
	l := &fakeFixLink{canPeer: map[string]bool{"p": true}, out: agentlink.FixOutcome{Done: true}}
	a := &agentFixes{link: l, machines: fakeFixMachines{pool}}
	if err := a.ReconnectViaPeer(t.Context(), "luis", "t"); err != nil {
		t.Fatal(err)
	}
	if l.peerArgs != [4]string{"p", "t", targetMAC, "192.168.1.20"} {
		t.Fatalf("%v", l.peerArgs)
	}
	// No peer: the manual steps, nothing is sent.
	l2 := &fakeFixLink{canPeer: map[string]bool{}}
	b := &agentFixes{link: l2, machines: fakeFixMachines{pool}}
	if err := b.ReconnectViaPeer(t.Context(), "luis", "t"); !errors.Is(err, fixes.ErrNotSupported) || len(l2.calls) != 0 {
		t.Fatalf("%v %v", err, l2.calls)
	}
	if err := b.ReconnectViaPeer(t.Context(), "luis", "no-such"); err == nil {
		t.Fatal("an unknown machine must fail")
	}
}

// Guard 4 at the agent: a machine that is the target or the peer of a running fix takes no other.
func TestPeerAndTargetAreBusyWhileReconnecting(t *testing.T) {
	pool := []machines.Machine{mach("t", "Target", false, targetMAC, "192.168.1.20"), mach("p", "P", true, "", "192.168.1.5")}
	l := &fakeFixLink{canPeer: map[string]bool{"p": true}, out: agentlink.FixOutcome{Done: true}, block: make(chan struct{}), entered: make(chan struct{})}
	a := &agentFixes{link: l, machines: fakeFixMachines{pool}}
	done := make(chan error, 1)
	go func() { done <- a.ReconnectViaPeer(context.Background(), "luis", "t") }()
	<-l.entered
	if err := a.StartEngine(t.Context(), "luis", "p"); !errors.Is(err, fixes.ErrBusy) {
		t.Fatalf("a fix on the peer while it wakes another: %v", err)
	}
	if err := a.CleanDisk(t.Context(), "luis", "t"); !errors.Is(err, fixes.ErrBusy) {
		t.Fatalf("a fix on the target: %v", err)
	}
	close(l.block)
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	l.block = nil
	if err := a.CleanDisk(t.Context(), "luis", "t"); err != nil {
		t.Fatalf("after it ended: %v", err)
	}
}

// The answers of the agent: Windows Docker Desktop and old agents give the manual steps, a failure says why.
func TestAgentOutcomes(t *testing.T) {
	cases := []struct {
		name string
		out  agentlink.FixOutcome
		err  error
		want error
		text string
	}{
		{"done", agentlink.FixOutcome{Done: true}, nil, nil, ""},
		{"windows docker desktop", agentlink.FixOutcome{NotSupported: true, Reason: "Docker Desktop cannot be started from a service"}, nil, fixes.ErrNotSupported, "Docker Desktop cannot be started from a service"},
		{"old agent", agentlink.FixOutcome{}, agentlink.ErrAgentCannotFixEngine, fixes.ErrNotSupported, ""},
		{"old peer", agentlink.FixOutcome{}, agentlink.ErrAgentCannotBePeer, fixes.ErrNotSupported, ""},
		{"failed with a reason", agentlink.FixOutcome{Reason: "starting Docker failed"}, nil, nil, "starting Docker failed"},
		{"failed without a reason", agentlink.FixOutcome{}, nil, nil, "could not"},
		{"offline", agentlink.FixOutcome{}, errors.New("the machine's agent is not connected"), nil, "not connected"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			err := outcome(c.out, c.err)
			switch {
			case c.want != nil && !errors.Is(err, c.want):
				t.Fatalf("%v", err)
			case c.want != nil && c.text != "" && fixes.NotSupportedReason(err) != c.text:
				t.Fatalf("reason dropped: %v", err)
			case c.want == nil && c.text == "" && err != nil:
				t.Fatalf("%v", err)
			case c.want == nil && c.text != "" && (err == nil || !strings.Contains(err.Error(), c.text)):
				t.Fatalf("%v", err)
			}
		})
	}
}

// The Fix it buttons show: with an agent link the backend supports the three actions.
func TestFixItButtonsShowWithAnAgentLink(t *testing.T) {
	with := fixBackend{agentActions: &agentFixes{}}
	without := fixBackend{}
	for _, id := range []string{fixes.StartEngine, fixes.CleanDisk, fixes.ReconnectViaPeer} {
		if !with.Supports(id) || without.Supports(id) {
			t.Errorf("%s: with=%v without=%v", id, with.Supports(id), without.Supports(id))
		}
	}
}

// CRSP719: the Container DNS fix goes to the agent, is refused for an old agent, and shows its button only when the agent has it.
func TestContainerDNSFix(t *testing.T) {
	l := &fakeFixLink{out: agentlink.FixOutcome{Done: true}}
	a := &agentFixes{link: l}
	if err := a.FixContainerDNS(context.Background(), "me", "pc"); err != nil || len(l.calls) != 1 || l.calls[0] != "dns pc" {
		t.Fatalf("%v %v", err, l.calls)
	}
	l.out, l.err = agentlink.FixOutcome{}, agentlink.ErrAgentCannotFixDNS
	if err := a.FixContainerDNS(context.Background(), "me", "pc"); !errors.Is(err, fixes.ErrNotSupported) {
		t.Fatalf("old agent: %v", err)
	}
	l.err, l.out = nil, agentlink.FixOutcome{Reason: "a job is running in crsp-persistent-pool; nothing was stopped"}
	if err := a.FixContainerDNS(context.Background(), "me", "pc"); err == nil || !strings.Contains(err.Error(), "nothing was stopped") {
		t.Fatalf("a busy pool must say so: %v", err)
	}
	with := fixBackend{agentActions: a}
	f := doctor.Finding{Subject: doctor.Subject{Kind: "machine", ID: "pc"}}
	if !with.CanFix(fixes.FixContainerDNS, f) || (fixBackend{}).Supports(fixes.FixContainerDNS) {
		t.Fatal("the button needs an agent link")
	}
	l.noDNS = true
	if with.CanFix(fixes.FixContainerDNS, f) {
		t.Fatal("an agent without the fix gets no button")
	}
}

// CRSP832: the restart of the runner services in an old limit goes through the agent link, claims the machine,
// and the button shows only for an agent that understands it.
func TestRestartRunnerServicesFix(t *testing.T) {
	l := &fakeFixLink{out: agentlink.FixOutcome{Done: true}}
	a := &agentFixes{link: l}
	if err := a.RestartRunnerServices(context.Background(), "me", "pc"); err != nil || len(l.calls) != 1 || l.calls[0] != "services pc" {
		t.Fatalf("%v %v", err, l.calls)
	}
	l.out, l.err = agentlink.FixOutcome{}, agentlink.ErrAgentCannotRestartServices
	if err := a.RestartRunnerServices(context.Background(), "me", "pc"); !errors.Is(err, fixes.ErrNotSupported) {
		t.Fatalf("old agent: %v", err)
	}
	l.err, l.out = nil, agentlink.FixOutcome{Reason: "svc left alone: a job is running on it"}
	if err := a.RestartRunnerServices(context.Background(), "me", "pc"); err == nil || !strings.Contains(err.Error(), "a job is running") {
		t.Fatalf("a busy service must say so: %v", err)
	}
	with := fixBackend{agentActions: a}
	f := doctor.Finding{Subject: doctor.Subject{Kind: "machine", ID: "pc"}}
	if !with.CanFix(fixes.RestartRunnerServices, f) || (fixBackend{}).Supports(fixes.RestartRunnerServices) {
		t.Fatal("the button needs an agent link")
	}
	l.noSvc = true
	if with.CanFix(fixes.RestartRunnerServices, f) {
		t.Fatal("an agent without the fix gets no button")
	}
}

// CRSP838: the result of each service goes to the person behind "Details"; a service left alone is not a plain failure.
func TestRestartRunnerServicesReportsEachService(t *testing.T) {
	l := &fakeFixLink{out: agentlink.FixOutcome{Done: true, Reason: "svc-a started again; svc-b started again"}}
	a := &agentFixes{link: l}
	var note fixes.DoneNote
	err := a.RestartRunnerServices(context.Background(), "me", "pc")
	if !errors.As(err, &note) || !strings.Contains(note.Text, "2 runner services started again") || !strings.Contains(note.Text, "Details: svc-a started again; svc-b") {
		t.Fatalf("%v", err)
	}
	l.out = agentlink.FixOutcome{Reason: "svc-a left alone: a job is running on it"}
	err = a.RestartRunnerServices(context.Background(), "me", "pc")
	if err == nil || errors.As(err, &note) || !strings.Contains(err.Error(), "waits") || !strings.Contains(err.Error(), "a job is running") {
		t.Fatalf("%v", err)
	}
}

// CRSP909: a machine held past the time of its fix is stale and is taken over; a refusal names the fix and since when.
func TestAgentHoldEndsAtItsTimeAndTheRefusalNamesTheFix(t *testing.T) {
	now := time.Now()
	a := &agentFixes{link: &fakeFixLink{}, machines: fakeFixMachines{[]machines.Machine{{ID: "m", Name: "GameRoomPC"}}}, now: func() time.Time { return now }}
	if _, err := a.claim(fixes.FixContainerDNS, "m"); err != nil {
		t.Fatal(err)
	}
	now = now.Add(3 * time.Minute)
	_, err := a.claim(fixes.StartEngine, "m")
	if !errors.Is(err, fixes.ErrBusy) {
		t.Fatalf("held: %v", err)
	}
	for _, want := range []string{"GameRoomPC", "Fix container DNS", "3 minutes ago"} {
		if !strings.Contains(err.Error(), want) {
			t.Fatalf("the refusal must name %q: %q", want, err.Error())
		}
	}
	now = now.Add(agentlink.FixContainerDNSTimeout + 2*time.Minute)
	if _, err := a.claim(fixes.StartEngine, "m"); err != nil {
		t.Fatalf("a stale hold is taken over: %v", err)
	}
}
