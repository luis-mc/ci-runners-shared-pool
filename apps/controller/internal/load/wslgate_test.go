//go:build !windows

package load

import (
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/userexec"
)

// fakeWSL puts a slow "wsl" on PATH that logs each start, so a test counts the wsl.exe processes that were started.
func fakeWSL(t *testing.T, sleep string) string {
	t.Helper()
	dir := t.TempDir()
	log := filepath.Join(dir, "starts.log")
	script := "#!/bin/sh\necho start >> '" + log + "'\nexec sleep " + sleep + "\n"
	if err := os.WriteFile(filepath.Join(dir, "wsl"), []byte(script), 0o755); err != nil { //nolint:gosec // test script
		t.Fatal(err)
	}
	t.Setenv("PATH", dir+string(os.PathListSeparator)+os.Getenv("PATH"))
	oldWait := PipeWait
	PipeWait = 100 * time.Millisecond
	t.Cleanup(func() { PipeWait = oldWait })
	userexec.ResetGate()
	t.Cleanup(userexec.ResetGate)
	return log
}

func starts(t *testing.T, log string) int {
	b, _ := os.ReadFile(log)
	n := 0
	for _, c := range b {
		if c == '\n' {
			n++
		}
	}
	return n
}

// CRSP857: a silent wsl.exe times out, is killed, and no second wsl.exe starts while the back-off lasts.
func TestWSLProbeDoesNotPileUpAfterATimeout(t *testing.T) {
	log := fakeWSL(t, "30")
	res, ok := OSProbe{}.RunLimit([]string{"wsl", "--status"}, 300*time.Millisecond)
	if ok || !res.TimedOut || res.Waiting {
		t.Fatalf("first probe: %+v ok=%v", res, ok)
	}
	for i := 0; i < 5; i++ {
		res, ok = OSProbe{}.Run([]string{"wsl", "-l", "-v"})
		if ok || !res.TimedOut || !res.Waiting {
			t.Fatalf("probe %d must wait without starting wsl: %+v ok=%v", i, res, ok)
		}
	}
	if n := starts(t, log); n != 1 {
		t.Fatalf("wsl.exe started %d times, want 1", n)
	}
}

// CRSP857: the back-off ends and the next probe runs; success resets it.
func TestWSLProbeRunsAgainAfterTheBackoff(t *testing.T) {
	log := fakeWSL(t, "30")
	oldStart, oldNow := userexec.BackoffStart, userexec.Now
	t.Cleanup(func() { userexec.BackoffStart, userexec.Now = oldStart, oldNow })
	now := time.Now()
	userexec.Now = func() time.Time { return now }
	userexec.BackoffStart = time.Minute
	OSProbe{}.RunLimit([]string{"wsl", "--status"}, 200*time.Millisecond)
	now = now.Add(30 * time.Second)
	if res, _ := (OSProbe{}).RunLimit([]string{"wsl", "--status"}, 200*time.Millisecond); !res.Waiting {
		t.Fatalf("inside the back-off: %+v", res)
	}
	now = now.Add(time.Minute)
	if res, _ := (OSProbe{}).RunLimit([]string{"wsl", "--status"}, 200*time.Millisecond); res.Waiting || !res.TimedOut {
		t.Fatalf("after the back-off the probe runs (and times out again): %+v", res)
	}
	if n := starts(t, log); n != 2 {
		t.Fatalf("wsl.exe started %d times, want 2", n)
	}
	// the second silence doubles the back-off: 2 minutes
	now = now.Add(90 * time.Second)
	if res, _ := (OSProbe{}).RunLimit([]string{"wsl", "--status"}, 200*time.Millisecond); !res.Waiting {
		t.Fatalf("back-off doubled: %+v", res)
	}
}

// CRSP857: other programs are not held by the wsl gate, and a good wsl answer clears the back-off.
func TestWSLGateLeavesOtherProgramsAlone(t *testing.T) {
	fakeWSL(t, "30")
	OSProbe{}.RunLimit([]string{"wsl", "--status"}, 200*time.Millisecond)
	res, ok := OSProbe{}.Run([]string{"sh", "-c", "echo hi"})
	if !ok || res.Out != "hi\n" {
		t.Fatalf("sh while wsl waits: %+v ok=%v", res, ok)
	}
}

func TestWSLQuickAnswerResetsTheBackoff(t *testing.T) {
	log := fakeWSL(t, "0")
	for i := 0; i < 3; i++ {
		if res, ok := (OSProbe{}).Run([]string{"wsl", "--status"}); !ok || res.Waiting {
			t.Fatalf("probe %d: %+v ok=%v", i, res, ok)
		}
	}
	if n := starts(t, log); n != 3 {
		t.Fatalf("started %d, want 3", n)
	}
}
