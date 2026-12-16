package agent

import (
	"bufio"
	"context"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"
)

// DefaultCleanNowLimit is how long the agent works on one Clean up now: the
// wait for the runner to be idle and the tries to remove a locked folder. The
// controller's own limit (three minutes) is a little longer.
const DefaultCleanNowLimit = 2*time.Minute + 30*time.Second

// cleanNowAttempts is how many tries a Clean up now gives a locked folder; the
// waits grow to ten seconds and the time limit ends the tries first.
const cleanNowAttempts = 12

// cleanNow is Clean up now (runners R5.91, CRSP717): once the runner is idle,
// the agent runs the runner's clean-up itself. It ends the processes the last
// job left, removes the files with waits between the tries and names the
// process that still holds one. The result is written to the runner folder and
// reported, which ends the controller's pending flag. At most one runs per
// runner.
func (l *link) cleanNow(ctx context.Context, runner, folder string) {
	key := "clean|" + runner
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
		poll := l.cfg.DrainPollEvery
		if poll <= 0 {
			poll = 2 * time.Second
		}
		defer l.cfg.Gate.ReleaseRunner(runner)
		t := time.NewTicker(poll)
		defer t.Stop()
		// The whole Clean up now has a time limit (CRSP798): the controller ends
		// the ask as failed a little after it, so the agent never works on for ever.
		limit := l.cfg.CleanNowLimit
		if limit <= 0 {
			limit = DefaultCleanNowLimit
		}
		deadline := time.Now().Add(limit)
		for {
			idle, waiting := l.cfg.Gate.HoldRunner(runner)
			if idle {
				run := l.cfg.CleanRunner
				if run == nil {
					run = func(f string) hooks.CleanResult { return l.runCleaner(f, deadline) }
				}
				res := run(folder)
				l.cfg.Logger.Info("clean up now", "runner", runner, "removed", len(res.Removed), "left", len(res.Failed))
				l.reportCleanFor(ctx, runner)
				return
			}
			if time.Now().After(deadline) {
				l.cfg.Logger.Warn("clean up now: the runner did not become idle in time", "runner", runner, "limit", limit)
				// The controller's ask ends with the real cause, not with its own
				// time limit (OPS123).
				l.reportBlocked(ctx, runner, blockedWords(runner, waiting, false))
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

// runCleaner is the real clean-up in agent mode: the settings come from the
// runner's own .env, so it works on the same _work folder the hook does.
func (l *link) runCleaner(folder string, deadline time.Time) hooks.CleanResult {
	env := readDotEnv(filepath.Join(folder, ".env"))
	getenv := func(k string) string { return env[k] }
	c := hooks.NewCleaner(getenv, hooks.PhaseCompleted, func(m string) { l.cfg.Logger.Info(m) })
	c.ByAgent = true
	c.Shared = nil
	// A locked folder is tried again with growing waits until the time limit
	// (CRSP798).
	c.Deadline = deadline
	c.Attempts = cleanNowAttempts
	return c.Clean()
}

// readDotEnv reads KEY=VALUE lines. Only the keys the clean-up needs matter;
// the account's temp folders are the runner's own and are not touched from here.
func readDotEnv(path string) map[string]string {
	out := map[string]string{}
	f, err := os.Open(path) //nolint:gosec // the runner folder the agent made
	if err != nil {
		return out
	}
	defer func() { _ = f.Close() }()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		k, v, ok := strings.Cut(strings.TrimSpace(sc.Text()), "=")
		if !ok || k == "" || strings.HasPrefix(k, "#") {
			continue
		}
		switch k {
		case "TMPDIR", "TEMP", "TMP", "RUNNER_TEMP":
			continue
		}
		out[k] = v
	}
	return out
}
