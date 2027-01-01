package api

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// proposalRunners records each add and makes the runners exist, as the real service does once an add is applied.
type proposalRunners struct {
	*fakeRunners
	adds    []runners.AddRequest
	removes []string
}

// BeginRemove records the runner and drops it when the removal finishes, as the real drain does.
func (p *proposalRunners) BeginRemove(ctx context.Context, id string, confirm bool, actor string) (runners.Record, func(context.Context) error, error) {
	r, _, err := p.fakeRunners.BeginRemove(ctx, id, confirm, actor)
	if err != nil {
		return r, nil, err
	}
	return r, func(context.Context) error { p.removes = append(p.removes, id); delete(p.recs, id); return nil }, nil
}

func (p *proposalRunners) PlanAdd(ctx context.Context, req runners.AddRequest, actor string) (runners.Plan, error) {
	p.adds = append(p.adds, req)
	for i := 0; i < req.Count; i++ {
		id := fmt.Sprintf("r%d", len(p.recs)+1)
		p.recs[id] = runners.Record{ID: id, MachineID: req.MachineID, OS: req.OS, Kind: req.Kind, SizeClass: runners.SizeClass(req.Size), State: "ready",
			CreatedAt: time.Unix(int64(1000+len(p.recs)), 0)}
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

// LOOK468 (D821, D822), LOOK470 (D823): pending -> make -> approved; nothing is made before the person approves. LOOK508: every line,
// per-job or persistent, is a count of runners (a per-job line: how many may run at once).
func TestRunnerProposalPendingMakeApproved(t *testing.T) {
	runners.WindowsVMBackendBuilt = true
	t.Cleanup(func() { runners.WindowsVMBackendBuilt = false })
	h, rs, state, owner, hdr := proposalHarness(t)
	res, b := h.do("GET", "/api/v1/machines/srv/runner-proposal", nil, owner, nil)
	p := decodeProposal(t, res.StatusCode, b)
	if p.State != "pending" || p.MachineName != "linuxsrv" || p.SharePct != 60 || p.Budget.Cpus != 10 || len(rs.adds) != 0 {
		t.Fatalf("pending: %+v adds %v", p, rs.adds)
	}
	if l := proposalLine(t, p, "windows-vm"); !l.Available || l.Suggested.Count != 2 || l.Made.Count != 0 || l.Made.Cap == nil || *l.Made.Cap != "" {
		t.Errorf("windows vm: %+v", l)
	}
	if p.Learned == nil || len(p.Learned.Classes) != 3 || p.Learned.Typical.Linux == nil || p.Learned.Typical.Linux.Cpus != 2 || p.Learned.Typical.Macos != nil {
		t.Errorf("learned sizes: %+v", p.Learned)
	}
	body := json.RawMessage(`{"lines":{"windows-vm":{"count":2,"size":"medium","cap":"large"},"linux-container":{"count":5,"size":"medium","cap":"small"},"linux-host":{"count":0,"size":"medium"},"macos-tart":{"count":0,"size":"medium"}}}`)
	res, b = h.do("POST", "/api/v1/machines/srv/runner-proposal/make", body, owner, hdr)
	p = decodeProposal(t, res.StatusCode, b)
	if p.State != "approved" {
		t.Fatalf("approved: %+v", p)
	}
	// Windows jobs need 4 CPUs and 8 GB: the share (10 CPUs, 54 GB) holds 2 at once.
	if len(rs.adds) != 1 || rs.adds[0].OS != "windows" || rs.adds[0].Kind != "ephemeral" || rs.adds[0].Count != 2 || rs.adds[0].Size != "large" || rs.adds[0].MachineID != "srv" {
		t.Errorf("adds: %+v", rs.adds)
	}
	if rs.lastActor != "alice" || len(rs.started) != 1 {
		t.Errorf("applied by %q steps %v", rs.lastActor, rs.started)
	}
	if l := proposalLine(t, p, "windows-vm"); l.Made.Count != 2 || *l.Made.Cap != "large" {
		t.Errorf("windows vm made: %+v", l)
	}
	if l := proposalLine(t, p, "linux-container"); l.Made.Count != 5 || *l.Made.Cap != "small" {
		t.Errorf("containers made: %+v", l)
	}
	if on, _ := state.LinuxContainers(context.Background()); !on["srv"] {
		t.Errorf("containers switch: %v", on)
	}
	if st, _ := state.RunnerProposal(context.Background(), "srv"); st.Containers != 0 || st.Linux == nil || !st.Linux.Enabled || st.Linux.MaxAtOnce != nil || st.Caps["linux-container"] != "small" {
		t.Errorf("state: %+v", st)
	}
	// Asking for the same again adds nothing.
	res, b = h.do("POST", "/api/v1/machines/srv/runner-proposal/make", json.RawMessage(`{"lines":{"windows-vm":{"count":2,"size":"medium","cap":"large"}}}`), owner, hdr)
	decodeProposal(t, res.StatusCode, b)
	if len(rs.adds) != 1 || len(rs.removes) != 0 {
		t.Errorf("same again: adds %+v removes %v", rs.adds, rs.removes)
	}
	// A persistent line adds the difference, and a lower count removes the newest runners (D823).
	res, b = h.do("POST", "/api/v1/machines/srv/runner-proposal/make", json.RawMessage(`{"lines":{"linux-host":{"count":3,"size":"small"}}}`), owner, hdr)
	if p = decodeProposal(t, res.StatusCode, b); proposalLine(t, p, "linux-host").Made.Count != 3 || len(rs.adds) != 2 || rs.adds[1].Count != 3 || rs.adds[1].Kind != "persistent" {
		t.Errorf("persistent add: %+v %+v", rs.adds, proposalLine(t, p, "linux-host"))
	}
	res, b = h.do("POST", "/api/v1/machines/srv/runner-proposal/make", json.RawMessage(`{"lines":{"linux-host":{"count":1,"size":"small"}}}`), owner, hdr)
	if p = decodeProposal(t, res.StatusCode, b); proposalLine(t, p, "linux-host").Made.Count != 1 || len(rs.removes) != 2 {
		t.Errorf("remove two: removes %v %+v", rs.removes, proposalLine(t, p, "linux-host"))
	}
	if rs.removes[0] != "r5" || rs.removes[1] != "r4" {
		t.Errorf("the newest go first: %v", rs.removes)
	}
	// Off removes every Windows VM and turns the Linux containers off, and the limit goes with them.
	res, b = h.do("POST", "/api/v1/machines/srv/runner-proposal/make", json.RawMessage(`{"lines":{"linux-container":{"count":0,"size":"medium"},"windows-vm":{"count":0,"size":"medium"}}}`), owner, hdr)
	p = decodeProposal(t, res.StatusCode, b)
	if on, _ := state.LinuxContainers(context.Background()); on["srv"] || proposalLine(t, p, "linux-container").Made.Count != 0 || proposalLine(t, p, "windows-vm").Made.Count != 0 || len(rs.removes) != 4 {
		t.Errorf("off: %v %v %+v", on, rs.removes, p)
	}
	if st, _ := state.RunnerProposal(context.Background(), "srv"); st.Containers != 0 || st.Caps["linux-container"] != "" {
		t.Errorf("state after off: %+v", st)
	}
}

func TestRunnerProposalKeepAsIs(t *testing.T) {
	h, _, _, owner, hdr, views := proposalHarnessViews(t)
	views[0].Backends = nil // no container engine: Linux jobs run on persistent runners, which the share scales
	h.do("POST", "/api/v1/machines/srv/runner-proposal/make", json.RawMessage(`{"lines":{"linux-host":{"count":1,"size":"small"}}}`), owner, hdr)
	// The share moves from 60 to 100: crsp suggests more Linux host runners and asks again; it changes nothing by itself.
	views[0].Settings.BudgetCPUPct = 100
	res, b := h.do("GET", "/api/v1/machines/srv/runner-proposal", nil, owner, nil)
	p := decodeProposal(t, res.StatusCode, b)
	if p.Difference == nil || len(p.Difference.Ids) != 1 || p.Difference.Ids[0] != "linux-host" || proposalLine(t, p, "linux-host").Made.Count != 1 {
		t.Fatalf("difference: %+v", p)
	}
	if !strings.Contains(p.Difference.Text[0], "3 more Linux runners because the share went from 60% to 100%") {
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
	runners.WindowsVMBackendBuilt = true
	t.Cleanup(func() { runners.WindowsVMBackendBuilt = false })
	h, rs, _, owner, hdr := proposalHarness(t)
	post := func(body string) (int, string) {
		res, b := h.do("POST", "/api/v1/machines/srv/runner-proposal/make", json.RawMessage(body), owner, hdr)
		return res.StatusCode, string(b)
	}
	if st, _ := post(`{"lines":{"windows-vm":{"count":1,"size":"small"}}}`); st != 200 {
		t.Fatalf("setup: %d", st)
	}
	cases := []struct{ name, body, want string }{
		{"bad size", `{"lines":{"windows-vm":{"count":1,"size":"huge"}}}`, ""},
		{"bad limit", `{"lines":{"windows-vm":{"count":1,"size":"small","cap":"huge"}}}`, "limit is one of"},
		{"over max", `{"lines":{"linux-host":{"count":9,"size":"small"}}}`, "from 0 to 4"},
		{"negative", `{"lines":{"linux-host":{"count":-1,"size":"small"}}}`, "from 0 to 4"},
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
	// Nothing is removed by a refused make: the runners made are still there.
	res, b := h.do("GET", "/api/v1/machines/srv/runner-proposal", nil, owner, nil)
	if p := decodeProposal(t, res.StatusCode, b); proposalLine(t, p, "windows-vm").Made.Count != 1 || len(rs.removes) != 0 {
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

// LOOK511 (CRSP859): the Linux container line carries at_once, the switch (enabled) and the limit (max_at_once); the old number is migrated.
func TestRunnerProposalLinuxContainersSwitch(t *testing.T) {
	h, _, state, owner, hdr, views := proposalHarnessViews(t)
	post := func(body string) (int, string) {
		res, b := h.do("POST", "/api/v1/machines/srv/runner-proposal/make", json.RawMessage(body), owner, hdr)
		return res.StatusCode, string(b)
	}
	get := func() gen.RunnerProposalLine {
		res, b := h.do("GET", "/api/v1/machines/srv/runner-proposal", nil, owner, nil)
		return proposalLine(t, decodeProposal(t, res.StatusCode, b), "linux-container")
	}
	// The share (10 CPUs, 54 GB) holds 5 typical Linux jobs; nothing is set yet, which reads as Off.
	l := get()
	if l.AtOnce == nil || *l.AtOnce != 5 || l.Made.Count != 0 || l.Made.Enabled == nil || *l.Made.Enabled || l.Suggested.Count != 5 {
		t.Fatalf("start: %+v", l)
	}
	// On with Automatic: enabled true, no limit.
	if st, body := post(`{"lines":{"linux-container":{"count":5,"size":"medium","enabled":true,"max_at_once":null}}}`); st != 200 {
		t.Fatalf("on: %d %s", st, body)
	}
	if l = get(); l.Made.Count != 5 || !*l.Made.Enabled || l.Made.MaxAtOnce != nil {
		t.Errorf("on automatic: %+v", l)
	}
	if st, _ := state.RunnerProposal(context.Background(), "srv"); st.Linux == nil || !st.Linux.Enabled || st.Linux.MaxAtOnce != nil || st.Containers != 0 {
		t.Errorf("saved rule: %+v", st)
	}
	// The share moves: Automatic follows it.
	views[0].Settings.BudgetCPUPct = 100
	if l = get(); *l.AtOnce != 8 || l.Made.Count != 8 {
		t.Errorf("automatic follows the share: %+v", l)
	}
	views[0].Settings.BudgetCPUPct = 60
	// Lowered: a limit of 2.
	if st, body := post(`{"lines":{"linux-container":{"count":2,"size":"medium","enabled":true,"max_at_once":2}}}`); st != 200 {
		t.Fatalf("lowered: %d %s", st, body)
	}
	if l = get(); l.Made.Count != 2 || l.Made.MaxAtOnce == nil || *l.Made.MaxAtOnce != 2 {
		t.Errorf("lowered: %+v", l)
	}
	// A limit of 0 is refused; Off is saved and the limit is not shown while Off.
	if st, body := post(`{"lines":{"linux-container":{"count":0,"size":"medium","enabled":true,"max_at_once":0}}}`); st != 400 || !strings.Contains(body, "Most jobs at once is from 1 to") {
		t.Errorf("limit 0: %d %s", st, body)
	}
	if st, _ := post(`{"lines":{"linux-container":{"count":0,"size":"medium","enabled":false}}}`); st != 200 {
		t.Fatal("off")
	}
	if l = get(); l.Made.Count != 0 || *l.Made.Enabled || l.Made.MaxAtOnce != nil {
		t.Errorf("off: %+v", l)
	}
	if on, _ := state.LinuxContainers(context.Background()); on["srv"] {
		t.Errorf("the switch the scheduler reads: %v", on)
	}
	// On is refused with the reason while the share holds no typical job.
	views[0].Settings.BudgetCPUPct = 5
	if l = get(); *l.AtOnce != 0 || l.Suggested.Count != 0 {
		t.Errorf("too small: %+v", l)
	}
	if st, body := post(`{"lines":{"linux-container":{"count":1,"size":"medium","enabled":true}}}`); st != 400 || !strings.Contains(body, "smaller than one typical Linux job") {
		t.Errorf("on while too small: %d %s", st, body)
	}
}

// LOOK511: a machine saved with the old number (containers: N) is read as the new rule: 0 is Off, N equal to what the share holds is
// Automatic, any other N is that limit.
func TestRunnerProposalLinuxOldNumberMigrates(t *testing.T) {
	h, _, state, owner, _, _ := proposalHarnessViews(t)
	ctx := context.Background()
	get := func() gen.RunnerProposalLine {
		res, b := h.do("GET", "/api/v1/machines/srv/runner-proposal", nil, owner, nil)
		return proposalLine(t, decodeProposal(t, res.StatusCode, b), "linux-container")
	}
	set := func(n int) {
		if err := state.SetRunnerProposal(ctx, "srv", "x", runners.ProposalState{Containers: n}); err != nil {
			t.Fatal(err)
		}
	}
	set(5) // what the 10 CPUs hold
	if l := get(); l.Made.Count != 5 || !*l.Made.Enabled || l.Made.MaxAtOnce != nil {
		t.Errorf("old 5 is On automatic: %+v", l)
	}
	set(3)
	if l := get(); l.Made.Count != 3 || l.Made.MaxAtOnce == nil || *l.Made.MaxAtOnce != 3 {
		t.Errorf("old 3 is On with the limit 3: %+v", l)
	}
	set(0)
	if l := get(); l.Made.Count != 0 || *l.Made.Enabled {
		t.Errorf("old 0 is Off: %+v", l)
	}
}
