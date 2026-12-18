package machines

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/vmcheck"
)

// fakeSetups is Get ready for the join tests: StartJoinSetup makes a setup in
// the phase the test sets.
type fakeSetups struct {
	mu      sync.Mutex
	phase   string
	started map[string]bool
	fail    error
}

func (f *fakeSetups) NewestSetup(_ context.Context, id string) (SetupStatus, bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if !f.started[id] {
		return SetupStatus{}, false
	}
	return SetupStatus{ID: "su_" + id, Phase: f.phase, Setting: f.phase == SetupFailed, Problem: "set it"}, true
}

func (f *fakeSetups) StartJoinSetup(_ context.Context, id string) (SetupStatus, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.fail != nil {
		return SetupStatus{}, f.fail
	}
	if f.started == nil {
		f.started = map[string]bool{}
	}
	f.started[id] = true
	return SetupStatus{ID: "su_" + id, Phase: f.phase}, nil
}

func (f *fakeSetups) set(phase string) {
	f.mu.Lock()
	f.phase = phase
	f.mu.Unlock()
}

func joinSvc(t *testing.T) (*Service, *MemRepo) {
	t.Helper()
	repo := NewMemRepo()
	s := New(Options{Repo: repo, ControllerAddress: "pool.lan", AgentPort: 8461, Fingerprint: "SHA256:pin", ConsoleURL: "https://pool.lan:8460/"})
	s.port.poll = 10 * time.Millisecond
	s.port.checks = vmcheck.NewChecks(s.checkProbes, 5*time.Millisecond, 150*time.Millisecond)
	return s, repo
}

// joinWithCode joins a machine with a fresh code the join tracks, as a link or an SSH sign-in does.
func joinWithCode(t *testing.T, s *Service, name string) string {
	t.Helper()
	ctx := context.Background()
	c, err := s.CreateJoinCode(ctx, "owner", 0)
	if err != nil {
		t.Fatal(err)
	}
	s.trackCode(c.JoinCode.ID, "link")
	res, err := s.Join(ctx, JoinInput{Code: c.Code, Facts: Facts{HostName: name, OS: "linux", Arch: "x64", Threads: 4, MemoryBytes: 8 << 30}})
	if err != nil {
		t.Fatal(err)
	}
	return res.MachineID
}

func setOnline(t *testing.T, repo *MemRepo, id string, usable bool) {
	t.Helper()
	m, err := repo.GetMachine(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	m.Online = true
	m.Backends = []Backend{{Name: "docker", Present: true, Usable: usable}}
	if err := repo.UpdateMachine(context.Background(), m); err != nil {
		t.Fatal(err)
	}
}

// waitJoin asks cond on a ticker until it holds, or fails the test after 3 seconds.
func waitJoin(t *testing.T, what string, cond func() bool) {
	t.Helper()
	tick := time.NewTicker(5 * time.Millisecond)
	defer tick.Stop()
	deadline := time.NewTimer(3 * time.Second)
	defer deadline.Stop()
	for !cond() {
		select {
		case <-tick.C:
		case <-deadline.C:
			t.Fatalf("timed out waiting for %s", what)
		}
	}
}

func waitState(t *testing.T, s *Service, repo *MemRepo, id string, want JoinState) JoinStatus {
	t.Helper()
	var st JoinStatus
	waitJoin(t, "join state "+string(want), func() bool {
		m, err := repo.GetMachine(context.Background(), id)
		if err != nil {
			t.Fatal(err)
		}
		st = s.JoinStatusOf(context.Background(), m)
		return st.State == want
	})
	return st
}

// TestBackgroundJoinMovesOnWithNoPageOpen: a machine that joins with a tracked code
// starts Get ready, waits on a restart as needs_you, then its Check runs and it is
// ready, while nothing reads it but the test (D807).
func TestBackgroundJoinMovesOnWithNoPageOpen(t *testing.T) {
	s, repo := joinSvc(t)
	su := &fakeSetups{phase: SetupInstalling}
	s.SetJoinSetups(su)
	id := joinWithCode(t, s, "office-pc")
	st := waitState(t, s, repo, id, JoinJoining)
	if !strings.Contains(st.Doing, "Waiting for the agent") {
		t.Fatalf("offline machine doing %q", st.Doing)
	}
	setOnline(t, repo, id, true)
	waitJoin(t, "the join to start Get ready", func() bool {
		_, ok := su.NewestSetup(context.Background(), id)
		return ok
	})
	su.set(SetupNeedsRestart)
	st = waitState(t, s, repo, id, JoinNeedsYou)
	if len(st.Needs) != 1 || st.Needs[0].Kind != NeedRestartNow || st.Needs[0].Action != NeedRestartNow || st.Needs[0].SetupID != "su_"+id {
		t.Fatalf("needs %+v", st.Needs)
	}
	su.set(SetupReady)
	waitState(t, s, repo, id, JoinReady)
	c, ok := s.joinChecks().Newest(id)
	if !ok || c.State != vmcheck.CheckPassed || len(c.Rows) != 2 || c.Rows[1].Detail != "docker" {
		t.Fatalf("check %+v", c)
	}
}

// TestProxmoxSettingNeedsCheckAgain: a failed Get ready on a setting outside crsp is
// needs_you proxmox_setting with the Check again button (D801).
func TestProxmoxSettingNeedsCheckAgain(t *testing.T) {
	s, repo := joinSvc(t)
	s.SetJoinSetups(&fakeSetups{phase: SetupFailed})
	id := joinWithCode(t, s, "lxc-debian")
	setOnline(t, repo, id, true)
	st := waitState(t, s, repo, id, JoinNeedsYou)
	if st.Needs[0].Kind != NeedProxmoxSetting || st.Needs[0].Action != NeedCheckAgain || st.Needs[0].Text != "set it" {
		t.Fatalf("needs %+v", st.Needs)
	}
}

// TestFailedCheckNeedsCheckAgainAndRetryPasses: a check whose machine cannot run jobs
// fails with a problem; Check again on the same id passes once it can.
func TestFailedCheckNeedsCheckAgainAndRetryPasses(t *testing.T) {
	s, repo := joinSvc(t)
	id := joinWithCode(t, s, "no-docker")
	setOnline(t, repo, id, false)
	st := waitState(t, s, repo, id, JoinNeedsYou)
	n := st.Needs[0]
	if n.Kind != NeedCheckAgain || n.CheckID == "" || !strings.Contains(n.Text, "Get ready") {
		t.Fatalf("needs %+v", st.Needs)
	}
	setOnline(t, repo, id, true)
	c, err := s.RetryJoinCheck(n.CheckID)
	if err != nil || c.State != vmcheck.CheckRunning || c.Attempt != 2 {
		t.Fatalf("retry %+v %v", c, err)
	}
	waitState(t, s, repo, id, JoinReady)
	if _, err := s.RetryJoinCheck("mc_nope"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("unknown check: %v", err)
	}
}

// TestUntrackedMachineIsReady: a machine this run never added reads ready.
func TestUntrackedMachineIsReady(t *testing.T) {
	s, _ := joinSvc(t)
	if st := s.JoinStatusOf(context.Background(), Machine{ID: "m_old", Name: "old"}); st.State != JoinReady || len(st.Needs) != 0 {
		t.Fatalf("%+v", st)
	}
}

// TestJoinLinkAndPage: a link has a short code on the console address, the public
// page names the machine and the controller and is opened by the code, and an
// unknown code is not found (D708).
func TestJoinLinkAndPage(t *testing.T) {
	s, _ := joinSvc(t)
	ctx := context.Background()
	if _, err := s.CreateJoinLink(ctx, "owner", "OFFICE-PC", "beos"); !errors.Is(err, ErrInvalid) {
		t.Fatalf("bad os: %v", err)
	}
	l, err := s.CreateJoinLink(ctx, "owner", "OFFICE-PC", "windows")
	if err != nil {
		t.Fatal(err)
	}
	if len(l.Code) != 7 || l.Code[3] != '-' || l.URL != "https://pool.lan:8460/add/"+l.Code || l.State != LinkWaiting || l.Progress != ProgressWaiting {
		t.Fatalf("link %+v", l)
	}
	p, err := s.JoinPage(ctx, strings.ToLower(l.Code))
	if err != nil || p.Name != "OFFICE-PC" || p.Expired || len(p.Installers) != 3 || p.Fingerprint != "SHA256:pin" {
		t.Fatalf("page %+v %v", p, err)
	}
	got, err := s.GetJoinLink(ctx, l.ID)
	if err != nil || got.State != LinkOpened {
		t.Fatalf("after open %+v %v", got, err)
	}
	if _, err := s.JoinPage(ctx, "ZZZ-ZZZ"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("unknown code: %v", err)
	}
	if _, err := s.GetJoinLink(ctx, "jl_nope"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("unknown link: %v", err)
	}
	plan, err := s.JoinPlanFor(ctx, "", "")
	if err != nil || plan.System != "Linux" || plan.Arch != "x64" || plan.RunnerTypes[0] != "Linux containers" || plan.Controller.Address != "pool.lan:8461" {
		t.Fatalf("plan %+v %v", plan, err)
	}
}

// TestRootRefusal: an SSH authentication failure as root has the reason
// root_password_refused; another user's failure has none (LOOK421 N12).
func TestRootRefusal(t *testing.T) {
	auth := errors.New("ssh: handshake failed: ssh: unable to authenticate, attempted methods [none publickey]")
	err := rootRefused("root", auth)
	reason, msg, ok := RefusalReason(err)
	if !ok || reason != ReasonRootPasswordRefused || !strings.Contains(msg, "make a link") || !errors.Is(err, ErrInvalid) {
		t.Fatalf("%q %q %v", reason, msg, ok)
	}
	if rootRefused("luis", auth) != nil || rootRefused("root", errors.New("connection refused")) != nil {
		t.Fatal("only root's authentication failure is a root refusal")
	}
}

// TestConsentsDefaultOn: both first-run consents are on until turned off, and the
// scan consent is kept (D802).
func TestConsentsDefaultOn(t *testing.T) {
	s, _ := joinSvc(t)
	ctx := context.Background()
	c, err := s.SetupConsents(ctx)
	if err != nil || !c.ScanNetwork || c.ThisPCJoined {
		t.Fatalf("%+v %v", c, err)
	}
	off := false
	c, err = s.PutSetupConsents(ctx, "owner", nil, &off)
	if err != nil || c.ScanNetwork || s.ScanConsent() {
		t.Fatalf("%+v %v", c, err)
	}
	if err := s.FinishSetupMachines(ctx, "owner"); err != nil || !s.SetupMachinesDone() {
		t.Fatalf("machines done: %v", err)
	}
}

// TestOtherMachineReady: This PC alone does not close Add machines; another machine that is Ready does (LOOK446, D814).
func TestOtherMachineReady(t *testing.T) {
	pc := View{Machine: Machine{IsController: true}, Join: JoinStatus{State: JoinReady}}
	gone := View{Machine: Machine{RemovedAt: time.Unix(1, 0)}, Join: JoinStatus{State: JoinReady}}
	cases := []struct {
		name string
		vs   []View
		want bool
	}{
		{"none", nil, false},
		{"this PC alone", []View{pc}, false},
		{"another machine joining", []View{pc, {Join: JoinStatus{State: JoinJoining}}}, false},
		{"another machine needs you", []View{pc, {Join: JoinStatus{State: JoinNeedsYou}}}, false},
		{"a removed machine", []View{pc, gone}, false},
		{"another machine Ready", []View{pc, {Join: JoinStatus{State: JoinReady}}}, true},
		{"another machine not tracked", []View{pc, {}}, true},
	}
	for _, c := range cases {
		if got := OtherMachineReady(c.vs); got != c.want {
			t.Errorf("%s: %v, want %v", c.name, got, c.want)
		}
	}
}

// TestJoinLoopWaitsForTheMachineRecordOfAUsedCode: Join marks the code used before it
// inserts the machine, so a pass between the two must keep the loop alive, or the
// machine is never moved on.
func TestJoinLoopWaitsForTheMachineRecordOfAUsedCode(t *testing.T) {
	s, repo := joinSvc(t)
	ctx := context.Background()
	c, err := s.CreateJoinCode(ctx, "owner", 0)
	if err != nil {
		t.Fatal(err)
	}
	if ok, err := repo.UseJoinCode(ctx, hashSecret(c.Code), "m_late", s.now()); err != nil || !ok {
		t.Fatalf("use code: %v %v", ok, err)
	}
	s.port.mu.Lock()
	s.port.codes = map[string]string{c.JoinCode.ID: "link"}
	s.port.mu.Unlock()
	if !s.advanceJoins(ctx) {
		t.Fatal("the pass ended while the machine record of a used code was not there yet")
	}
	s.port.mu.Lock()
	_, stillCode := s.port.codes[c.JoinCode.ID]
	s.port.mu.Unlock()
	if !stillCode {
		t.Fatal("the used code was dropped before its machine record existed")
	}
}
