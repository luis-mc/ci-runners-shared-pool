package agent

import (
	"context"
	"errors"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/addresses"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// Git as the runner account (CRSP869, CRSP870). A runner's git can be slow or
// skip the mirror while the same git as the agent or as the owner is fine: on a
// Windows runner a fetch took over 8 minutes as the runner account and seconds
// as the owner (a stale Job Object CPU cap). So the agent runs git AS the account
// of a runner service: one `git ls-remote`, timed with a cap, and the
// `url.<mirror>.insteadOf` rewrites that account's git reads. The probe only
// reads; it changes no setting.

const (
	// gitRunnerCap is how long one git command as the runner account may take.
	gitRunnerCap = 10 * time.Second
	// gitRunnerTTL is how long a probe is reused.
	gitRunnerTTL = 5 * time.Minute
	// gitProbeURL is what ls-remote asks: a small public repository on GitHub.
	gitProbeURL = addresses.DefaultGitHubURL + "/actions/checkout"
	// gitSlowMs is the verdict the Doctor draws from a timing, here only to decide
	// whether a new probe is worth a new report.
	gitSlowMs = 5000
)

// RunnerAccount names the runner service git runs as and the account it runs under.
type RunnerAccount struct {
	Service string
	Account string
}

// RunnerGit runs git as the account of a runner service and gives its standard
// output. The real one is OSRunnerGit; a test brings its own. ctx carries the cap.
type RunnerGit interface {
	Run(ctx context.Context, who RunnerAccount, args ...string) (string, error)
}

// JobGitRunner is a RunnerGit that can also start git inside the jobs of the runner service process, as the git
// of a job is (OPS149). Only Windows has it; with no such runner the nesting probe does not run.
type JobGitRunner interface {
	RunInJob(ctx context.Context, who RunnerAccount, args ...string) (string, error)
}

// gitRunnerCache keeps the last probe.
type gitRunnerCache struct {
	mu         sync.Mutex
	at         time.Time
	account    string
	rep        *agentv1.GitRunnerReport
	refreshing bool
}

// runnerAccountOf picks the runner service to run git as: the first running one
// that has an account, by service name, so the same one is probed every time.
func runnerAccountOf(rs []*agentv1.RunnerServiceReport) (RunnerAccount, bool) {
	var all []RunnerAccount
	for _, r := range rs {
		if r.GetRunning() && r.GetAccount() != "" {
			all = append(all, RunnerAccount{Service: r.GetServiceName(), Account: r.GetAccount()})
		}
	}
	if len(all) == 0 {
		return RunnerAccount{}, false
	}
	sort.Slice(all, func(i, j int) bool { return all[i].Service < all[j].Service })
	return all[0], true
}

// gitRunnerReport gives the last probe and, when it is old or made for another
// account, starts a new one in the background; the report that follows carries it.
func (l *link) gitRunnerReport(ctx context.Context, rs []*agentv1.RunnerServiceReport) *agentv1.GitRunnerReport {
	g := l.cfg.GitRunner
	if g == nil {
		return nil // the agent command sets OSRunnerGit; a test brings its own
	}
	if s, ok := g.(interface{ Supported() bool }); ok && !s.Supported() {
		return nil // e.g. macOS: no way to run as a runner account
	}
	who, ok := runnerAccountOf(rs)
	if !ok {
		return nil // no runner runs here, so there is no account to run git as
	}
	c := &l.gitRunner
	c.mu.Lock()
	defer c.mu.Unlock()
	if !c.refreshing && (time.Since(c.at) > gitRunnerTTL || c.account != who.Account) {
		c.refreshing = true
		l.spawn(func() { l.refreshGitRunner(ctx, g, who) })
	}
	if c.account != who.Account {
		return nil
	}
	return c.rep
}

func (l *link) refreshGitRunner(ctx context.Context, g RunnerGit, who RunnerAccount) {
	rep := probeGitRunner(ctx, g, who, l.cfg.redactor().Redact)
	c := &l.gitRunner
	c.mu.Lock()
	c.refreshing = false
	c.at = time.Now()
	changed := c.rep == nil || c.account != who.Account || gitVerdict(c.rep) != gitVerdict(rep)
	c.account, c.rep = who.Account, rep
	c.mu.Unlock()
	if changed {
		l.reportMachine(ctx, "")
	}
}

// probeGitRunner runs the two reads as the account: the timed ls-remote and the rewrites.
func probeGitRunner(ctx context.Context, g RunnerGit, who RunnerAccount, redact func(string) string) *agentv1.GitRunnerReport {
	return probeGitRunnerCap(ctx, g, who, redact, gitRunnerCap)
}

// probeGitRunnerCap is probeGitRunner with the cap of one git command given (a test gives a short one).
func probeGitRunnerCap(ctx context.Context, g RunnerGit, who RunnerAccount, redact func(string) string, limit time.Duration) *agentv1.GitRunnerReport {
	rep := &agentv1.GitRunnerReport{Known: true, Account: who.Account}

	lctx, cancel := context.WithTimeout(ctx, limit)
	t0 := time.Now()
	_, err := g.Run(lctx, who, "ls-remote", "--heads", gitProbeURL, "HEAD")
	rep.LsRemoteMs = time.Since(t0).Milliseconds()
	timedOut := errors.Is(lctx.Err(), context.DeadlineExceeded)
	cancel()
	switch {
	case timedOut:
		rep.LsRemoteTimedOut = true
		rep.LsRemoteMs = limit.Milliseconds()
	case err != nil:
		rep.LsRemoteError = redact(err.Error())
	}

	cctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	out, err := g.Run(cctx, who, "config", "--get-regexp", `^url\..*\.insteadof$`)
	if err != nil && !noRewrites(err) {
		rep.RewritesError = redact(err.Error())
		return rep
	}
	rep.RewritesKnown = true
	if err == nil {
		rep.Rewrites = parseRewrites(out)
	}
	return rep
}

// exitCoder is an error that carries the exit code of the program.
type exitCoder interface{ ExitCode() int }

// noRewrites says git config found no key: it exits 1 then, which is an answer.
func noRewrites(err error) bool {
	var e exitCoder
	return errors.As(err, &e) && e.ExitCode() == 1
}

// parseRewrites reads the lines of `git config --get-regexp`: `url.<mirror>.insteadof <upstream>`.
// The key is lower case; the mirror address may hold dots, so the suffix is cut, not split.
func parseRewrites(out string) []*agentv1.GitRewrite {
	var rs []*agentv1.GitRewrite
	for _, line := range strings.Split(out, "\n") {
		line = strings.TrimSpace(line)
		key, val, ok := strings.Cut(line, " ")
		if !ok || !strings.HasPrefix(key, "url.") || !strings.HasSuffix(key, ".insteadof") {
			continue
		}
		mirror := strings.TrimSuffix(strings.TrimPrefix(key, "url."), ".insteadof")
		val = strings.TrimSpace(val)
		if mirror == "" || val == "" {
			continue
		}
		rs = append(rs, &agentv1.GitRewrite{Mirror: mirror, Upstream: val})
	}
	sort.Slice(rs, func(i, j int) bool { return rs[i].Upstream+"\x00"+rs[i].Mirror < rs[j].Upstream+"\x00"+rs[j].Mirror })
	return rs
}

// gitVerdict is what the Doctor reads of a report, here only to decide whether a
// new probe is worth a new report.
func gitVerdict(r *agentv1.GitRunnerReport) string {
	var b strings.Builder
	if r.GetLsRemoteTimedOut() || r.GetLsRemoteMs() > gitSlowMs {
		b.WriteString("slow;")
	}
	b.WriteString(r.GetLsRemoteError() + ";" + r.GetRewritesError() + ";")
	for _, w := range r.GetRewrites() {
		b.WriteString(w.GetUpstream() + "=" + w.GetMirror() + ";")
	}
	return b.String()
}
