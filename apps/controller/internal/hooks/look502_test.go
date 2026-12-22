package hooks

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler"
)

// LOOK502: a hook started inside the job's folder leaves it, so the folder can go.
func TestCleanerLeavesTheJobFolder(t *testing.T) {
	runner := t.TempDir()
	work := filepath.Join(runner, "_work")
	ws := filepath.Join(work, "repo", "repo")
	if err := os.MkdirAll(ws, 0o755); err != nil {
		t.Fatal(err)
	}
	t.Chdir(ws)
	(&Cleaner{}).leave(work, runner)
	cwd, _ := os.Getwd()
	want, _ := filepath.EvalSymlinks(runner)
	got, _ := filepath.EvalSymlinks(cwd)
	if got != want {
		t.Fatalf("cwd %q, want %q", got, want)
	}
}

type noQueue struct{}

func (noQueue) Hello(context.Context) (Hello, error) { return Hello{}, ErrNoQueue }
func (noQueue) Gate(context.Context, scheduler.GateRequest) (scheduler.Decision, error) {
	return scheduler.Decision{}, ErrNoQueue
}
func (noQueue) Beat(context.Context, string, string, scheduler.Load) (scheduler.Decision, error) {
	return scheduler.Decision{}, ErrNoQueue
}
func (noQueue) Cancel(context.Context, string, string) error { return ErrNoQueue }
func (noQueue) Release(context.Context, string, scheduler.JobRef, []string) ([]scheduler.Freed, error) {
	return nil, ErrNoQueue
}

// LOOK502: an agent that keeps no queue link is not "not reachable": no warning on the job.
func TestNoQueueIsNotAWarning(t *testing.T) {
	var reports, logs []string
	RunJobDone(context.Background(), DoneConfig{Client: noQueue{}, KeepWork: true,
		Report: func(s string) { reports = append(reports, s) }, Log: func(s string) { logs = append(logs, s) }})
	if len(reports) != 0 {
		t.Fatalf("reported %v", reports)
	}
	if !strings.Contains(strings.Join(logs, "\n"), "keeps no queue link") {
		t.Fatalf("log %v", logs)
	}
}
