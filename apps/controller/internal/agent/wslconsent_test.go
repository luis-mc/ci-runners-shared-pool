package agent_test

import (
	"errors"
	"io"
	"log/slog"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/power"
)

// fakeWSLExe answers wsl.exe and docker: no real WSL, no real container.
type fakeWSLExe struct {
	agent.Sys
	names    string
	jobs     string
	memKB    string
	procs    string
	dockerUp bool
}

func (f *fakeWSLExe) Run(argv []string) (load.Result, bool) {
	switch strings.Join(argv[:2], " ") {
	case "docker ps":
		return load.Result{Out: f.names}, true
	case "docker exec":
		return load.Result{Out: f.jobs}, true
	case "docker version":
		if !f.dockerUp {
			return load.Result{Code: 1}, true
		}
		return load.Result{Out: "28"}, true
	}
	if argv[len(argv)-1] == "nproc" {
		return load.Result{Out: f.procs}, true
	}
	return load.Result{Out: "MemTotal: " + f.memKB + " kB\nMemAvailable: 100 kB\n"}, true
}

type consent struct {
	t    *testing.T
	os   *fakeWSLOS
	exe  *fakeWSLExe
	gate *agent.Gate
	k    *agent.WSLKeeper
	now  time.Time
	set  machines.Settings
}

const oldCap = "# mine\n[wsl2]\nmemory=8GB\nswap=0\n"

// newConsent is a 64 GiB, 16 processor PC with an 8 GiB cap and a 12 GiB peak:
// the formula proposes 15 GiB.
func newConsent(t *testing.T) *consent {
	c := &consent{t: t, os: newFakeWSL(sp(oldCap)), now: time.Date(2027, 1, 2, 0, 0, 0, 0, time.UTC),
		exe: &fakeWSLExe{memKB: "15700000", procs: "9", dockerUp: true, names: "crsp-pool-a-b\npostgres\n"}}
	sm := load.NewSampler(&fakeSys{linuxBox()})
	sm.Sample()
	c.gate = agent.NewGate(sm)
	c.gate.SetPower(power.Static{})
	c.set = machines.DefaultSettings()
	c.gate.SetSettings(c.set, machines.StateActive)
	stats := func(peak int64) load.HostUseStats {
		return load.HostUseStats{Ready: true, P95Bytes: 10 << 30, PeakBytes: peak}
	}
	c.k = &agent.WSLKeeper{OS: c.os, Gate: c.gate, Sys: c.exe, Log: slog.New(slog.NewTextHandler(io.Discard, nil)),
		Path: filepath.Join(t.TempDir(), "wslcap.json"), Now: func() time.Time { return c.now },
		Facts: func() agent.WSLFacts {
			return agent.WSLFacts{TotalBytes: 64 << 30, LogicalCPUs: 16, Host: stats(0), WSL: stats(12 << 30)}
		}}
	return c
}

func (c *consent) step() *agentv1.WslCapReport { return c.k.Step(c.set, nil, true) }

// proposed runs the day a new figure has to hold.
func (c *consent) proposed() *agentv1.WslCapProposal {
	c.t.Helper()
	if p := c.step().GetProposal(); p != nil {
		c.t.Fatalf("proposed before it held a day: %+v", p)
	}
	c.now = c.now.Add(24 * time.Hour)
	p := c.step().GetProposal()
	if p == nil {
		c.t.Fatal("no proposal after a day")
	}
	return p
}

func (c *consent) approve(p *agentv1.WslCapProposal) {
	c.set.WSLApproval = &machines.WSLApproval{ID: "a1", ProposalID: p.ProposalId, MemoryGiB: int(p.MemoryGib),
		Processors: int(p.Processors), Reclaim: p.Reclaim, Expires: c.now.Add(time.Hour), ApprovedBy: "owner"}
}

func (c *consent) untouched() {
	c.t.Helper()
	if c.os.writes+c.os.shutdowns != 0 || *c.os.file != oldCap {
		c.t.Fatalf("writes=%d shutdowns=%d file=%q", c.os.writes, c.os.shutdowns, *c.os.file)
	}
}

func TestWSLConsentNothingWithoutApproval(t *testing.T) {
	c := newConsent(t)
	p := c.proposed()
	if p.MemoryGib != 15 || p.CurrentMemoryGib != 8 || p.Reclaim != "gradual" || !slices.Equal(p.Containers, []string{"postgres"}) {
		t.Fatalf("proposal = %+v", p)
	}
	c.now = c.now.Add(240 * time.Hour)
	if r := c.step(); r.State != machines.WSLCapProposed {
		t.Fatalf("state = %s", r.State)
	}
	c.untouched()
}

func TestWSLConsentOldAndChangedApproval(t *testing.T) {
	for name, change := range map[string]func(*consent){
		"expired":        func(c *consent) { c.now = c.now.Add(2 * time.Hour) },
		"other proposal": func(c *consent) { c.set.WSLApproval.ProposalID = "x" },
		"other memory":   func(c *consent) { c.set.WSLApproval.MemoryGiB++ },
		"file edited": func(c *consent) {
			c.os.file = sp("[wsl2]\nmemory=4GB\n")
		},
	} {
		c := newConsent(t)
		c.approve(c.proposed())
		change(c)
		c.step()
		if c.os.writes+c.os.shutdowns != 0 {
			t.Errorf("%s: writes=%d shutdowns=%d", name, c.os.writes, c.os.shutdowns)
		}
	}
}

func TestWSLConsentAppliesOnceAndReadsBack(t *testing.T) {
	c := newConsent(t)
	c.approve(c.proposed())
	c.exe.dockerUp = false
	if r := c.step(); r.State != machines.WSLCapRestarting || r.DesiredMemoryGib != 15 {
		t.Fatalf("state = %s %s", r.State, r.Detail)
	}
	want := "# mine\n[wsl2]\nmemory=15GB\nswap=0\nprocessors=9\n\n[experimental]\nautoMemoryReclaim=gradual\n"
	if *c.os.file != want || c.os.shutdowns != 1 {
		t.Fatalf("shutdowns=%d file=%q", c.os.shutdowns, *c.os.file)
	}
	if d := c.gate.Start("j", machines.JobRef{}, "container"); d.Go || !slices.Contains(d.Reasons, "wsl_restart") {
		t.Fatalf("a job started during the restart: %+v", d)
	}
	c.exe.dockerUp = true
	if r := c.step(); r.State == machines.WSLCapRestarting || r.State == machines.WSLCapFailed {
		t.Fatalf("state = %s %s", r.State, r.Detail)
	}
	if d := c.gate.Start("j", machines.JobRef{}, "container"); slices.Contains(d.Reasons, "wsl_restart") {
		t.Fatalf("still held: %+v", d)
	}
	c.gate.Finish("j")
	c.os.file = sp(oldCap) // the owner undoes it by hand: the used approval does nothing
	c.step()
	if c.os.shutdowns != 1 {
		t.Fatalf("shutdowns = %d", c.os.shutdowns)
	}
}

func TestWSLConsentWaitsForIdle(t *testing.T) {
	for name, busy := range map[string]func(*consent){
		"session":        func(c *consent) { c.os.session = true },
		"linux job":      func(c *consent) { c.os.jobs = 1 },
		"runner folder":  func(c *consent) { c.exe.jobs = "job-1" },
		"job containers": func(c *consent) { c.exe.names = "crsp-job-x\n" },
		"gate job": func(c *consent) {
			c.gate.Start("j", machines.JobRef{}, c.set.AllowedBackends[0])
		},
	} {
		c := newConsent(t)
		c.approve(c.proposed())
		busy(c)
		if name == "gate job" && c.gate.SlotsUsed() != 1 {
			t.Fatal("the gate job did not start")
		}
		if r := c.step(); r.State != machines.WSLCapApprovedWaiting {
			t.Errorf("%s: state = %s %s", name, r.State, r.Detail)
		}
		c.untouched()
	}
}

// A job that arrives between the write and the restart stops the restart, and
// the file goes back.
func TestWSLConsentLastMomentJob(t *testing.T) {
	c := newConsent(t)
	c.approve(c.proposed())
	c.k.OS = arriving{c.os, c}
	if r := c.step(); r.State != machines.WSLCapApprovedWaiting {
		t.Fatalf("state = %s %s", r.State, r.Detail)
	}
	if c.os.shutdowns != 0 || *c.os.file != oldCap {
		t.Fatalf("shutdowns=%d file=%q", c.os.shutdowns, *c.os.file)
	}
}

type arriving struct {
	*fakeWSLOS
	c *consent
}

func (a arriving) WriteConfig(text string) error {
	if strings.Contains(text, "15GB") {
		a.c.gate.Start("late", machines.JobRef{}, a.c.set.AllowedBackends[0])
	}
	return a.fakeWSLOS.WriteConfig(text)
}

func TestWSLConsentFailures(t *testing.T) {
	for name, tc := range map[string]struct {
		fail func(*consent)
		wait time.Duration
	}{
		"write fails":      {fail: func(c *consent) { c.os.writeErr, c.os.partialOnWriteFailure = errors.New("disk full"), true }},
		"restart fails":    {fail: func(c *consent) { c.os.shutdownErr = errors.New("denied") }},
		"never comes back": {fail: func(c *consent) { c.exe.memKB = "8000000" }, wait: 11 * time.Minute},
	} {
		c := newConsent(t)
		c.approve(c.proposed())
		tc.fail(c)
		r := c.step()
		if tc.wait > 0 {
			c.now = c.now.Add(tc.wait)
			r = c.step()
		}
		if r.State != machines.WSLCapFailed || *c.os.file != oldCap {
			t.Errorf("%s: state=%s detail=%s file=%q", name, r.State, r.Detail, *c.os.file)
		}
		c.step()
		if c.os.shutdowns > 1 {
			t.Errorf("%s: tried again", name)
		}
	}
}

func TestMergeWSLReclaim(t *testing.T) {
	got := agent.MergeWSLReclaim("[experimental]\r\nsparseVhd=true\r\n", "gradual")
	if got != "[experimental]\r\nsparseVhd=true\r\nautoMemoryReclaim=gradual\r\n" && got != "[experimental]\r\nsparseVhd=true\r\nautoMemoryReclaim=gradual" {
		t.Fatalf("%q", got)
	}
	if v := agent.WSLReclaim("[experimental]\nautomemoryreclaim = dropCache # x\n"); v != "dropCache" {
		t.Fatalf("%q", v)
	}
}
