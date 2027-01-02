package agent

import (
	"context"
	"errors"
	"sync"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// nestGit is a RunnerGit that also runs git inside the jobs of the service process (OPS149).
type nestGit struct {
	mu     sync.Mutex
	inJob  []string // services git was started for inside a job
	errFor map[string]error
}

func (*nestGit) Run(context.Context, RunnerAccount, ...string) (string, error) { return "", nil }
func (g *nestGit) RunInJob(_ context.Context, who RunnerAccount, args ...string) (string, error) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if len(args) != 1 || args[0] != "version" {
		return "", errors.New("the nesting probe runs git version only")
	}
	g.inJob = append(g.inJob, who.Service)
	return "git version 2.54.0.windows.1", g.errFor[who.Service]
}

var errNoNest = errors.New("exit status 128: error: AssignProcessToJobObject: (50) The request is not supported")

func nestLink(h *jobHealer, g RunnerGit) (*link, *sent) {
	return newFixLink(&fixSys{goos: "windows"}, Config{Healer: h, JobSys: jobSys{}, GitRunner: g})
}

func cleanReasons(s *sent) map[string]string {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := map[string]string{}
	for _, m := range s.msgs {
		for _, r := range m.GetRunnerClean().GetRunners() {
			out[r.GetServiceName()] = r.GetUncleanReason()
		}
	}
	return out
}

// OPS149: git that fails with error 50 in the jobs of a runner holds that runner, says why, and the
// restart of CRSP867 starts its idle service again; a runner whose git works is left alone.
func TestRunnerWhoseGitCannotStartJobsIsHeldAndRestarted(t *testing.T) {
	h := &jobHealer{svcs: []backend.ServiceHealth{
		{Runner: "r2", Service: "svc-2", Account: `.\crsp-2`, Running: true},
		{Runner: "r1", Service: "svc-1", Account: `.\crsp-1`, Running: true},
	}}
	g := &nestGit{errFor: map[string]error{"svc-2": errNoNest}}
	l, s := nestLink(h, g)
	runAndWait(l)
	runAndWait(l) // the same process ids are not probed again
	if got := cleanReasons(s); got["svc-2"] != jobNestingReason || got["svc-1"] != "" {
		t.Fatalf("held reasons %v", got)
	}
	g.mu.Lock()
	if len(g.inJob) != 2 {
		t.Fatalf("each process is probed once: %v", g.inJob)
	}
	g.mu.Unlock()
	h.mu.Lock()
	defer h.mu.Unlock()
	if len(h.restarted) != 1 || h.restarted[0] != "svc-2" {
		t.Fatalf("restarted %v", h.restarted)
	}
}

// OPS149: a busy held runner is not restarted; the restart is tried at the next report, the hold stays.
func TestHeldRunnerWithAJobIsNotRestarted(t *testing.T) {
	h := &jobHealer{svcs: []backend.ServiceHealth{{Runner: "r2", Service: "svc-2", Account: `.\crsp-2`, Running: true}},
		results: []backend.ServiceRestart{{Service: "svc-2", Skipped: leftBusy}}}
	l, s := nestLink(h, &nestGit{errFor: map[string]error{"svc-2": errNoNest}})
	runAndWait(l)
	runAndWait(l)
	if cleanReasons(s)["svc-2"] != jobNestingReason {
		t.Fatal("the hold must stay while the restart waits for the job to end")
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if len(h.restarted) < 2 {
		t.Fatalf("a busy runner is tried at every report: %v", h.restarted)
	}
}

// OPS149: any other git failure is not a hold; a new process that passes releases the hold once, with no reason.
func TestOtherGitFailureIsNoHoldAndAPassReleasesTheHold(t *testing.T) {
	h := &jobHealer{svcs: []backend.ServiceHealth{{Runner: "r1", Service: "svc-1", Account: `.\crsp-1`, Running: true}}}
	g := &nestGit{errFor: map[string]error{"svc-1": errors.New("exec: git: not found")}}
	l, s := nestLink(h, g)
	runAndWait(l)
	if got := cleanReasons(s); got["svc-1"] != "" || len(l.jobs.heldServices()) != 0 {
		t.Fatalf("no hold expected: %v", got)
	}
	tg := probeTarget{who: RunnerAccount{Service: "svc-1"}, runner: "r1", pid: 99}
	if !l.jobs.setProbe(tg, true) || len(l.jobs.heldServices()) != 1 {
		t.Fatal("held")
	}
	tg.pid = 100
	if !l.jobs.setProbe(tg, false) || len(l.jobs.heldServices()) != 0 {
		t.Fatal("released")
	}
	st := l.applyHolds(nil)
	if len(st) != 1 || st[0].GetUncleanReason() != "" || st[0].GetRunnerName() != "r1" {
		t.Fatalf("the release is reported once: %v", st)
	}
	if len(l.applyHolds(nil)) != 0 {
		t.Fatal("and only once")
	}
}

func TestIsJobNestingError(t *testing.T) {
	for err, want := range map[error]bool{
		errNoNest: true,
		errors.New("fatal: AssignProcessToJobObject: (5) Access is denied"): false,
		errors.New("exit status 1"):                                         false,
		nil:                                                                 false,
	} {
		if got := isJobNestingError(err); got != want {
			t.Errorf("%v: %v want %v", err, got, want)
		}
	}
}

// OPS149: a RunnerGit that cannot run inside a job (macOS, Linux) never probes.
func TestNoJobGitRunnerMeansNoNestingProbe(t *testing.T) {
	h := &jobHealer{svcs: []backend.ServiceHealth{{Runner: "r1", Service: "svc-1", Account: `.\crsp-1`, Running: true}}}
	l, s := nestLink(h, &fakeRunnerGit{})
	runAndWait(l)
	if len(cleanReasons(s)) != 0 {
		t.Fatal("no hold")
	}
	_ = agentv1.RunnerCleanStatus{}
}
