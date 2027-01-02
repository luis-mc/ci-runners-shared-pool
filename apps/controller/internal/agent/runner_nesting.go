package agent

import (
	"context"
	"sort"
	"strings"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// Git that cannot start a job of its own (OPS149). On a Windows runner git assigns its child to a Windows Job
// Object. When the runner service stands in a job that does not allow that, git stops at its first call with
// "AssignProcessToJobObject: (50) The request is not supported." and every job of the runner fails in the
// checkout. After a runner service starts (a new process id) the agent runs `git version` as the account,
// inside the jobs of that service process. A runner that fails with that error is held: it takes no new job,
// it says why, and it is started again by the restart of CRSP867, which never touches a service with a job on it.

// jobNestingReason is what the console says of a held runner (design system content, runner state words).
const jobNestingReason = "Git cannot start jobs on this runner: it runs inside a locked Windows job. Restart the runner."

// isJobNestingError says git failed because the job of its process cannot hold a job of git's own.
func isJobNestingError(err error) bool {
	if err == nil {
		return false
	}
	m := strings.ToLower(err.Error())
	return strings.Contains(m, "assignprocesstojobobject") && strings.Contains(m, "(50)")
}

// hold is the state of one runner service for the nesting probe.
type hold struct {
	runner string
	reason string // "" when released and not yet reported
}

// needProbe are the running services with an account whose process id was not probed yet, by service name.
func (j *runnerJobs) needProbe(rs []*agentv1.RunnerServiceReport) []probeTarget {
	j.mu.Lock()
	defer j.mu.Unlock()
	var out []probeTarget
	for _, r := range rs {
		pid := j.pids[r.GetServiceName()]
		if !r.GetRunning() || r.GetAccount() == "" || pid == 0 || j.probedPID[r.GetServiceName()] == pid {
			continue
		}
		out = append(out, probeTarget{who: RunnerAccount{Service: r.GetServiceName(), Account: r.GetAccount()}, runner: r.GetRunnerName(), pid: pid})
	}
	sort.Slice(out, func(a, b int) bool { return out[a].who.Service < out[b].who.Service })
	return out
}

type probeTarget struct {
	who    RunnerAccount
	runner string
	pid    uint32
}

// setProbe records the answer for one process; it says whether the hold changed.
func (j *runnerJobs) setProbe(t probeTarget, held bool) bool {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.probedPID == nil {
		j.probedPID = map[string]uint32{}
	}
	j.probedPID[t.who.Service] = t.pid
	h, was := j.held[t.who.Service]
	isHeld := was && h.reason != ""
	switch {
	case held && !isHeld:
		if j.held == nil {
			j.held = map[string]hold{}
		}
		j.held[t.who.Service] = hold{runner: t.runner, reason: jobNestingReason}
		return true
	case !held && isHeld:
		j.held[t.who.Service] = hold{runner: t.runner} // reported once with no reason, then dropped
		return true
	}
	return false
}

// beginProbe says whether a probe may start now; it may when none runs.
func (j *runnerJobs) beginProbe() bool {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.probing {
		return false
	}
	j.probing = true
	return true
}

func (j *runnerJobs) endProbe() {
	j.mu.Lock()
	j.probing = false
	j.mu.Unlock()
}

// heldServices are the services held by the probe, sorted.
func (j *runnerJobs) heldServices() []string {
	j.mu.Lock()
	defer j.mu.Unlock()
	var out []string
	for s, h := range j.held {
		if h.reason != "" {
			out = append(out, s)
		}
	}
	sort.Strings(out)
	return out
}

// holdStatuses gives a clean status for each held service, and one with no reason for each released one (once).
func (j *runnerJobs) holdStatuses() map[string]hold {
	j.mu.Lock()
	defer j.mu.Unlock()
	out := make(map[string]hold, len(j.held))
	for s, h := range j.held {
		out[s] = h
		if h.reason == "" {
			delete(j.held, s)
		}
	}
	return out
}

// applyHolds puts the hold reasons into the clean statuses that go to the controller: a held runner is not clean,
// so it takes no new job (runners R5.91). A runner with no status of its own gets one.
func (l *link) applyHolds(st []*agentv1.RunnerCleanStatus) []*agentv1.RunnerCleanStatus {
	for svc, h := range l.jobs.holdStatuses() {
		found := false
		for _, s := range st {
			if s.GetServiceName() == svc || (h.runner != "" && s.GetRunnerName() == h.runner) {
				found = true
				if h.reason != "" && s.UncleanReason == "" {
					s.UncleanReason = h.reason
				}
			}
		}
		if !found {
			st = append(st, &agentv1.RunnerCleanStatus{RunnerName: h.runner, ServiceName: svc, UncleanReason: h.reason})
		}
	}
	return st
}

// probeNesting runs `git version` in the jobs of each runner service whose process is new, in the background.
// A held answer reports at once; the restart of CRSP867 then starts the service again.
func (l *link) probeNesting(ctx context.Context, rs []*agentv1.RunnerServiceReport) {
	g, ok := l.cfg.GitRunner.(JobGitRunner)
	if !ok {
		return
	}
	todo := l.jobs.needProbe(rs)
	if len(todo) == 0 || !l.jobs.beginProbe() {
		return
	}
	l.spawn(func() {
		defer l.jobs.endProbe()
		changed := false
		for _, t := range todo {
			pctx, cancel := context.WithTimeout(ctx, gitRunnerCap)
			_, err := g.RunInJob(pctx, t.who, "version")
			cancel()
			nesting := isJobNestingError(err)
			if l.jobs.setProbe(t, nesting) {
				changed = true
				if nesting && l.cfg.Logger != nil {
					l.cfg.Logger.Warn("runner git cannot start jobs", "service", t.who.Service, "msg", l.cfg.redactor().Redact(err.Error()))
				}
			}
		}
		if changed {
			l.reportClean(ctx)
			l.reportMachine(ctx, "")
		}
	})
}
