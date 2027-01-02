package agent

import (
	"context"
	"regexp"
	"strings"
	"sync"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
)

// The pool supervisor's beat and the kernel log (CRSP965): a process caught in a
// soft lockup never returns, so the agent says when the supervisor of the
// persistent pool stopped ticking, and which lockups the kernel logged. It only
// reads.

// SupervisorRunner is the part of ContainerRunners that reads the supervisor's beat.
type SupervisorRunner interface {
	SupervisorBeatAge(ctx context.Context) (age time.Duration, known bool, err error)
}

const (
	// SupervisorStale is the age of the last tick from which the supervisor has stopped working.
	SupervisorStale = 2 * time.Minute
	// supervisorEvery is how often the agent looks, so a stop is reported soon after it counts.
	supervisorEvery = time.Minute
	// supervisorReadLimit bounds one read: docker exec into a locked-up VM can hang.
	supervisorReadLimit = 20 * time.Second
	// lockupLines is how many of the newest lockup lines are reported.
	lockupLines = 5
)

// beatState is the last beat that was read.
type beatState struct {
	mu    sync.Mutex
	at    time.Time
	age   time.Duration
	known bool
	stale bool // what the last report said
}

func (l *link) supervisorRunner() SupervisorRunner {
	if cs, ok := l.cfg.Caches.(containerSource); ok && cs.ContainerRunners() != nil {
		r, _ := cs.ContainerRunners().(SupervisorRunner)
		return r
	}
	return nil
}

// beatAge reads the beat. A read that fails keeps the last one and counts the
// time since: a Docker that no longer answers is no sign of a working supervisor.
func (l *link) beatAge(ctx context.Context, r SupervisorRunner, now time.Time) (time.Duration, bool) {
	rctx, cancel := context.WithTimeout(ctx, supervisorReadLimit)
	age, known, err := r.SupervisorBeatAge(rctx)
	cancel()
	s := &l.beat
	s.mu.Lock()
	defer s.mu.Unlock()
	if err != nil {
		if !s.known {
			return 0, false
		}
		return s.age + now.Sub(s.at), true
	}
	s.at, s.age, s.known = now, age, known
	return age, known
}

// supervisorReport fills the beat and the kernel log of the machine report.
func (l *link) supervisorReport(ctx context.Context, rep *agentv1.MachineReport) {
	r := l.supervisorRunner()
	if r == nil {
		return
	}
	age, known := l.beatAge(ctx, r, time.Now())
	l.beat.mu.Lock()
	l.beat.stale = known && age > SupervisorStale
	l.beat.mu.Unlock()
	if !known {
		return
	}
	rep.PoolSupervisor = &agentv1.PoolSupervisorReport{BeatAgeSeconds: int64(age / time.Second)}
	// only with a running pool: reading the log must not start a WSL that is off
	rep.KernelLog = kernelLog(l.cfg.sys())
}

// supervisorLoop sends a report when the supervisor stops or starts working again.
func (l *link) supervisorLoop(ctx context.Context) {
	t := time.NewTicker(supervisorEvery)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			l.lookAtSupervisor(ctx)
		}
	}
}

func (l *link) lookAtSupervisor(ctx context.Context) {
	r := l.supervisorRunner()
	if r == nil {
		return
	}
	age, known := l.beatAge(ctx, r, time.Now())
	l.beat.mu.Lock()
	changed := (known && age > SupervisorStale) != l.beat.stale
	l.beat.mu.Unlock()
	if changed {
		l.reportMachine(ctx, "")
	}
}

// softLockup matches the kernel's line, with the name of the process it caught.
var softLockup = regexp.MustCompile(`soft lockup - CPU#\d+ stuck for \d+s! \[([^\]]+):\d+\]`)

// poolProcesses are the names the processes of crsp's pool have (the kernel cuts a name at 15 characters).
var poolProcesses = map[string]bool{
	"sh": true, "bash": true, "basename": true, "dirname": true, "cat": true, "grep": true, "sleep": true, "date": true,
	"sed": true, "awk": true, "tail": true, "cut": true, "tr": true, "stat": true, "rm": true, "mkdir": true, "cksum": true,
	"getent": true, "setsid": true, "env": true, "run.sh": true, "Runner.Listener": true, "Runner.Worker": true, "crsp": true,
}

// poolLockups are the newest soft-lockup lines of a kernel log that name a process of the pool.
func poolLockups(log string) []string {
	var out []string
	for _, ln := range strings.Split(log, "\n") {
		if m := softLockup.FindStringSubmatch(ln); m != nil && poolProcesses[m[1]] {
			out = append(out, strings.TrimSpace(ln))
		}
	}
	if len(out) > lockupLines {
		out = out[len(out)-lockupLines:]
	}
	return out
}

// kernelLog reads the lockups from the kernel log, or nil when it is not readable.
// On Windows every WSL distribution shares one kernel; Docker Desktop's is asked
// first, then the one crsp installs Docker in.
func kernelLog(sys Sys) *agentv1.KernelLogReport {
	var tries [][]string
	switch sys.GOOS() {
	case "linux":
		tries = [][]string{{"dmesg"}}
	case "windows":
		tries = [][]string{{"wsl", "-d", "docker-desktop", "-e", "dmesg"}, {"wsl", "-d", "crsp", "-u", "root", "-e", "dmesg"}}
	}
	for _, argv := range tries {
		if res, ok := load.RunLimit(sys, argv, supervisorReadLimit); ok && res.Code == 0 {
			return &agentv1.KernelLogReport{SoftLockups: poolLockups(res.Out)}
		}
	}
	return nil
}
