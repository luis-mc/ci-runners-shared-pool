package api

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// proposalRunners records each add and makes the runners exist, as the real service does once an add is applied.
type proposalRunners struct {
	*fakeRunners
	adds []runners.AddRequest
}

func (p *proposalRunners) PlanAdd(ctx context.Context, req runners.AddRequest, actor string) (runners.Plan, error) {
	p.adds = append(p.adds, req)
	for i := 0; i < req.Count; i++ {
		id := fmt.Sprintf("r%d", len(p.recs)+1)
		p.recs[id] = runners.Record{ID: id, MachineID: req.MachineID, OS: req.OS, Kind: req.Kind, SizeClass: runners.SizeClass(req.Size), State: "ready"}
	}
	return p.fakeRunners.PlanAdd(ctx, req, actor)
}

func proposalView() machines.View {
	v := turnOnView("srv", "linuxsrv", "linux", 16, 64, false)
	v.Backends = []machines.BackendView{
		{Backend: machines.Backend{Name: "docker", Present: true, Usable: true}, Allowed: true},
		{Backend: machines.Backend{Name: "kvm", Present: true, Usable: true}, Allowed: true},
	}
	return v
}

func proposalHarness(t *testing.T) (*harness, *proposalRunners, *runners.TurnOnState, cookies, map[string]string) {
	t.Helper()
	h, rs, state, owner, hdr, _ := proposalHarnessViews(t)
	return h, rs, state, owner, hdr
}

func proposalHarnessViews(t *testing.T) (*harness, *proposalRunners, *runners.TurnOnState, cookies, map[string]string, []machines.View) {
	t.Helper()
	views := []machines.View{proposalView(), turnOnView("win", "winpc", "windows", 8, 16, false)}
	state := &runners.TurnOnState{}
	rs := &proposalRunners{fakeRunners: &fakeRunners{recs: map[string]runners.Record{}}}
	h := newHarnessWith(t, nil, func(_ *repos.Config, o *Options) {
		o.TurnOn = state
		o.Runners = rs
		o.Machines = turnOnMachinesFake{views: views}
	})
	owner, csrf := h.setup(1, "alice")
	return h, rs, state, owner, map[string]string{"X-CSRF-Token": csrf}, views
}

func decodeProposal(t *testing.T, status int, b []byte) gen.RunnerProposal {
	t.Helper()
	if status != 200 {
		t.Fatalf("status %d: %s", status, b)
	}
	var p gen.RunnerProposal
	if err := json.Unmarshal(b, &p); err != nil {
		t.Fatal(err)
	}
	return p
}

func proposalLine(t *testing.T, p gen.RunnerProposal, id string) gen.RunnerProposalLine {
	t.Helper()
	for _, l := range p.Lines {
		if string(l.Id) == id {
			return l
		}
	}
	t.Fatalf("no line %s", id)
	return gen.RunnerProposalLine{}
}

// LOOK468 (D821, D822): pending -> make -> approved; nothing is made before the person approves.
func TestRunnerProposalPendingMakeApproved(t *testing.T) {
	h, rs, state, owner, hdr := proposalHarness(t)
	res, b := h.do("GET", "/api/v1/machines/srv/runner-proposal", nil, owner, nil)
	p := decodeProposal(t, res.StatusCode, b)
	if p.State != "pending" || p.MachineName != "linuxsrv" || p.SharePct != 60 || p.Budget.Cpus != 10 || len(rs.adds) != 0 {
		t.Fatalf("pending: %+v adds %v", p, rs.adds)
	}
	if l := proposalLine(t, p, "windows-vm"); !l.Available || l.Suggested.Count != 2 || l.Made.Count != 0 {
		t.Errorf("windows vm: %+v", l)
	}
	body := json.RawMessage(`{"lines":{"windows-vm":{"count":2,"size":"large"},"linux-container":{"count":3,"size":"small"},"linux-host":{"count":0,"size":"medium"},"macos-tart":{"count":0,"size":"medium"}}}`)
	res, b = h.do("POST", "/api/v1/machines/srv/runner-proposal/make", body, owner, hdr)
	p = decodeProposal(t, res.StatusCode, b)
	if p.State != "approved" {
		t.Fatalf("approved: %+v", p)
	}
	if len(rs.adds) != 1 || rs.adds[0].OS != "windows" || rs.adds[0].Kind != "ephemeral" || rs.adds[0].Count != 2 || rs.adds[0].Size != "large" || rs.adds[0].MachineID != "srv" {
		t.Errorf("adds: %+v", rs.adds)
	}
	if rs.lastActor != "alice" || len(rs.started) != 1 {
		t.Errorf("applied by %q steps %v", rs.lastActor, rs.started)
	}
	if l := proposalLine(t, p, "windows-vm"); l.Made.Count != 2 || l.Made.Size != "large" {
		t.Errorf("windows vm made: %+v", l)
	}
	if l := proposalLine(t, p, "linux-container"); l.Made.Count != 3 || l.Made.Size != "small" {
		t.Errorf("containers made: %+v", l)
	}
	if on, _ := state.LinuxContainers(context.Background()); !on["srv"] {
		t.Errorf("containers switch: %v", on)
	}
	// Asking for the same again adds nothing; a bigger count adds the difference.
	res, b = h.do("POST", "/api/v1/machines/srv/runner-proposal/make", json.RawMessage(`{"lines":{"windows-vm":{"count":3,"size":"large"}}}`), owner, hdr)
	decodeProposal(t, res.StatusCode, b)
	if len(rs.adds) != 2 || rs.adds[1].Count != 1 {
		t.Errorf("second make: %+v", rs.adds)
	}
	// Zero containers turns the switch off.
	res, b = h.do("POST", "/api/v1/machines/srv/runner-proposal/make", json.RawMessage(`{"lines":{"linux-container":{"count":0,"size":"small"}}}`), owner, hdr)
	p = decodeProposal(t, res.StatusCode, b)
	if on, _ := state.LinuxContainers(context.Background()); on["srv"] || proposalLine(t, p, "linux-container").Made.Count != 0 {
		t.Errorf("containers off: %v %+v", on, p)
	}
}

func TestRunnerProposalKeepAsIs(t *testing.T) {
	h, _, _, owner, hdr, views := proposalHarnessViews(t)
	h.do("POST", "/api/v1/machines/srv/runner-proposal/make", json.RawMessage(`{"lines":{"windows-vm":{"count":2,"size":"medium"}}}`), owner, hdr)
	// The share moves from 60 to 100: crsp suggests another container and a third Windows VM and asks again; it changes nothing by itself.
	views[0].Settings.BudgetCPUPct = 100
	res, b := h.do("GET", "/api/v1/machines/srv/runner-proposal", nil, owner, nil)
	p := decodeProposal(t, res.StatusCode, b)
	if p.Difference == nil || len(p.Difference.Ids) != 2 || p.Difference.Ids[1] != "windows-vm" || proposalLine(t, p, "windows-vm").Made.Count != 2 {
		t.Fatalf("difference: %+v", p)
	}
	if !strings.Contains(p.Difference.Text[1], "1 more Windows VM because the share went from 60% to 100%") {
		t.Errorf("text: %v", p.Difference.Text)
	}
	// Keep as is: the share answered at is remembered, and the difference goes.
	res, b = h.do("POST", "/api/v1/machines/srv/runner-proposal/keep", nil, owner, hdr)
	if p = decodeProposal(t, res.StatusCode, b); p.Difference != nil || p.State != "approved" {
		t.Errorf("kept: %+v", p)
	}
	// The share moves again: asked again.
	views[0].Settings.BudgetCPUPct = 30
	res, b = h.do("GET", "/api/v1/machines/srv/runner-proposal", nil, owner, nil)
	if p = decodeProposal(t, res.StatusCode, b); p.Difference == nil {
		t.Errorf("a new move asks again: %+v", p)
	}
}

func TestRunnerProposalRefusals(t *testing.T) {
	h, rs, _, owner, hdr := proposalHarness(t)
	post := func(body string) (int, string) {
		res, b := h.do("POST", "/api/v1/machines/srv/runner-proposal/make", json.RawMessage(body), owner, hdr)
		return res.StatusCode, string(b)
	}
	if st, _ := post(`{"lines":{"windows-vm":{"count":2,"size":"small"}}}`); st != 200 {
		t.Fatalf("setup: %d", st)
	}
	cases := []struct{ name, body, want string }{
		{"below made", `{"lines":{"windows-vm":{"count":1,"size":"small"}}}`, runners.ErrRemoveFromList},
		{"bad size", `{"lines":{"windows-vm":{"count":3,"size":"huge"}}}`, ""},
		{"over max", `{"lines":{"windows-vm":{"count":9,"size":"small"}}}`, "from 0 to 8"},
		{"negative", `{"lines":{"windows-vm":{"count":-1,"size":"small"}}}`, ""},
		{"unavailable", `{"lines":{"macos-tart":{"count":1,"size":"small"}}}`, "macOS runs only on Apple computers."},
		{"unknown line", `{"lines":{"nope":{"count":1,"size":"small"}}}`, "not a runner line"},
	}
	for _, c := range cases {
		before := len(rs.adds)
		st, body := post(c.body)
		if st != 400 || !strings.Contains(body, c.want) || !strings.Contains(body, `"bad_request"`) && c.want != "" {
			t.Errorf("%s: %d %s", c.name, st, body)
		}
		if len(rs.adds) != before {
			t.Errorf("%s: a refused make added runners", c.name)
		}
	}
	// A line that cannot exist is ignored when its count is 0.
	if st, body := post(`{"lines":{"macos-tart":{"count":0,"size":"medium"}}}`); st != 200 {
		t.Errorf("unavailable at 0: %d %s", st, body)
	}
	// Nothing is removed: the runners made are still there.
	res, b := h.do("GET", "/api/v1/machines/srv/runner-proposal", nil, owner, nil)
	if p := decodeProposal(t, res.StatusCode, b); proposalLine(t, p, "windows-vm").Made.Count != 2 {
		t.Errorf("made: %+v", p)
	}
}

func TestRunnerProposalNeedsCSRFAndMachine(t *testing.T) {
	h, _, _, owner, hdr := proposalHarness(t)
	if res, _ := h.do("POST", "/api/v1/machines/srv/runner-proposal/keep", nil, owner, nil); res.StatusCode != 403 {
		t.Errorf("no CSRF token: %d", res.StatusCode)
	}
	for _, path := range []string{"/api/v1/machines/nope/runner-proposal"} {
		if res, _ := h.do("GET", path, nil, owner, nil); res.StatusCode != 404 {
			t.Errorf("GET %s: %d", path, res.StatusCode)
		}
	}
	for _, path := range []string{"/api/v1/machines/nope/runner-proposal/make", "/api/v1/machines/nope/runner-proposal/keep"} {
		if res, _ := h.do("POST", path, json.RawMessage(`{"lines":{}}`), owner, hdr); res.StatusCode != 404 {
			t.Errorf("POST %s: %d", path, res.StatusCode)
		}
	}
}

func TestRunnerProposalWindowsWithoutWSLAndKeep(t *testing.T) {
	h, _, _, owner, hdr := proposalHarness(t)
	res, b := h.do("GET", "/api/v1/machines/win/runner-proposal", nil, owner, nil)
	p := decodeProposal(t, res.StatusCode, b)
	l := proposalLine(t, p, "linux-container")
	if l.Available || l.Fix == nil || l.Fix.To != "/pool/machines/win/ready" {
		t.Errorf("linux greyed: %+v", l)
	}
	// Keep as is on a pending machine keeps it pending and shows no difference.
	res, b = h.do("POST", "/api/v1/machines/win/runner-proposal/keep", nil, owner, hdr)
	if p = decodeProposal(t, res.StatusCode, b); p.State != "pending" || p.Difference != nil {
		t.Errorf("keep: %+v", p)
	}
}

func TestRunnerProposalOff(t *testing.T) {
	h := newHarnessWith(t, nil, func(_ *repos.Config, o *Options) {
		o.Machines = turnOnMachinesFake{views: []machines.View{proposalView()}}
	})
	owner, csrf := h.setup(1, "alice")
	hdr := map[string]string{"X-CSRF-Token": csrf}
	if res, _ := h.do("GET", "/api/v1/machines/srv/runner-proposal", nil, owner, nil); res.StatusCode != 501 {
		t.Errorf("GET without TurnOn: %d", res.StatusCode)
	}
	for _, op := range []string{"make", "keep"} {
		if res, _ := h.do("POST", "/api/v1/machines/srv/runner-proposal/"+op, json.RawMessage(`{"lines":{}}`), owner, hdr); res.StatusCode != 501 {
			t.Errorf("%s without TurnOn: %d", op, res.StatusCode)
		}
	}
}
