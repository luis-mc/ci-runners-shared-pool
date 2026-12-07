package agent

import (
	"context"
	"errors"
	"fmt"
	"net"
	"os"
	"os/user"
	"path/filepath"
	"strconv"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler"
)

// hookAgent is what the agent answers a native runner's hooks (runners R5.205
// d). It serves the database of each job. The gate calls of the hook are not
// forwarded to the controller by this agent: they answer "not reachable", so
// the hook waits on local load only, as it does when no agent listens (R5.23).
type hookAgent struct{ db *JobDatabase }

var (
	_ hooks.Client      = hookAgent{}
	_ hooks.JobDBClient = hookAgent{}
)

func (hookAgent) Hello(context.Context) (hooks.Hello, error) {
	return hooks.Hello{}, hooks.ErrUnreachable
}

func (hookAgent) Gate(context.Context, scheduler.GateRequest) (scheduler.Decision, error) {
	return scheduler.Decision{}, hooks.ErrUnreachable
}

func (hookAgent) Beat(context.Context, string, string, scheduler.Load) (scheduler.Decision, error) {
	return scheduler.Decision{}, hooks.ErrUnreachable
}

func (hookAgent) Cancel(context.Context, string, string) error { return hooks.ErrUnreachable }

func (hookAgent) Release(context.Context, string, scheduler.JobRef, []string) ([]scheduler.Freed, error) {
	return nil, hooks.ErrUnreachable
}

func (a hookAgent) JobDBStart(ctx context.Context, runner string) (string, error) {
	return a.db.JobDBStart(ctx, runner)
}

func (a hookAgent) JobDBStop(ctx context.Context, runner string) error {
	return a.db.JobDBStop(ctx, runner)
}

// StartHookServer listens on the hook socket at path and answers the runner
// hooks with db until the returned stop is called. A socket left by a dead
// agent is replaced. The socket is for its owner; when the group of the runner
// accounts exists the group may use it too, because the runner service runs as
// another account than the agent.
func StartHookServer(path string, db *JobDatabase) (stop func(), err error) {
	if path == "" || db == nil {
		return nil, errors.New("hook socket: path and database are required")
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, fmt.Errorf("hook socket: %w", err)
	}
	endPrep, err := prepareHookDir(filepath.Dir(path))
	if err != nil {
		return nil, fmt.Errorf("hook socket: %w", err)
	}
	_ = os.Remove(path)
	ln, err := (&net.ListenConfig{}).Listen(context.Background(), "unix", path)
	if err != nil {
		endPrep()
		return nil, fmt.Errorf("hook socket: %w", err)
	}
	mode := os.FileMode(0o600)
	if g, gerr := user.LookupGroup(runners.RunnersGroup); gerr == nil {
		if gid, aerr := strconv.Atoi(g.Gid); aerr == nil && os.Chown(path, -1, gid) == nil {
			mode = 0o660
		}
	}
	if err := os.Chmod(path, mode); err != nil {
		endPrep()
		_ = ln.Close()
		return nil, fmt.Errorf("hook socket: %w", err)
	}
	done := make(chan struct{})
	go func() { defer close(done); _ = hooks.Serve(ln, hookAgent{db: db}) }()
	return func() {
		endPrep()
		_ = ln.Close()
		<-done
		_ = os.Remove(path)
	}, nil
}
