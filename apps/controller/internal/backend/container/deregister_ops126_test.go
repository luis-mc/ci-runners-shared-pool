package container

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

// OPS126: a registration whose state folder is gone has nothing on the machine
// to deregister with. The script does not fail on cd; it says the state is gone
// and ends 0, so the removal goes on and the controller deletes the
// registration on GitHub with its own access.
func TestDeregisterScriptWithoutAStateFolderSaysSoAndEndsZero(t *testing.T) {
	linuxScript(t)
	dir := t.TempDir()
	cmd := exec.CommandContext(t.Context(), "sh", "-c", deregisterScript, "sh", dir, "gone-r1")
	cmd.Stdin = strings.NewReader("rem-tok\n")
	out, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("script failed: %v: %s", err, out)
	}
	if !strings.Contains(string(out), "runner state is gone") {
		t.Errorf("output %q does not say the state is gone", out)
	}
}

// OPS126: with its state folder, the script still runs config.sh remove there
// with the token.
func TestDeregisterScriptRunsConfigRemoveInTheStateFolder(t *testing.T) {
	linuxScript(t)
	dir := t.TempDir()
	run := filepath.Join(dir, "p1")
	if err := os.MkdirAll(run, 0o755); err != nil {
		t.Fatal(err)
	}
	script := "#!/bin/sh\necho \"$1 $ACTIONS_RUNNER_INPUT_TOKEN\" > called\n"
	if err := os.WriteFile(filepath.Join(run, "config.sh"), []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	cmd := exec.CommandContext(t.Context(), "sh", "-c", deregisterScript, "sh", dir, "p1")
	cmd.Stdin = strings.NewReader("rem-tok\n")
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("script failed: %v: %s", err, out)
	}
	got, err := os.ReadFile(filepath.Join(run, "called"))
	if err != nil || strings.TrimSpace(string(got)) != "remove rem-tok" {
		t.Errorf("config.sh called with %q (%v)", got, err)
	}
}

// linuxScript skips off Linux: the script runs in the pool container.
func linuxScript(t *testing.T) {
	t.Helper()
	if runtime.GOOS != "linux" {
		t.Skip("the container scripts run on Linux")
	}
}
