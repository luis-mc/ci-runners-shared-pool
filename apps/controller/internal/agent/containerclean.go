package agent

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// Clean up now and the automatic clean-up of a persistent runner in the pool
// container (OPS123; runners R5.91, R5.93). The clean-up of such a runner is a
// script in the container, so only the agent can run it: the result file it
// writes is the runner's unclean reason. Before OPS123 the agent only wiped the
// dependency folder for a Clean up now and never ran the script or said it was
// done, so a runner that was left not clean stayed so and the controller's ask
// ended by its time limit, whatever the state of the machine.

// ContainerCleaner is the part of a ContainerRunners that runs the clean-up of
// one runner in the pool container. It answers ErrRunnerBusy while the runner
// has a job.
type ContainerCleaner interface {
	CleanRunner(ctx context.Context, name string) error
}

// PoolStarter is the part of a ContainerRunners that starts, or makes again from
// the image, the pool container (OPS126).
type PoolStarter interface {
	StartPool(ctx context.Context) error
}

// revivePool is Clean up now for a runner the pool container does not list: the
// container is stopped or gone, so no clean.sh can run in it (OPS126). The pool
// is started, or made again from its image, and the runners are listed again.
// It returns true when the runner is there to clean. When the runner is not
// there after that, its state went with the container, so there is nothing
// left to clean and the ask ends clean; when the pool cannot be started the ask
// ends with that cause. Both are reported, so the ask never runs out its time.
func (l *link) revivePool(ctx context.Context, cr ContainerRunners, name string) bool {
	ps, ok := cr.(PoolStarter)
	if !ok {
		l.reportCleanResult(ctx, name, "the pool container of this machine does not list runner "+name+" and this version cannot start it; restart crsp on the machine")
		return false
	}
	if err := ps.StartPool(ctx); err != nil {
		l.cfg.Logger.Warn("clean up now: the pool container did not start", "runner", name, "err", err)
		l.reportCleanResult(ctx, name, fmt.Sprintf("the pool container of this machine is stopped and did not start: %v", err))
		return false
	}
	if _, found := containerCleanReason(ctx, cr, name); found {
		return true
	}
	l.cfg.Logger.Info("clean up now: the runner has no state in the pool container; nothing to clean", "runner", name)
	l.reportCleanResult(ctx, name, "")
	return false
}

// autoCleanEvery is how often the agent tries the automatic clean-up of one
// runner that stays not clean: a clean-up that fails again is not repeated at
// every report.
const autoCleanEvery = 2 * time.Minute

func (l *link) autoEvery() time.Duration {
	if l.cfg.AutoCleanEvery > 0 {
		return l.cfg.AutoCleanEvery
	}
	return autoCleanEvery
}

// autoCleanDue says whether the automatic clean-up of runner may run now, and
// notes the try. The first try for a runner is always due.
func (l *link) autoCleanDue(runner string) bool {
	l.hyg.mu.Lock()
	defer l.hyg.mu.Unlock()
	if l.hyg.lastAuto == nil {
		l.hyg.lastAuto = map[string]time.Time{}
	}
	now := time.Now()
	if at, ok := l.hyg.lastAuto[runner]; ok && now.Sub(at) < l.autoEvery() {
		return false
	}
	l.hyg.lastAuto[runner] = now
	return true
}

// blockedWords names, in plain words, what keeps a runner from being cleaned.
func blockedWords(runner string, waiting []machines.JobRef, busyFile bool) string {
	var parts []string
	for _, j := range waiting {
		p := j.Job
		if j.Repository != "" {
			p = j.Repository + " " + j.Job
		}
		parts = append(parts, strings.TrimSpace(p))
	}
	switch {
	case len(parts) > 0:
		return "a job still runs on it (" + strings.Join(parts, ", ") + "); it is cleaned when the job ends"
	case busyFile:
		return "a job still runs on it (the runner marks itself busy); it is cleaned when the job ends"
	}
	return "a job still runs on " + runner
}

// reportCleanResult tells the controller the end of a Clean up now: the reason
// the runner is still not clean, or "" when it is clean. Every other runner is
// reported as it is.
func (l *link) reportCleanResult(ctx context.Context, runner, reason string) {
	st := CleanStatuses(ctx, l.cfg.Caches, l.cfg.cacheFS())
	found := false
	for _, s := range st {
		if s.RunnerName == runner {
			s.UncleanReason, s.CleanedNow, found = reason, true, true
		}
	}
	if !found {
		st = append(st, &agentv1.RunnerCleanStatus{RunnerName: runner, UncleanReason: reason, CleanedNow: true})
	}
	_ = l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_RunnerClean{RunnerClean: &agentv1.RunnerClean{Runners: st}}})
}

// reportBlocked ends a Clean up now that could not run because a job runs: the
// runner stays not clean, with the plain reason. A runner that is clean already
// is reported as it is, so a job's runner never turns not clean by this.
func (l *link) reportBlocked(ctx context.Context, runner, why string) {
	st := CleanStatuses(ctx, l.cfg.Caches, l.cfg.cacheFS())
	for _, s := range st {
		if s.RunnerName == runner && s.UncleanReason != "" {
			s.UncleanReason = why
		}
		s.CleanedNow = s.RunnerName == runner
	}
	_ = l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_RunnerClean{RunnerClean: &agentv1.RunnerClean{Runners: st}}})
}

// containerCleanReason is the unclean reason the pool container holds for a runner.
func containerCleanReason(ctx context.Context, cr ContainerRunners, name string) (string, bool) {
	states, err := cr.Clean(ctx)
	if err != nil {
		return "", false
	}
	for _, s := range states {
		if s.Name == name {
			return s.UncleanReason, true
		}
	}
	return "", false
}

// containerClean runs the clean-up of one pool container runner once it is
// idle. With ask (a Clean up now) it waits for a job to end until the limit and
// ends the controller's ask with the result or with what blocks; without ask
// (the automatic clean-up) it only runs when the runner is idle right now and
// reports as any other report.
func (l *link) containerClean(ctx context.Context, cr ContainerRunners, name string, ask bool) {
	cc, ok := cr.(ContainerCleaner)
	if !ok {
		if ask {
			l.reportCleanResult(ctx, name, "this machine's container engine cannot clean a runner from here; restart crsp on the machine")
		}
		return
	}
	key := "clean|" + name
	l.hyg.mu.Lock()
	if l.hyg.active == nil {
		l.hyg.active = map[string]bool{}
	}
	if l.hyg.active[key] {
		l.hyg.mu.Unlock()
		return
	}
	l.hyg.active[key] = true
	l.hyg.mu.Unlock()
	go func() {
		defer func() { l.hyg.mu.Lock(); delete(l.hyg.active, key); l.hyg.mu.Unlock() }()
		defer l.cfg.Gate.ReleaseRunner(name)
		poll := l.cfg.DrainPollEvery
		if poll <= 0 {
			poll = 2 * time.Second
		}
		limit := l.cfg.CleanNowLimit
		if limit <= 0 {
			limit = DefaultCleanNowLimit
		}
		deadline := time.Now().Add(limit)
		t := time.NewTicker(poll)
		defer t.Stop()
		var blocked string
		for {
			idle, waiting := l.cfg.Gate.HoldRunner(name)
			busyFile := false
			if idle {
				err := cc.CleanRunner(ctx, name)
				switch {
				case err == nil:
					reason, _ := containerCleanReason(ctx, cr, name)
					l.cfg.Logger.Info("clean up", "runner", name, "unclean", reason != "")
					if ask {
						l.reportCleanResult(ctx, name, reason)
					} else {
						l.reportClean(ctx)
					}
					return
				case errors.Is(err, container.ErrRunnerBusy):
					busyFile = true
				default:
					l.cfg.Logger.Warn("clean up failed", "runner", name, "err", err)
					if ask {
						l.reportCleanResult(ctx, name, fmt.Sprintf("the clean-up could not run in the pool container: %v", err))
					}
					return
				}
			}
			blocked = blockedWords(name, waiting, busyFile)
			if !ask {
				return // the automatic clean-up never waits: the next report tries again
			}
			if time.Now().After(deadline) {
				l.cfg.Logger.Warn("clean up now: the runner did not become idle in time", "runner", name, "limit", limit)
				l.reportBlocked(ctx, name, blocked)
				return
			}
			select {
			case <-ctx.Done():
				return
			case <-t.C:
			}
		}
	}()
}
