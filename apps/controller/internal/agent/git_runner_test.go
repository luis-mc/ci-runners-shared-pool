package agent

import (
	"context"
	"errors"
	"os/exec"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// fakeRunnerGit answers as the runner account: lsRemote takes `delay` (or waits for the cap), config answers out or err.
type fakeRunnerGit struct {
	mu     sync.Mutex
	calls  []string
	who    []RunnerAccount
	delay  time.Duration // 0 with hang false: instant
	hang   bool          // ls-remote waits until its cap stops it
	lsErr  error
	cfgOut string
	cfgErr error
}

func (f *fakeRunnerGit) Run(ctx context.Context, who RunnerAccount, args ...string) (string, error) {
	f.mu.Lock()
	f.calls = append(f.calls, strings.Join(args, " "))
	f.who = append(f.who, who)
	f.mu.Unlock()
	if args[0] == "ls-remote" {
		if f.hang {
			<-ctx.Done()
			return "", ctx.Err()
		}
		select {
		case <-time.After(f.delay): // the git takes this long
		case <-ctx.Done():
		}
		return "", f.lsErr
	}
	return f.cfgOut, f.cfgErr
}

// exitOne is what `git config --get-regexp` returns when no key matches.
func exitOne(t *testing.T) error {
	t.Helper()
	err := exec.CommandContext(t.Context(), "sh", "-c", "exit 1").Run()
	var ee *exec.ExitError
	if !errors.As(err, &ee) || ee.ExitCode() != 1 {
		t.Skip("no sh to make an exit code 1")
	}
	return err
}

// CRSP869: ls-remote runs as the runner account, is timed, and the time is in the report.
func TestGitRunnerProbeTimesLsRemoteAsTheRunnerAccount(t *testing.T) {
	g := &fakeRunnerGit{delay: 30 * time.Millisecond}
	rep := probeGitRunner(t.Context(), g, RunnerAccount{Service: "svc-a", Account: `.\crsp-a`}, func(s string) string { return s })
	if !rep.GetKnown() || rep.GetAccount() != `.\crsp-a` || rep.GetLsRemoteMs() < 30 || rep.GetLsRemoteTimedOut() || rep.GetLsRemoteError() != "" {
		t.Fatalf("%v", rep)
	}
	if !strings.HasPrefix(g.calls[0], "ls-remote ") || g.who[0].Service != "svc-a" {
		t.Fatalf("calls %v as %v", g.calls, g.who)
	}
}

// CRSP869: a git that does not end within the cap is stopped and reported as timed out at the cap.
func TestGitRunnerProbeStopsLsRemoteAtTheCap(t *testing.T) {
	g := &fakeRunnerGit{hang: true}
	start := time.Now()
	rep := probeGitRunnerCap(t.Context(), g, RunnerAccount{Account: "crsp-a"}, func(s string) string { return s }, 50*time.Millisecond)
	if !rep.GetLsRemoteTimedOut() || rep.GetLsRemoteMs() != 50 || rep.GetLsRemoteError() != "" {
		t.Fatalf("%v", rep)
	}
	if time.Since(start) > 5*time.Second {
		t.Fatal("the cap did not stop the git")
	}
}

func TestGitRunnerProbeReportsAFailedLsRemote(t *testing.T) {
	g := &fakeRunnerGit{lsErr: errors.New("fatal: unable to access")}
	rep := probeGitRunner(t.Context(), g, RunnerAccount{Account: "crsp-a"}, func(s string) string { return s })
	if rep.GetLsRemoteTimedOut() || rep.GetLsRemoteError() != "fatal: unable to access" {
		t.Fatalf("%v", rep)
	}
}

// CRSP870: the insteadOf pairs of the runner account are read and parsed; the mirror address may hold dots.
func TestGitRunnerProbeReadsTheRewrites(t *testing.T) {
	g := &fakeRunnerGit{cfgOut: "url.https://10.0.0.5:8443/git/acme__app.git.insteadof https://github.com/acme/app\nurl.https://github.com/acme/app.pushinsteadof https://github.com/acme/app\nurl.https://10.0.0.5:8443/git/acme__lib.git.insteadof https://github.com/acme/lib\n"}
	rep := probeGitRunner(t.Context(), g, RunnerAccount{Account: "crsp-a"}, func(s string) string { return s })
	if !rep.GetRewritesKnown() || len(rep.GetRewrites()) != 2 {
		t.Fatalf("%v", rep)
	}
	first := rep.GetRewrites()[0]
	if first.GetUpstream() != "https://github.com/acme/app" || first.GetMirror() != "https://10.0.0.5:8443/git/acme__app.git" {
		t.Fatalf("%v", first)
	}
	if !strings.HasPrefix(g.calls[1], "config --get-regexp") {
		t.Fatalf("calls %v", g.calls)
	}
}

// CRSP870: no key at all (git exits 1) is an answer: the account has no rewrite.
func TestGitRunnerProbeTakesNoKeyAsNoRewrites(t *testing.T) {
	g := &fakeRunnerGit{cfgErr: exitOne(t)}
	rep := probeGitRunner(t.Context(), g, RunnerAccount{Account: "crsp-a"}, func(s string) string { return s })
	if !rep.GetRewritesKnown() || len(rep.GetRewrites()) != 0 || rep.GetRewritesError() != "" {
		t.Fatalf("%v", rep)
	}
}

// CRSP870: a git config that fails in another way is an unknown, never "no rewrites".
func TestGitRunnerProbeKeepsAFailedConfigUnknown(t *testing.T) {
	g := &fakeRunnerGit{cfgErr: errors.New("could not run git")}
	rep := probeGitRunner(t.Context(), g, RunnerAccount{Account: "crsp-a"}, func(s string) string { return s })
	if rep.GetRewritesKnown() || rep.GetRewritesError() != "could not run git" {
		t.Fatalf("%v", rep)
	}
}

func TestRunnerAccountIsTheFirstRunningServiceByName(t *testing.T) {
	who, ok := runnerAccountOf([]*agentv1.RunnerServiceReport{
		{ServiceName: "svc-z", Account: "crsp-z", Running: true},
		{ServiceName: "svc-off", Account: "crsp-off"},
		{ServiceName: "svc-a", Account: `.\crsp-a`, Running: true},
		{ServiceName: "svc-none", Running: true},
	})
	if !ok || who.Service != "svc-a" || who.Account != `.\crsp-a` {
		t.Fatalf("%v %v", who, ok)
	}
	if _, ok := runnerAccountOf([]*agentv1.RunnerServiceReport{{ServiceName: "svc-off", Account: "crsp-off"}}); ok {
		t.Fatal("a stopped service is not an account to run as")
	}
}

func gitRunnerLink(g RunnerGit, svcs ...backend.ServiceHealth) (*link, *sent) {
	return newFixLink(&fixSys{goos: "linux"}, Config{Healer: &jobHealer{svcs: svcs}, GitRunner: g})
}

// CRSP869, CRSP870: the machine report carries git as the runner account, and keeps it 5 minutes (no second probe).
func TestMachineReportCarriesGitAsTheRunnerAccount(t *testing.T) {
	g := &fakeRunnerGit{cfgOut: "url.https://m/git/a__b.git.insteadof https://github.com/a/b\n"}
	l, s := gitRunnerLink(g, backend.ServiceHealth{Runner: "a", Service: "svc-a", Account: `.\crsp-a`, Running: true})
	l.reportMachine(t.Context(), "")
	l.bg.Wait()
	s.mu.Lock()
	last := s.msgs[len(s.msgs)-1].GetMachineReport().GetGitRunner()
	s.mu.Unlock()
	if !last.GetKnown() || last.GetAccount() != `.\crsp-a` || len(last.GetRewrites()) != 1 {
		t.Fatalf("%v", last)
	}
	n := len(g.calls)
	l.reportMachine(t.Context(), "")
	l.bg.Wait()
	if len(g.calls) != n {
		t.Fatalf("a probe inside the 5 minute cache ran again: %v", g.calls)
	}
	l.gitRunner.mu.Lock()
	l.gitRunner.at = time.Now().Add(-gitRunnerTTL - time.Second)
	l.gitRunner.mu.Unlock()
	l.reportMachine(t.Context(), "")
	l.bg.Wait()
	if len(g.calls) != n+2 {
		t.Fatalf("an old probe did not run again: %v", g.calls)
	}
}

func TestNoRunnerGitOrNoRunnerMeansNoGitReport(t *testing.T) {
	for _, l := range []*link{
		func() *link {
			l, _ := gitRunnerLink(nil, backend.ServiceHealth{Service: "svc-a", Account: "crsp-a", Running: true})
			return l
		}(),
		func() *link { l, _ := gitRunnerLink(&fakeRunnerGit{}); return l }(),
	} {
		if r := l.gitRunnerReport(t.Context(), nil); r != nil {
			t.Fatalf("%v", r)
		}
	}
}
