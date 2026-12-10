package agent

import (
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hygiene"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// CRSP717: a RunnerHygiene with clean_now makes the agent run the clean-up of
// that runner once, then report with cleaned_now set.
func TestCleanNowRunsTheCleanerAndReports(t *testing.T) {
	folder := t.TempDir()
	if err := hygiene.WriteKeep(sysFS{}, folder, true); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(folder, ".env"), []byte(hygiene.EnvRunnerDir+"="+folder+"\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	ran := make(chan string, 4)
	s := &sent{}
	reported := make(chan struct{}, 8)
	out := func(m *agentv1.SessionRequest) error {
		_ = s.out(m)
		for _, r := range m.GetRunnerClean().GetRunners() {
			if r.GetRunnerName() == "r1" && r.GetCleanedNow() {
				reported <- struct{}{}
			}
		}
		return nil
	}
	cfg := Config{
		Caches:         fixedRunners{{Name: "r1", Folder: folder}},
		DrainPollEvery: time.Millisecond,
		CleanRunner: func(f string) hooks.CleanResult {
			ran <- f
			return hooks.CleanResult{}
		},
	}
	cfg.Gate = NewGate(nil)
	cfg.defaults()
	l := &link{cfg: cfg, out: s.out, facts: &agentv1.Facts{Os: "linux"}}
	l.out = out
	m := &agentv1.RunnerHygiene{RunnerName: "r1", KeepDependencies: true, CleanNow: true}
	l.applyHygiene(context.Background(), m)
	l.applyHygiene(context.Background(), m) // a second answer while one runs starts no second clean-up
	select {
	case got := <-ran:
		if got != folder {
			t.Fatalf("cleaned %s", got)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("the clean-up did not run")
	}
	select {
	case <-reported:
	case <-time.After(5 * time.Second):
		t.Fatal("no report with cleaned_now")
	}
}

func cleanNowLink(t *testing.T, limit time.Duration, run func(string) hooks.CleanResult) (*link, string) {
	t.Helper()
	folder := t.TempDir()
	if err := hygiene.WriteKeep(sysFS{}, folder, true); err != nil {
		t.Fatal(err)
	}
	cfg := Config{
		Caches:         fixedRunners{{Name: "r1", Folder: folder}},
		DrainPollEvery: time.Millisecond,
		CleanNowLimit:  limit,
		CleanRunner:    run,
	}
	cfg.Gate = NewGate(nil)
	cfg.defaults()
	s := &sent{}
	return &link{cfg: cfg, out: s.out, facts: &agentv1.Facts{Os: "linux"}}, folder
}

// CRSP798: a runner that never goes idle (a job runs) does not keep the agent
// waiting for ever: at the time limit it stops, releases the runner and starts
// no clean-up.
func TestCleanNowStopsWaitingForAnIdleRunnerAtTheTimeLimit(t *testing.T) {
	called := make(chan struct{}, 1)
	l, _ := cleanNowLink(t, 30*time.Millisecond, func(string) hooks.CleanResult {
		called <- struct{}{}
		return hooks.CleanResult{}
	})
	l.cfg.Gate.running["job"] = machines.JobRef{RunnerName: "r1"}
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "r1", KeepDependencies: true, CleanNow: true})
	deadline := time.After(5 * time.Second)
	for {
		l.hyg.mu.Lock()
		running := l.hyg.active["clean|r1"]
		l.hyg.mu.Unlock()
		if !running {
			break
		}
		select {
		case <-deadline:
			t.Fatal("the clean-up wait never ended")
		case <-time.After(5 * time.Millisecond):
		}
	}
	select {
	case <-called:
		t.Error("a clean-up ran while a job was running")
	default:
	}
	// Asked again, it can start again.
	delete(l.cfg.Gate.running, "job")
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "r1", KeepDependencies: true, CleanNow: true})
	select {
	case <-called:
	case <-time.After(5 * time.Second):
		t.Fatal("the second ask did not run")
	}
}
