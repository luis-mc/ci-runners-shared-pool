package agent

import (
	"context"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerjob"
)

// Runner services and Windows Job Objects (CRSP832). Each runner service process
// is put in its own named job. A process that an old job holds (made before an
// update, with a CPU limit that is not crsp's) cannot leave it; the report says so,
// the Doctor offers one fix, and RestartRunnerServices starts those services
// again, only crsp's own, never one with a job running. The agent does that restart
// itself too (CRSP867): an idle stuck service is started again once per boot, or
// once per autoRestartEvery, and a busy one is tried again at the next report.

// jobRecheckDelay is how long after a restart the new report is built.
var jobRecheckDelay = 5 * time.Second

// autoRestartEvery is the least time between two restarts the agent does by itself
// for one service (CRSP867). The memory of them ends with the agent, which starts
// with the PC, so a restart happens once per boot too.
const autoRestartEvery = 6 * time.Hour

// leftBusy is the reason the backend gives for a service with a job on it; the restart waits.
const leftBusy = "a job is running on it"

// removingNow is the reason for a service whose runner is being removed; the restart waits.
const removingNow = "it is being removed"

// serviceRestarter is the backend step that restarts named runner services.
func (c Config) serviceRestarter() backend.ServiceRestarter {
	if r, ok := c.Healer.(backend.ServiceRestarter); ok {
		return r
	}
	r, _ := c.Runners.(backend.ServiceRestarter)
	return r
}

// runnerJobs holds the job keeper and the services the last pass found stuck.
type runnerJobs struct {
	mu    sync.Mutex
	keep  *runnerjob.Keeper
	stuck map[string]bool
	limit map[string]runnerjob.Limit
	// restartedAt is when each service was last started again (CRSP867).
	restartedAt map[string]time.Time
	// pids are the process ids the last pass read; probedPID the ones the nesting probe ran on (OPS149).
	pids      map[string]uint32
	probedPID map[string]uint32
	held      map[string]hold
	probing   bool
	// restarting is true while the agent's own restart runs: only one at a time.
	restarting bool
}

// mark runs the job pass over the services of a report and sets StuckInOldLimit on
// the ones that stand in an old job. It does nothing off Windows unless the config
// brings its own Sys (tests).
func (j *runnerJobs) mark(cfg Config, rs []*agentv1.RunnerServiceReport) {
	if cfg.JobSys == nil && runtime.GOOS != "windows" {
		return
	}
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.keep == nil {
		sys := cfg.JobSys
		if sys == nil {
			sys = &runnerjob.OSSys{}
		}
		j.keep = &runnerjob.Keeper{Sys: sys, Log: func(m string) {
			if cfg.Logger != nil {
				cfg.Logger.Warn("runner job", "msg", cfg.redactor().Redact(m))
			}
		}}
	}
	svcs := make([]runnerjob.Service, 0, len(rs))
	for _, r := range rs {
		svcs = append(svcs, runnerjob.Service{Name: r.GetServiceName(), Running: r.GetRunning()})
	}
	j.stuck = map[string]bool{}
	j.limit = map[string]runnerjob.Limit{}
	j.pids = map[string]uint32{}
	for _, res := range j.keep.Pass(svcs) {
		if res.PID != 0 {
			j.pids[res.Service] = res.PID
		}
		if res.Stuck {
			j.stuck[res.Service] = true
			j.limit[res.Service] = res.Limit
		}
	}
	for _, r := range rs {
		r.StuckInOldLimit = j.stuck[r.GetServiceName()]
		if lim := j.limit[r.GetServiceName()]; r.StuckInOldLimit && lim.Limited() {
			if lim.CPUPct > 0 && lim.CPUPct < 100 {
				r.OldLimitCpuPct = int32(lim.CPUPct) //nolint:gosec // 1 to 99
			}
			r.OldLimitTime = lim.Time
		}
	}
}

// dueForRestart are the stuck services the agent has not started again within autoRestartEvery, sorted.
func (j *runnerJobs) dueForRestart(now time.Time) []string {
	j.mu.Lock()
	defer j.mu.Unlock()
	due := map[string]bool{}
	for s := range j.stuck {
		due[s] = true
	}
	for s, h := range j.held { // a runner held for its job is started again the same way (OPS149)
		if h.reason != "" {
			due[s] = true
		}
	}
	var out []string
	for s := range due {
		if at, ok := j.restartedAt[s]; ok && now.Sub(at) < autoRestartEvery {
			continue
		}
		out = append(out, s)
	}
	sort.Strings(out)
	return out
}

// noteRestarted remembers that a service was started again (or left for good) at now.
func (j *runnerJobs) noteRestarted(service string, now time.Time) {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.restartedAt == nil {
		j.restartedAt = map[string]time.Time{}
	}
	j.restartedAt[service] = now
}

// beginAuto says whether the agent's own restart may start now; it may when none runs.
func (j *runnerJobs) beginAuto() bool {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.restarting {
		return false
	}
	j.restarting = true
	return true
}

func (j *runnerJobs) endAuto() {
	j.mu.Lock()
	j.restarting = false
	j.mu.Unlock()
}

// stuckServices are the services the last pass found in an old job, sorted.
func (j *runnerJobs) stuckServices() []string {
	j.mu.Lock()
	defer j.mu.Unlock()
	set := map[string]bool{}
	for s := range j.stuck {
		set[s] = true
	}
	for s, h := range j.held {
		if h.reason != "" {
			set[s] = true
		}
	}
	out := make([]string, 0, len(set))
	for s := range set {
		out = append(out, s)
	}
	sort.Strings(out)
	return out
}

// autoRestartStuck starts the runner services that stand in an old job again, without
// a command from the console (CRSP867). The backend leaves a service alone whose
// runner has a job; that one is not counted as done, so the next report tries it
// again. A service started again is not started again before autoRestartEvery has
// passed, so a service the restart does not cure is not restarted in a loop.
func (l *link) autoRestartStuck(ctx context.Context) {
	r := l.cfg.serviceRestarter()
	if r == nil {
		return
	}
	names := l.jobs.dueForRestart(time.Now())
	if len(names) == 0 || !l.jobs.beginAuto() {
		return
	}
	l.spawn(func() {
		defer l.jobs.endAuto()
		got, err := r.RestartServices(ctx, names)
		if err != nil {
			if l.cfg.Logger != nil {
				l.cfg.Logger.Warn("runner services could not be started again", "err", l.cfg.redactor().Redact(err.Error()))
			}
			return
		}
		restarted := false
		for _, g := range got {
			switch {
			case g.Restarted:
				restarted = true
				l.jobs.noteRestarted(g.Service, time.Now())
			case g.Skipped == leftBusy || g.Skipped == removingNow:
				// Try again at the next report.
			case g.Skipped != "":
				l.jobs.noteRestarted(g.Service, time.Now()) // not crsp's own: not tried again soon
			}
		}
		if restarted {
			if l.cfg.Logger != nil {
				l.cfg.Logger.Info("runner services started again to leave an old job limit")
			}
			time.Sleep(jobRecheckDelay) // the job pass reads the new process, not the one that just ended
			l.reportMachine(ctx, "")
		}
	})
}

// restartRunnerServices restarts the services the last pass found in an old job and answers once.
func (l *link) restartRunnerServices(ctx context.Context, m *agentv1.RestartRunnerServices) {
	res := &agentv1.FixResult{CommandId: m.GetCommandId()}
	r := l.cfg.serviceRestarter()
	if r == nil {
		res.Outcome, res.Reason = FixNotSupported, "this machine has no runner services to restart"
		l.answerFix(res)
		return
	}
	names := l.jobs.stuckServices()
	if len(names) == 0 {
		res.Outcome, res.Reason = FixDone, "no runner service stands in an old limit"
		l.answerFix(res)
		return
	}
	got, err := r.RestartServices(ctx, names)
	if err != nil {
		res.Outcome, res.Reason = FixFailed, err.Error()
		l.answerFix(res)
		return
	}
	var lines []string
	failed, skipped := false, false
	for _, g := range got {
		switch {
		case g.Restarted:
			l.jobs.noteRestarted(g.Service, time.Now())
			lines = append(lines, g.Service+" started again")
		case g.Skipped != "":
			skipped = true
			lines = append(lines, g.Service+" left alone: "+g.Skipped)
		default:
			failed = true
			lines = append(lines, g.Service+" did not restart: "+g.Err)
		}
	}
	switch {
	case failed || skipped:
		res.Outcome = FixFailed
	default:
		res.Outcome = FixDone
	}
	res.Reason = strings.Join(lines, "; ")
	if res.Reason == "" {
		res.Reason = "nothing was restarted"
	}
	// The new report goes out BEFORE the answer: the controller checks again the moment it has the answer, and
	// a check that read the old report would call a fix that worked a failure (CRSP838).
	if len(got) > 0 {
		time.Sleep(jobRecheckDelay) // the job pass reads the new process, not the one that just ended
		l.reportMachine(ctx, "")
	}
	l.answerFix(res)
}
