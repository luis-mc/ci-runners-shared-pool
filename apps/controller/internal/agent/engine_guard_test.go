package agent

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

// engineCLIs are the container-engine commands no unit test of this package may start (CRSP668). On a PC whose
// engine hangs they would hang the test; every test goes through a fake Sys instead.
var engineCLIs = []string{"docker", "podman", "nerdctl", "wsl"}

// TestMain puts a tripwire in front of every engine command on PATH. The tripwire exits at once and writes a line to
// a file; a run that finds a line fails, whatever the test that started it. It also keeps a hung real engine out of
// the run.
func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "crsp-noengine-")
	if err != nil {
		fmt.Fprintln(os.Stderr, "engine guard:", err)
		os.Exit(1)
	}
	hits := filepath.Join(dir, "hits.log")
	ext, body := "", "#!/bin/sh\necho \"$0 $*\" >> '"+hits+"'\nexit 127\n"
	if runtime.GOOS == "windows" {
		ext, body = ".bat", "@echo %0 %* >> \""+hits+"\"\r\n@exit /b 127\r\n"
	}
	for _, n := range engineCLIs {
		if err := os.WriteFile(filepath.Join(dir, n+ext), []byte(body), 0o755); err != nil { //nolint:gosec // test tripwire must be executable
			fmt.Fprintln(os.Stderr, "engine guard:", err)
			os.Exit(1)
		}
	}
	_ = os.Setenv("PATH", dir+string(os.PathListSeparator)+os.Getenv("PATH"))
	code := m.Run()
	if b, _ := os.ReadFile(hits); len(strings.TrimSpace(string(b))) > 0 { //nolint:gosec // our own temp file
		fmt.Fprintf(os.Stderr, "FAIL: a test reached a real engine command (use a fake Sys):\n%s", b)
		code = 1
	}
	_ = os.RemoveAll(dir)
	os.Exit(code)
}
