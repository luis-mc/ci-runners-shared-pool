package windows

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// defaultStopWait is how long a service gets to stop before its own process
// is ended.
const defaultStopWait = 20 * time.Second

// killWaitSteps is how many one-second looks follow the end of the process.
const killWaitSteps = 10

// taskNotFound is the taskkill exit code for a process that is already gone.
const taskNotFound = 128

func (b *Backend) stopWait() time.Duration {
	if b.cfg.StopWait > 0 {
		return b.cfg.StopWait
	}
	return defaultStopWait
}

// stopServiceBounded asks the service to stop and waits a bounded time. A
// service that still runs then has its own process tree ended (by the process
// id Windows reports for it, never by name), and is looked at again. A service
// that is gone or stopped counts as done.
func (b *Backend) stopServiceBounded(ctx context.Context, name string) error {
	res, err := b.ps(ctx, scriptStopService, map[string]string{"CRSP_SERVICE": name}, nil)
	if err != nil {
		return fmt.Errorf("stop: %w", err)
	}
	if res.ExitCode != 0 {
		return fmt.Errorf("stop: powershell exited %d: %s", res.ExitCode, b.redact(plainError(res.Stderr, res.Stdout)))
	}
	if !strings.Contains(res.Stdout, "stop-requested") {
		return nil // gone or already stopped
	}
	wait := b.stopWait()
	steps := int((wait + scWaitStep - 1) / scWaitStep)
	stopped, err := b.waitStopped(ctx, name, steps)
	if err != nil || stopped {
		return err
	}
	why := fmt.Sprintf("the service %s did not stop in %ds", name, int(wait/time.Second))
	q, err := b.sc(ctx, "queryex", name)
	if err != nil {
		return fmt.Errorf("stop: %s; its process could not be read: %w", why, err)
	}
	if q.ExitCode == scNotExist {
		return nil
	}
	m := scPIDRe.FindStringSubmatch(q.Stdout)
	if m == nil || strings.TrimLeft(m[1], "0") == "" {
		return fmt.Errorf("stop: %s and Windows names no process of it to end", why)
	}
	pid := m[1]
	// /T ends the service process and what it started; nothing else.
	k, err := b.d.Cmd.Run(ctx, sys.Command{Name: "taskkill.exe", Args: []string{"/PID", pid, "/T", "/F"}})
	if err != nil {
		return fmt.Errorf("stop: %s; its process %s could not be ended: %w", why, pid, err)
	}
	if k.ExitCode != 0 && k.ExitCode != taskNotFound {
		return fmt.Errorf("stop: %s; its process %s could not be ended: %s", why, pid, b.redact(plainError(k.Stderr, k.Stdout)))
	}
	stopped, err = b.waitStopped(ctx, name, killWaitSteps)
	if err != nil {
		return err
	}
	if !stopped {
		return fmt.Errorf("stop: %s; its process %s was ended but the service still does not show as stopped", why, pid)
	}
	b.log("service", fmt.Sprintf("%s; its process %s was ended", why, pid))
	return nil
}

// waitStopped looks at the service up to steps times, a second apart, and
// reports whether it is stopped or gone.
func (b *Backend) waitStopped(ctx context.Context, name string, steps int) (bool, error) {
	for i := 0; i < steps; i++ {
		state, gone, err := b.scState(ctx, name)
		if err != nil {
			return false, fmt.Errorf("stop: %w", err)
		}
		if gone || state == 1 {
			return true, nil
		}
		if ctx.Err() != nil {
			return false, ctx.Err()
		}
		b.scSleep(ctx)
	}
	state, gone, err := b.scState(ctx, name)
	if err != nil {
		return false, fmt.Errorf("stop: %w", err)
	}
	return gone || state == 1, nil
}

// deleteService stops the service (bounded) and deletes its entry. A service
// that is already gone is done. A deleted service keeps its mark, so a stale
// service list never starts it again.
func (b *Backend) deleteService(ctx context.Context, name string) error {
	b.markRemoving(name)
	if err := b.stopServiceBounded(ctx, name); err != nil {
		return fmt.Errorf("delete service %s: %w", name, err)
	}
	if err := b.psOK(ctx, "delete service", scriptDeleteService, map[string]string{"CRSP_SERVICE": name}, nil); err != nil {
		return err
	}
	b.markRemoving(name)
	return nil
}
