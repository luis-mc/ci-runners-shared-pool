package main

import (
	"context"
	"log/slog"
	"os"
	"sync/atomic"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// poolWatchEvery is how often the agent reads its pool containers (OPS104).
const poolWatchEvery = 30 * time.Second

// poolWatcher is the container backend's pool watch: the CPU and memory of each
// pool container, the spin check and the start of a container that exited.
type poolWatcher interface {
	WatchLoop(ctx context.Context, every time.Duration)
	SetWatchConfig(c container.WatchConfig)
	PoolUseSnapshot(now time.Time) (use []container.PoolUse, starts []container.AutoStart, at time.Time, failed string)
}

// watchedPools is the watch of this process, set once by startPoolWatch.
var watchedPools atomic.Pointer[poolWatcher]

// startPoolWatch runs the pool watch of this machine. The agent's health
// report reads it through poolUseHealth.
func startPoolWatch(w poolWatcher, logger *slog.Logger) {
	w.SetWatchConfig(container.WatchConfigFromEnv(os.Getenv))
	watchedPools.Store(&w)
	go w.WatchLoop(context.Background(), poolWatchEvery)
	logger.Info("the pool watch started", "every", poolWatchEvery.String())
}

// poolUseHealth is the PoolUse of the agent's health report: nil while no watch
// runs (a machine with no container pool).
func poolUseHealth() *agentv1.PoolUseHealth {
	p := watchedPools.Load()
	if p == nil {
		return nil
	}
	return poolUseProto(*p, time.Now())
}

func poolUseProto(w poolWatcher, now time.Time) *agentv1.PoolUseHealth {
	use, starts, at, failed := w.PoolUseSnapshot(now)
	if at.IsZero() && failed == "" {
		return nil // no pass yet: the report says "not read yet"
	}
	h := &agentv1.PoolUseHealth{ReadUnixMs: at.UnixMilli()}
	if failed != "" {
		h.UnknownReason = "the pool containers could not be read: " + failed
	} else {
		h.Known = true
	}
	for _, u := range use {
		h.Containers = append(h.Containers, &agentv1.PoolContainerUse{
			Name: u.Name, Running: u.Running, CpuPct: u.CPUPct, MemoryBytes: u.MemBytes, MemoryLimitBytes: u.MemLimit,
			CpuLimit: u.CPULimit, JobRunning: u.JobRunning, SpinSeconds: int64(u.SpinFor.Seconds()), Spinning: u.Spinning, GaveUp: u.GaveUp,
		})
	}
	for _, e := range starts {
		h.AutoStarts = append(h.AutoStarts, &agentv1.PoolAutoStart{
			Container: e.Container, AtUnixMs: e.At.UnixMilli(), Attempt: int32(e.Attempt), Outcome: e.Outcome, ExitCode: int32(e.ExitCode), Error: e.Err,
		})
	}
	return h
}

// dockerJobsProber is the container backend's test daemon (runners R5.236).
type dockerJobsProber interface {
	ProbeDockerJobs(ctx context.Context, engineVersion string) container.ProbeResult
}

// jobsProber is the backend of this process, set once by startPoolReconciler.
var jobsProber atomic.Pointer[dockerJobsProber]

// dockerJobsProbe is the agent's DockerJobsProbe: it waits (up to two minutes) for the container backend
// to exist, then starts the test daemon.
func dockerJobsProbe(ctx context.Context, engineVersion string) agent.DockerJobsAnswer {
	for i := 0; i < 24; i++ {
		if p := jobsProber.Load(); p != nil {
			r := (*p).ProbeDockerJobs(ctx, engineVersion)
			return agent.DockerJobsAnswer{Able: r.Able, Cause: r.Cause, Reason: r.Reason}
		}
		select {
		case <-ctx.Done():
			return agent.DockerJobsAnswer{Cause: agent.DockerJobsChecking, Reason: agent.DockerJobsCheckingWords}
		case <-time.After(5 * time.Second):
		}
	}
	return agent.DockerJobsAnswer{Cause: container.CauseOther, Reason: "Docker for jobs is not ready on this machine: the container backend did not start."}
}
