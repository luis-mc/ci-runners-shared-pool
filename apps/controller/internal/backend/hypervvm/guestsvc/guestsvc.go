// Package guestsvc is `crsp guest`: the service inside a Windows job VM. It
// listens on a Hyper-V socket, takes one job from the agent, starts the
// runner with the JIT config in the runner's own environment (never in a
// command line, a file or a log), forwards the runner's output and sends the
// exit code back (runners R5.160).
//
// The OS parts (the socket, the VM id) are injected, so the logic is tested
// without a VM.
package guestsvc

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"net"
	"os"
	"os/exec"
	"strconv"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/vmguest"
)

// RunnerDir is where the image keeps the runner.
const RunnerDir = `C:\actions-runner`

// Deps is what the service needs from the system.
type Deps struct {
	// Listen opens the Hyper-V socket of vmguest.ServiceID.
	Listen func() (net.Listener, error)
	// VMID reads the id of the VM this service runs in.
	VMID func() (string, error)
	// RunRunner starts the runner for one job; nil uses the real runner.
	RunRunner func(ctx context.Context, j vmguest.Job, log func(level, msg string)) vmguest.Result
}

// Run serves one job and returns. The VM is deleted after its job, so the
// service never serves a second one.
func Run(ctx context.Context, d Deps) error {
	if d.Listen == nil || d.VMID == nil {
		return errors.New("crsp guest runs only inside a Windows job VM")
	}
	id, err := d.VMID()
	if err != nil {
		return fmt.Errorf("read the VM id: %w", err)
	}
	ln, err := d.Listen()
	if err != nil {
		return fmt.Errorf("listen on the guest socket: %w", err)
	}
	defer func() { _ = ln.Close() }()
	stop := context.AfterFunc(ctx, func() { _ = ln.Close() })
	defer stop()
	conn, err := ln.Accept()
	if err != nil {
		return fmt.Errorf("accept the agent: %w", err)
	}
	h := d.RunRunner
	if h == nil {
		h = RunRealRunner
	}
	return vmguest.Serve(ctx, conn, id, h)
}

// Env builds the runner's environment for a job: the JIT config, the job size
// and the extra values. The parent environment is kept.
func Env(base []string, j vmguest.Job) []string {
	env := append([]string(nil), base...)
	env = append(env,
		"ACTIONS_RUNNER_INPUT_JITCONFIG="+j.JITConfig,
		"CI_MAX_PARALLEL="+strconv.Itoa(j.CPUs),
		"CRSP_JOB_MEMORY_MB="+strconv.Itoa(j.MemoryMB),
	)
	if j.CacheDisk {
		env = append(env, "CI_TOOLS_DIR="+CacheMount+`\tools`, "CARGO_TARGET_DIR="+CacheMount+`\target`, "RUNNER_TOOL_CACHE="+CacheMount+`\toolcache`)
	}
	for k, v := range j.Env {
		env = append(env, k+"="+v)
	}
	return env
}

// CacheMount is the folder where the cache disk is mounted in the guest.
const CacheMount = `E:\crsp-cache`

// MountCache makes the attached cache disk the E: drive: it formats a raw disk
// once and creates CacheMount. Windows sets it; nil means no mount is possible.
var MountCache func(ctx context.Context) error

// PrepareCache mounts the cache disk of a job that has one. A disk that cannot
// be mounted is a cache miss, never a failed job: the job runs with CacheDisk
// off and the runner's default folders (caches R5.43).
func PrepareCache(ctx context.Context, j vmguest.Job, log func(level, msg string)) vmguest.Job {
	if !j.CacheDisk {
		return j
	}
	if MountCache == nil {
		log("warn", "the cache disk cannot be mounted here; the job runs with no cache")
		j.CacheDisk = false
		return j
	}
	if err := MountCache(ctx); err != nil {
		log("warn", "the cache disk could not be mounted; the job runs with no cache: "+err.Error())
		j.CacheDisk = false
	}
	return j
}

// RunRealRunner starts the runner and forwards its lines.
func RunRealRunner(ctx context.Context, j vmguest.Job, log func(level, msg string)) vmguest.Result {
	j = PrepareCache(ctx, j, log)
	cmd := exec.CommandContext(ctx, RunnerDir+`\run.cmd`) //nolint:gosec // fixed path in the image
	cmd.Dir = RunnerDir
	cmd.Env = Env(os.Environ(), j)
	out, err := cmd.StdoutPipe()
	if err != nil {
		return vmguest.Result{ExitCode: 1, Error: err.Error()}
	}
	cmd.Stderr = cmd.Stdout
	if err := cmd.Start(); err != nil {
		return vmguest.Result{ExitCode: 1, Error: "start the runner: " + err.Error()}
	}
	sc := bufio.NewScanner(out)
	sc.Buffer(make([]byte, 64<<10), 1<<20)
	for sc.Scan() {
		log("info", sc.Text())
	}
	if err := cmd.Wait(); err != nil {
		var ee *exec.ExitError
		if errors.As(err, &ee) {
			return vmguest.Result{ExitCode: ee.ExitCode()}
		}
		return vmguest.Result{ExitCode: 1, Error: err.Error()}
	}
	return vmguest.Result{}
}
