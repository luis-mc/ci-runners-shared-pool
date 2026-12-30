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
// again, only crsp's own, never one with a job running.

// jobRecheckDelay is how long after a restart the new report is built.
var jobRecheckDelay = 5 * time.Second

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
	for _, res := range j.keep.Pass(svcs) {
		if res.Stuck {
			j.stuck[res.Service] = true
		}
	}
	for _, r := range rs {
		r.StuckInOldLimit = j.stuck[r.GetServiceName()]
	}
}

// stuckServices are the services the last pass found in an old job, sorted.
func (j *runnerJobs) stuckServices() []string {
	j.mu.Lock()
	defer j.mu.Unlock()
	out := make([]string, 0, len(j.stuck))
	for s := range j.stuck {
		out = append(out, s)
	}
	sort.Strings(out)
	return out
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
