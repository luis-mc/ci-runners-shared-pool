package container

import (
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// A wedged pool container (OPS120). A process of the pool that sits in the D
// state (uninterruptible disk sleep) cannot be ended, not even by SIGKILL. The
// engine then cannot stop the container ("tried to kill container, but did not
// receive an exit event"), still reports it Up, and every `docker exec` fails
// ("failed to open /proc/<pid>/ns/ipc: No such file or directory"). Nothing
// crsp does inside or beside that container helps; only a restart of Docker
// Desktop (the WSL VM) clears it. crsp says so, with that one fix, in place of
// "offline" or "stat the pool volumes".

// PoolWedgedMarker starts the reason, so the controller can tell it from other
// failures by its words and show the fix (see runners.IsPoolWedgedReason).
const PoolWedgedMarker = "Docker is stuck"

// PoolWedgedReason is the whole plain reason and the one fix.
const PoolWedgedReason = PoolWedgedMarker + ": a process in the Linux pool cannot be ended, so the pool container does not answer. " +
	"Restart Docker Desktop (quit it and start it again). crsp starts the Linux runners again by itself afterwards."

// PoolWedgedError is the error of any engine call that shows the wedge.
type PoolWedgedError struct{}

func (*PoolWedgedError) Error() string { return PoolWedgedReason }

// IsPoolWedgedText reads the engine's answer for the two signs of the wedge:
// the restart that gets no exit event, and the exec that cannot open the
// namespace files of a process in /proc.
func IsPoolWedgedText(s string) bool {
	l := strings.ToLower(s)
	if strings.Contains(l, "did not receive an exit event") {
		return true
	}
	return strings.Contains(l, "failed to open /proc/") && strings.Contains(l, "/ns/") && strings.Contains(l, "no such file or directory")
}

// IsPoolWedgedReason is true for a reason that PoolWedgedReason made.
func IsPoolWedgedReason(s string) bool {
	return strings.HasPrefix(strings.TrimSpace(s), PoolWedgedMarker)
}

// PoolWedged says whether the last call that reached the pool container showed
// the wedge. A later good answer clears it.
func (b *Backend) PoolWedged() bool { return b.wedged.Load() }

// noteWedge looks at the answer of one engine call that goes to a container
// (exec, restart, stop, kill, rm). A stuck one becomes the wedge error and sets
// the state; a good exec clears the state.
func (b *Backend) noteWedge(args []string, res sys.Result, err error) (sys.Result, error) {
	if len(args) == 0 {
		return res, err
	}
	switch args[0] {
	case "exec", "restart", "stop", "kill", "rm":
	default:
		return res, err
	}
	if err == nil && res.ExitCode == 0 {
		if args[0] == "exec" {
			b.wedged.Store(false)
		}
		return res, err
	}
	text := res.Stderr + " " + res.Stdout
	if err != nil {
		text += " " + err.Error()
	}
	if IsPoolWedgedText(text) {
		b.wedged.Store(true)
		return res, &PoolWedgedError{}
	}
	return res, err
}
