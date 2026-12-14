package windows

import (
	"context"
	"errors"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/persistent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys/sysfake"
)

// svcMachine is a small model of one runner service on a Windows machine. It
// answers the PowerShell scripts and sc.exe of the stop, delete, start and
// find steps; every other call goes to the rig's own fake.
type svcMachine struct {
	mu       sync.Mutex
	inner    *sysfake.Commands
	name     string
	exists   bool
	state    int  // 1 stopped, 3 stop pending, 4 running
	hangs    bool // a stop request never ends the service
	pid      int
	killExit int // exit code of taskkill; 0 works
	killErr  string
	staleRow string // when set, the find answer, whatever the machine holds
	onLogon  func()
	calls    []string
	sleeps   int
}

func (m *svcMachine) row() string {
	if m.staleRow != "" {
		return m.staleRow
	}
	if !m.exists {
		return "[]"
	}
	st := "Running"
	if m.state == 1 {
		st = "Stopped"
	}
	return findRow(m.name, st)
}

func findRow(name, state string) string {
	return `{"Name":"` + name + `","State":"` + state + `","PathName":"\"C:\\ProgramData\\crsp\\runners\\box-1\\bin\\RunnerService.exe\"","StartName":".\\crsp-box-1"}`
}

func (m *svcMachine) Run(ctx context.Context, c sys.Command) (sys.Result, error) {
	m.mu.Lock()
	m.calls = append(m.calls, c.Name+" "+strings.Join(c.Args, " ")+" "+firstWord(c.Stdin))
	switch {
	case strings.Contains(c.Stdin, "Name LIKE"):
		defer m.mu.Unlock()
		return sys.Result{Stdout: m.row()}, nil
	case strings.Contains(c.Stdin, "stop-requested"):
		defer m.mu.Unlock()
		switch {
		case !m.exists:
			return sys.Result{Stdout: "service-gone\r\n"}, nil
		case m.state == 1:
			return sys.Result{Stdout: "service-stopped\r\n"}, nil
		}
		if !m.hangs {
			m.state = 1
		} else {
			m.state = 3
		}
		return sys.Result{Stdout: "stop-requested\r\n"}, nil
	case strings.Contains(c.Stdin, "-MethodName Delete"):
		defer m.mu.Unlock()
		m.exists = false
		return sys.Result{}, nil
	case strings.Contains(c.Stdin, "Start-Service -Name"):
		defer m.mu.Unlock()
		if !m.exists {
			return sys.Result{ExitCode: 1, Stderr: errMarker + "Cannot find any service with service name '" + m.name + "'."}, nil
		}
		m.state = 4
		return sys.Result{}, nil
	case c.Name == "sc.exe" && len(c.Args) > 0 && c.Args[0] == "queryex":
		defer m.mu.Unlock()
		if !m.exists {
			return sys.Result{ExitCode: scNotExist}, nil
		}
		return sys.Result{Stdout: "        STATE              : " + strconv.Itoa(m.state) + "  X\r\n        PID                : " + strconv.Itoa(m.pid) + "\r\n"}, nil
	case c.Name == "taskkill.exe":
		defer m.mu.Unlock()
		if m.killExit != 0 {
			return sys.Result{ExitCode: m.killExit, Stderr: m.killErr}, nil
		}
		m.state = 1
		return sys.Result{}, nil
	case strings.Contains(c.Stdin, "LsaAddAccountRights"):
		hook := m.onLogon
		m.mu.Unlock()
		if hook != nil {
			hook()
		}
		return m.inner.Run(ctx, c)
	}
	m.mu.Unlock()
	return m.inner.Run(ctx, c)
}

func firstWord(s string) string {
	for _, k := range []string{"Start-Service", "-MethodName Delete", "stop-requested", "Remove-LocalUser"} {
		if strings.Contains(s, k) {
			return k
		}
	}
	return ""
}

func (m *svcMachine) count(marker string) int {
	m.mu.Lock()
	defer m.mu.Unlock()
	n := 0
	for _, c := range m.calls {
		if strings.Contains(c, marker) {
			n++
		}
	}
	return n
}

// removalRig is a started runner behind a svcMachine. The Sleep fake only counts.
func removalRig(t *testing.T, mut func(m *svcMachine)) (*rig, *svcMachine, backend.Handle) {
	t.Helper()
	r := newRig(t)
	spec := r.spec()
	if err := start(t, r, spec, backend.StartConfig{Registration: "REGTOKEN"}); err != nil {
		t.Fatal(err)
	}
	svc := persistent.ServiceName(spec.GitHubURL, spec.Name)
	m := &svcMachine{name: svc, exists: true, state: 4, pid: 4242}
	if mut != nil {
		mut(m)
	}
	m.inner = &sysfake.Commands{Rules: r.cmd.Rules, Fallback: r.accountScripts}
	r.b.d.Cmd = m
	r.b.d.Sleep = func(context.Context, time.Duration) { m.mu.Lock(); m.sleeps++; m.mu.Unlock() }
	return r, m, backend.Handle{Ref: svc}
}

func TestCleanUpServiceAlreadyGone(t *testing.T) {
	r, m, h := removalRig(t, func(m *svcMachine) { m.exists = false })
	if err := r.b.CleanUp(context.Background(), h); err != nil {
		t.Fatalf("a service that is gone is done: %v", err)
	}
	if m.count("taskkill") != 0 {
		t.Error("nothing to end")
	}
}

func TestCleanUpStopsServiceThatStops(t *testing.T) {
	r, m, h := removalRig(t, nil)
	if err := r.b.CleanUp(context.Background(), h); err != nil {
		t.Fatal(err)
	}
	if m.exists || m.count("taskkill") != 0 {
		t.Errorf("exists %v, taskkill %d", m.exists, m.count("taskkill"))
	}
}

func TestCleanUpStuckServiceIsEndedByItsOwnProcessTree(t *testing.T) {
	r, m, h := removalRig(t, func(m *svcMachine) { m.hangs = true })
	if err := r.b.CleanUp(context.Background(), h); err != nil {
		t.Fatalf("stuck then killed is done: %v", err)
	}
	var kills []string
	for _, c := range m.calls {
		if strings.HasPrefix(c, "taskkill.exe") {
			kills = append(kills, strings.TrimSpace(c))
		}
	}
	if len(kills) != 1 || kills[0] != "taskkill.exe /PID 4242 /T /F" {
		t.Fatalf("kills = %q", kills)
	}
	if m.exists {
		t.Error("the service is deleted after its process ended")
	}
	if m.sleeps < 19 || m.sleeps > 21 {
		t.Errorf("waited %d one-second steps, want about 20", m.sleeps)
	}
	var said bool
	for _, l := range r.logs {
		said = said || strings.Contains(l, "did not stop in 20s; its process 4242 was ended")
	}
	if !said {
		t.Errorf("logs = %q", r.logs)
	}
}

func TestStopWaitIsConfigurable(t *testing.T) {
	r, m, h := removalRig(t, func(m *svcMachine) { m.hangs = true })
	r.b.cfg.StopWait = 5 * time.Second
	if err := r.b.CleanUp(context.Background(), h); err != nil {
		t.Fatal(err)
	}
	if m.sleeps < 4 || m.sleeps > 6 {
		t.Errorf("waited %d steps, want about 5", m.sleeps)
	}
}

func TestCleanUpKillFailsNamesStepAndReason(t *testing.T) {
	r, m, h := removalRig(t, func(m *svcMachine) { m.hangs = true; m.killExit = 5; m.killErr = "Access is denied." })
	err := r.b.CleanUp(context.Background(), h)
	if err == nil {
		t.Fatal("a service that cannot be ended is an error")
	}
	for _, want := range []string{"delete service", "did not stop in 20s", "process 4242 could not be ended", "Access is denied"} {
		if !strings.Contains(err.Error(), want) {
			t.Errorf("error %q lacks %q", err, want)
		}
	}
	if m.count("-MethodName Delete") != 0 {
		t.Error("a service that still runs is not deleted")
	}
	if m.count("Start-Service") != 0 {
		t.Error("nothing is started again")
	}
	if m.count("Remove-LocalUser") == 0 {
		t.Error("the clean-up goes on with the account")
	}
}

func TestCleanUpNoProcessIdToEnd(t *testing.T) {
	r, m, h := removalRig(t, func(m *svcMachine) { m.hangs = true; m.pid = 0 })
	err := r.b.CleanUp(context.Background(), h)
	if err == nil || !strings.Contains(err.Error(), "names no process") {
		t.Fatalf("err = %v", err)
	}
	if m.count("taskkill") != 0 {
		t.Error("process id 0 is never ended")
	}
}

func TestCleanUpProcessEndedButServiceStays(t *testing.T) {
	r, m, h := removalRig(t, func(m *svcMachine) { m.hangs = true; m.killExit = taskNotFound })
	err := r.b.CleanUp(context.Background(), h)
	if err == nil || !strings.Contains(err.Error(), "still does not show as stopped") {
		t.Fatalf("err = %v", err)
	}
	if m.count("taskkill") != 1 {
		t.Errorf("taskkill calls = %d", m.count("taskkill"))
	}
}

func TestDeregisterStuckServiceIsEnded(t *testing.T) {
	r, m, h := removalRig(t, func(m *svcMachine) { m.hangs = true })
	if err := r.b.Deregister(context.Background(), h, "REMOVETOKEN"); err != nil {
		t.Fatal(err)
	}
	if m.count("taskkill.exe /PID 4242 /T /F") != 1 {
		t.Errorf("calls = %q", m.calls)
	}
	if m.count("Start-Service") != 0 {
		t.Error("the service is not started again")
	}
}

func TestDeregisterKillFailsRollsNothingBack(t *testing.T) {
	r, m, h := removalRig(t, func(m *svcMachine) { m.hangs = true; m.killExit = 5; m.killErr = "Access is denied." })
	err := r.b.Deregister(context.Background(), h, "REMOVETOKEN")
	if err == nil || !strings.Contains(err.Error(), "process 4242 could not be ended") {
		t.Fatalf("err = %v", err)
	}
	if m.count("Start-Service") != 0 {
		t.Error("a service that could not be stopped is not started")
	}
	if r.b.isRemoving(h.Ref) {
		t.Error("a removal that did nothing takes its mark back")
	}
}

func TestDeregisterServiceGoneIsDone(t *testing.T) {
	r, _, h := removalRig(t, func(m *svcMachine) { m.exists = false })
	if err := r.b.Deregister(context.Background(), h, "REMOVETOKEN"); err != nil {
		t.Fatal(err)
	}
}

// A second Deregister after a completed one must not start the service again
// when its own remove step fails.
func TestDeregisterAfterCompletedDeregisterDoesNotRestart(t *testing.T) {
	r, m, h := removalRig(t, nil)
	if err := r.b.Deregister(context.Background(), h, "REMOVETOKEN"); err != nil {
		t.Fatal(err)
	}
	if !r.b.isRemoving(h.Ref) {
		t.Fatal("a completed Deregister keeps the mark")
	}
	m.mu.Lock()
	m.exists, m.state = true, 4
	m.mu.Unlock()
	m.inner.Rules = append([]sysfake.Rule{{Match: "Runner.Listener.exe", Result: sys.Result{ExitCode: 1}}}, m.inner.Rules...)
	err := r.b.Deregister(context.Background(), h, "REMOVETOKEN")
	if !errors.Is(err, ErrRemovalFailed) {
		t.Fatalf("err = %v", err)
	}
	if m.count("Start-Service") != 0 {
		t.Error("the runner being removed is not started again")
	}
}

func TestHealSkipsServiceBeingRemoved(t *testing.T) {
	r, m, h := removalRig(t, func(m *svcMachine) { m.state = 1 })
	r.b.markRemoving(h.Ref)
	got, err := r.b.HealServices(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 0 || m.count("Start-Service") != 0 {
		t.Errorf("got %+v, starts %d", got, m.count("Start-Service"))
	}
}

func TestHealSkipsDeletedServiceWithStaleList(t *testing.T) {
	r, m, h := removalRig(t, nil)
	stale := findRow(h.Ref, "Stopped")
	if err := r.b.CleanUp(context.Background(), h); err != nil {
		t.Fatal(err)
	}
	m.mu.Lock()
	m.staleRow = stale
	m.mu.Unlock()
	got, err := r.b.HealServices(context.Background())
	if err != nil {
		t.Fatalf("a stale entry is no error: %v", err)
	}
	if len(got) != 0 || m.count("Start-Service") != 0 {
		t.Errorf("got %+v, starts %d", got, m.count("Start-Service"))
	}
}

func TestHealRechecksMarkRightBeforeStart(t *testing.T) {
	r, m, h := removalRig(t, func(m *svcMachine) { m.state = 1 })
	m.onLogon = func() { r.b.markRemoving(h.Ref) }
	got, err := r.b.HealServices(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	for _, x := range got {
		if x.Problem != "" {
			t.Errorf("problem %q", x.Problem)
		}
	}
	if m.count("Start-Service") != 0 {
		t.Error("started a service that began to be removed during the pass")
	}
}

func TestHealStartOfVanishedServiceIsNotAProblem(t *testing.T) {
	r, m, h := removalRig(t, func(m *svcMachine) { m.state = 1 })
	// The list says stopped; the service is deleted before the start.
	m.mu.Lock()
	m.staleRow = findRow(h.Ref, "Stopped")
	m.exists = false
	m.mu.Unlock()
	got, err := r.b.HealServices(context.Background())
	if err != nil {
		t.Fatalf("err = %v", err)
	}
	if len(got) != 0 {
		t.Errorf("no health row for a gone service: %+v", got)
	}
	if !r.b.isRemoving(h.Ref) {
		t.Error("the gone service is marked, so no later pass starts it")
	}
	var logged bool
	for _, l := range r.logs {
		logged = logged || strings.Contains(l, "is gone")
	}
	if !logged {
		t.Errorf("logs = %q", r.logs)
	}
}

func TestRemovingMarkExpiresAndStartClearsIt(t *testing.T) {
	r := newRig(t)
	now := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	r.b.now = func() time.Time { return now }
	r.b.markRemoving("Svc-A")
	if !r.b.isRemoving("svc-a") {
		t.Fatal("marked, case does not matter")
	}
	now = now.Add(59 * time.Minute)
	if !r.b.isRemoving("svc-a") {
		t.Fatal("still marked after 59 minutes")
	}
	now = now.Add(2 * time.Minute)
	if r.b.isRemoving("svc-a") {
		t.Fatal("the mark ends after an hour")
	}
	spec := r.spec()
	svc := persistent.ServiceName(spec.GitHubURL, spec.Name)
	r.b.markRemoving(svc)
	if err := start(t, r, spec, backend.StartConfig{Registration: "REGTOKEN"}); err != nil {
		t.Fatal(err)
	}
	if r.b.isRemoving(svc) {
		t.Error("a runner made again is not being removed")
	}
}
