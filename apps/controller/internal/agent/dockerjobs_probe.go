package agent

import (
	"context"
	"sync"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// The words of a machine that is still being checked for Docker jobs (runners R5.235).
const (
	DockerJobsChecking      = "checking"
	DockerJobsCheckingWords = "crsp is checking that this machine can give a job its own Docker daemon."
)

// DockerJobsAnswer is what the test daemon showed on this machine.
type DockerJobsAnswer struct {
	Able          bool
	Cause, Reason string
}

// DockerJobsProbe runs the test daemon (it may take a minute: it can build the daemon image) and returns
// what it showed. It is called once per engine version, in the background.
type DockerJobsProbe func(ctx context.Context, engineVersion string) DockerJobsAnswer

// dockerJobsRetry is how long a failed answer is kept before the machine is probed again.
const dockerJobsRetry = 10 * time.Minute

// djState is what a link remembers of the probe, by engine version.
type djState struct {
	mu      sync.Mutex
	running map[string]bool
	answer  map[string]djKept
}

type djKept struct {
	a  DockerJobsAnswer
	at time.Time
}

// applyDockerJobsProbe sets docker_jobs on the docker backend of f from the test daemon: able or the
// cause while the answer is known, "checking" while it runs. A machine whose probe is not wired keeps
// what the engine check said.
func (l *link) applyDockerJobsProbe(ctx context.Context, f *agentv1.Facts) {
	if l.cfg.DockerJobsProbe == nil {
		return
	}
	for _, b := range f.GetBackends() {
		if b.GetName() != "docker" || !b.GetDockerJobs() {
			continue
		}
		version := b.GetVersion()
		l.dj.mu.Lock()
		if l.dj.answer == nil {
			l.dj.answer = map[string]djKept{}
		}
		if l.dj.running == nil {
			l.dj.running = map[string]bool{}
		}
		kept, have := l.dj.answer[version]
		stale := have && !kept.a.Able && time.Since(kept.at) >= dockerJobsRetry
		start := (!have || stale) && !l.dj.running[version]
		if start {
			l.dj.running[version] = true
		}
		l.dj.mu.Unlock()
		if start {
			l.spawn(func() {
				a := l.cfg.DockerJobsProbe(ctx, version)
				l.dj.mu.Lock()
				l.dj.answer[version] = djKept{a: a, at: time.Now()}
				delete(l.dj.running, version)
				l.dj.mu.Unlock()
				if ctx.Err() == nil {
					l.reprobe(ctx)
				}
			})
		}
		switch {
		case have && kept.a.Able:
			// stays true
		case have && !stale:
			b.DockerJobs, b.DockerJobsCause, b.DockerJobsReason = false, kept.a.Cause, kept.a.Reason
		default:
			b.DockerJobs, b.DockerJobsCause, b.DockerJobsReason = false, DockerJobsChecking, DockerJobsCheckingWords
		}
	}
}
