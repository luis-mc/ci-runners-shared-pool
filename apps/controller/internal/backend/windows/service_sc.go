package windows

import (
	"context"
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// Windows error codes sc.exe returns (CRSP716).
const (
	scNotExist      = 1060 // ERROR_SERVICE_DOES_NOT_EXIST
	scMarkedDelete  = 1072 // ERROR_SERVICE_MARKED_FOR_DELETE
	scNotActive     = 1062 // ERROR_SERVICE_NOT_ACTIVE
	scServicePrefix = "CRSP runner "
)

// scWaitSteps and scWaitStep bound each wait of the sc.exe removal: 30 steps
// of one second.
const (
	scWaitSteps = 30
	scWaitStep  = time.Second
)

var (
	scStateRe = regexp.MustCompile(`(?m)^\s*STATE\s*:\s*(\d+)`)
	scPIDRe   = regexp.MustCompile(`(?m)^\s*PID\s*:\s*(\d+)`)
	scPathRe  = regexp.MustCompile(`(?m)^\s*BINARY_PATH_NAME\s*:\s*(.*?)\s*$`)
	scDispRe  = regexp.MustCompile(`(?m)^\s*DISPLAY_NAME\s*:\s*(.*?)\s*$`)
)

// sc runs sc.exe with the arguments. A non-zero exit is a result, not an error.
func (b *Backend) sc(ctx context.Context, args ...string) (sys.Result, error) {
	return b.d.Cmd.Run(ctx, sys.Command{Name: "sc.exe", Args: args})
}

func (b *Backend) scSleep(ctx context.Context) {
	if b.d.Sleep != nil {
		b.d.Sleep(ctx, scWaitStep)
		return
	}
	select {
	case <-ctx.Done():
	case <-time.After(scWaitStep):
	}
}

// scState reads the state number of a service (1 stopped, 4 running, ...) and
// reports gone when Windows says the service does not exist. An answer that
// carries no state (an empty reply) counts as gone too: there is nothing to
// stop.
func (b *Backend) scState(ctx context.Context, name string) (state int, gone bool, err error) {
	res, err := b.sc(ctx, "queryex", name)
	if err != nil {
		return 0, false, fmt.Errorf("sc queryex: %w", err)
	}
	if res.ExitCode == scNotExist {
		return 0, true, nil
	}
	if res.ExitCode != 0 {
		return 0, false, fmt.Errorf("sc queryex %s exited %d: %s", name, res.ExitCode, b.redact(plainError(res.Stderr, res.Stdout)))
	}
	m := scStateRe.FindStringSubmatch(res.Stdout)
	if m == nil {
		return 0, true, nil
	}
	n, _ := strconv.Atoi(m[1])
	return n, false, nil
}

// removeOwnServiceSC makes sure no service of crsp's own stands under name:
// absent goes on; crsp's own (display name starts with "CRSP runner " or the
// binary is under the runners folder) is stopped, waited for until stopped (a
// wrapper process that does not stop is ended by its id), deleted with sc.exe
// and waited for until gone. A service of another program is never touched
// (ErrServiceForeign); one that stays marked for deletion is ErrServiceStuck
// with a plain sentence (CRSP716).
func (b *Backend) removeOwnServiceSC(ctx context.Context, name string) error {
	if name == "" {
		return nil
	}
	state, gone, err := b.scState(ctx, name)
	if err != nil || gone {
		return err
	}
	qc, err := b.sc(ctx, "qc", name)
	if err != nil {
		return fmt.Errorf("sc qc: %w", err)
	}
	if qc.ExitCode == scNotExist {
		return nil
	}
	if qc.ExitCode != 0 {
		return fmt.Errorf("sc qc %s exited %d: %s", name, qc.ExitCode, b.redact(plainError(qc.Stderr, qc.Stdout)))
	}
	path, disp := "", ""
	if m := scPathRe.FindStringSubmatch(qc.Stdout); m != nil {
		path = strings.Trim(m[1], `"`)
	}
	if m := scDispRe.FindStringSubmatch(qc.Stdout); m != nil {
		disp = m[1]
	}
	if !b.ownService(disp, path) {
		return fmt.Errorf("%w: the Windows service %s belongs to another program (%s); crsp did not touch it", ErrServiceForeign, name, path)
	}
	if state != 1 {
		if err := b.scStopAndWait(ctx, name); err != nil {
			return err
		}
	}
	del, err := b.sc(ctx, "delete", name)
	if err != nil {
		return fmt.Errorf("sc delete: %w", err)
	}
	if del.ExitCode != 0 && del.ExitCode != scNotExist && del.ExitCode != scMarkedDelete {
		return fmt.Errorf("sc delete %s exited %d: %s", name, del.ExitCode, b.redact(plainError(del.Stderr, del.Stdout)))
	}
	for i := 0; i < scWaitSteps; i++ {
		_, gone, err := b.scState(ctx, name)
		if err != nil {
			return err
		}
		if gone {
			b.log("service", "removed the old service "+name+" with sc.exe")
			return nil
		}
		b.scSleep(ctx)
	}
	return fmt.Errorf("%w: the Windows service %s is still marked for deletion after %d seconds; close Services and the Task Manager, then try again", ErrServiceStuck, name, scWaitSteps)
}

// ownService tells crsp's own service from another program's.
func (b *Backend) ownService(display, binary string) bool {
	if strings.HasPrefix(display, scServicePrefix) {
		return true
	}
	root := strings.TrimRight(b.cfg.Root, `\`)
	return root != "" && len(binary) > len(root) && strings.EqualFold(binary[:len(root)+1], root+`\`)
}

// scStopAndWait stops the service and waits until Windows says stopped; the
// wrapper process that is still alive after the wait is ended by its id.
func (b *Backend) scStopAndWait(ctx context.Context, name string) error {
	res, err := b.sc(ctx, "stop", name)
	if err != nil {
		return fmt.Errorf("sc stop: %w", err)
	}
	if res.ExitCode != 0 && res.ExitCode != scNotActive && res.ExitCode != scNotExist {
		b.log("service", fmt.Sprintf("sc stop %s exited %d: %s", name, res.ExitCode, b.redact(plainError(res.Stderr, res.Stdout))))
	}
	for pass := 0; pass < 2; pass++ {
		for i := 0; i < scWaitSteps; i++ {
			state, gone, err := b.scState(ctx, name)
			if err != nil {
				return err
			}
			if gone || state == 1 {
				return nil
			}
			b.scSleep(ctx)
		}
		if pass == 1 {
			break
		}
		// Still not stopped: end the wrapper by the id the service reports.
		q, err := b.sc(ctx, "queryex", name)
		if err != nil {
			return fmt.Errorf("sc queryex: %w", err)
		}
		m := scPIDRe.FindStringSubmatch(q.Stdout)
		if m == nil || m[1] == "0" {
			continue
		}
		b.log("service", "the service "+name+" did not stop; ending its process "+m[1])
		if _, err := b.d.Cmd.Run(ctx, sys.Command{Name: "taskkill.exe", Args: []string{"/PID", m[1], "/F"}}); err != nil {
			return fmt.Errorf("end service process %s: %w", m[1], err)
		}
	}
	return fmt.Errorf("the Windows service %s did not stop after %d seconds; stop it in Services, then try again", name, 2*scWaitSteps)
}
