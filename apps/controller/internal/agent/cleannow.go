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
		for {
			if idle, _ := l.cfg.Gate.HoldRunner(runner); idle {
				run := l.cfg.CleanRunner
				if run == nil {
					run = l.runCleaner
				}
				res := run(folder)
				l.cfg.Logger.Info("clean up now", "runner", runner, "removed", len(res.Removed), "left", len(res.Failed))
				l.reportCleanFor(ctx, runner)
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
func (l *link) runCleaner(folder string) hooks.CleanResult {
	env := readDotEnv(filepath.Join(folder, ".env"))
	getenv := func(k string) string { return env[k] }
	c := hooks.NewCleaner(getenv, hooks.PhaseCompleted, func(m string) { l.cfg.Logger.Info(m) })
	c.ByAgent = true
	c.Shared = nil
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
