package load

import (
	"context"
	"errors"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/userexec"
	"io/fs"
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
// program that was killed at the limit did not run to its end: not ok, with TimedOut set.
func (p OSProbe) Run(argv []string) (Result, bool) { return p.RunLimit(argv, ProbeLimit) }

// RunLimit is Run with a limit of the caller's. The whole process tree is stopped at the limit
// and the pipes are given PipeWait, so a silent engine never leaves a stuck process behind.
func (OSProbe) RunLimit(argv []string, limit time.Duration) (Result, bool) {
	// One wsl.exe at a time, with a back-off after a silent one (CRSP857): a stuck WSL never gets more probes.
	var res Result
	var ok bool
	blocked, abandoned := userexec.Guard(argv[0], !isShutdown(argv), limit+PipeWait+time.Second, func() bool {
		res, ok = runLimit(argv, limit)
		return res.TimedOut
	})
	if blocked {
		return Result{TimedOut: true, Waiting: true}, false
	}
	if abandoned {
		return Result{TimedOut: true}, false
	}
	return res, ok
}

// isShutdown is true for `wsl --shutdown`, a fix the owner asked for; it is not held back by the back-off.
func isShutdown(argv []string) bool {
	for _, a := range argv[1:] {
		if a == "--shutdown" {
			return true
		}
	}
	return false
}

func runLimit(argv []string, limit time.Duration) (Result, bool) {
	ctx, cancel := context.WithTimeout(context.Background(), limit)
	defer cancel()
	cmd := exec.CommandContext(ctx, argv[0], argv[1:]...) //nolint:gosec // fixed argv, no user input
	cmd.WaitDelay = PipeWait
	userexec.KillTree(cmd)
	// wsl belongs to the signed-in user: it refuses to run as the service account.
	release, _ := userexec.Apply(cmd)
	defer release()
	out, err := cmd.Output()
	if ctx.Err() != nil {
		return Result{TimedOut: true}, false
	}
	if err != nil {
		if ee, ok := err.(*exec.ExitError); ok {
			return Result{Code: ee.ExitCode(), Out: string(out)}, true
		}
		if errors.Is(err, exec.ErrNotFound) || errors.Is(err, fs.ErrNotExist) {
			return Result{}, false
		}
		return Result{LaunchFailed: true}, false
	}
	return Result{Out: string(out)}, true
}

// NumCPU implements Probe.
func (OSProbe) NumCPU() int { return runtime.NumCPU() }

// Now implements Probe.
func (OSProbe) Now() time.Time { return time.Now() }
