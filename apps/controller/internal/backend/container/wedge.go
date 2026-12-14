package container

import (
	"context"
	"errors"
	"strings"
	"time"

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

// wedgeProbeLimit is how long the one probe after a call that ended by its time
// limit may take. It always ends: the probe has its own context.
const wedgeProbeLimit = 10 * time.Second

// wedgeCommands are the engine calls that go to one container and can show the
// wedge (also by hanging until their time limit).
func wedgeCommands(c string) bool {
	switch c {
	case "exec", "restart", "stop", "kill", "rm", "inspect":
		return true
	}
	return false
}

// containerOf names the container an engine call goes to: the first word after
// exec that is no flag, else the last word.
func containerOf(args []string) string {
	if len(args) < 2 {
		return ""
	}
	if args[0] == "exec" {
		for i := 1; i < len(args); i++ {
			if !strings.HasPrefix(args[i], "-") {
				return args[i]
			}
		}
		return ""
	}
	return args[len(args)-1]
}

// endedByLimit is true for a call that was ended by its time limit or its
// cancel: no engine text, only the killed process.
func endedByLimit(ctx context.Context, err error) bool {
	if err == nil {
		return false
	}
	return errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled) || ctx.Err() != nil
}

// probeWedge asks the pool container once, in short, whether it answers. A
// hung `docker exec` that ends by its limit says nothing by itself: a slow
// engine and a stuck container look the same until this probe. The probe runs
// on its own context, so it ends even when the call's context is done.
func (b *Backend) probeWedge(name string) bool {
	ctx, cancel := context.WithTimeout(context.Background(), b.wedgeProbeLimit())
	defer cancel()
	probe := b.wedgeProbe
	if probe == nil {
		probe = func(ctx context.Context, name string) (sys.Result, error) {
			return b.eng.Run(ctx, "exec", name, "true")
		}
	}
	type answer struct {
		res sys.Result
		err error
	}
	done := make(chan answer, 1)
	go func() { r, e := probe(ctx, name); done <- answer{r, e} }()
	select {
	case a := <-done:
		if a.err != nil {
			return endedByLimit(ctx, a.err) || IsPoolWedgedText(a.err.Error())
		}
		return a.res.ExitCode != 0 && IsPoolWedgedText(a.res.Stderr+" "+a.res.Stdout)
	case <-ctx.Done():
		return true // the probe itself hangs
	}
}

func (b *Backend) wedgeProbeLimit() time.Duration {
	if b.wedgeProbeFor > 0 {
		return b.wedgeProbeFor
	}
	return wedgeProbeLimit
}

// noteWedge looks at the answer of one engine call that goes to a container
// (exec, restart, stop, kill, rm). A stuck one becomes the wedge error and sets
// the state; a good exec clears the state.
func (b *Backend) noteWedge(ctx context.Context, args []string, res sys.Result, err error) (sys.Result, error) {
	if len(args) == 0 {
		return res, err
	}
	if !wedgeCommands(args[0]) {
		return res, err
	}
	if args[0] == "inspect" && !endedByLimit(ctx, err) {
		return res, err
	}
	// A call that ended by its time limit has no engine text. One short probe
	// tells a slow engine from a stuck container; an answer keeps the error.
	if endedByLimit(ctx, err) {
		if name := containerOf(args); name != "" && b.probeWedge(name) {
			b.wedged.Store(true)
			return res, &PoolWedgedError{}
		}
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
