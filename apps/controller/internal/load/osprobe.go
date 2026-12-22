package load

import (
	"context"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/userexec"
	"os"
	"os/exec"
	"runtime"
	"time"
)

// OSProbe is the real Probe.
type OSProbe struct{}

var _ Probe = OSProbe{}

// GOOS implements Probe.
func (OSProbe) GOOS() string { return runtime.GOOS }

// ReadFile implements Probe.
func (OSProbe) ReadFile(path string) (string, error) {
	b, err := os.ReadFile(path) //nolint:gosec // fixed OS paths
	return string(b), err
}

// Exists implements Probe.
func (OSProbe) Exists(path string) bool { _, err := os.Stat(path); return err == nil }

// ProbeLimit is how long Run lets a program run, and PipeWait how long it then
// still waits for the output pipes. A program such as `docker` of a hung engine
// can leave a child that holds the pipes: without PipeWait the kill at the
// limit would not end the call (CRSP665).
var (
	ProbeLimit = 10 * time.Second
	PipeWait   = 2 * time.Second
)

// Run implements Probe. It runs argv with a limit (ProbeLimit, plus PipeWait for the pipes) and no shell. A
// program that was killed at the limit did not run to its end: not ok.
func (OSProbe) Run(argv []string) (Result, bool) {
	ctx, cancel := context.WithTimeout(context.Background(), ProbeLimit)
	defer cancel()
	cmd := exec.CommandContext(ctx, argv[0], argv[1:]...) //nolint:gosec // fixed argv, no user input
	cmd.WaitDelay = PipeWait
	// wsl belongs to the signed-in user: it refuses to run as the service account.
	release, _ := userexec.Apply(cmd)
	defer release()
	out, err := cmd.Output()
	if ctx.Err() != nil {
		return Result{}, false
	}
	if err != nil {
		if ee, ok := err.(*exec.ExitError); ok {
			return Result{Code: ee.ExitCode(), Out: string(out)}, true
		}
		return Result{}, false
	}
	return Result{Out: string(out)}, true
}

// NumCPU implements Probe.
func (OSProbe) NumCPU() int { return runtime.NumCPU() }

// Now implements Probe.
func (OSProbe) Now() time.Time { return time.Now() }
