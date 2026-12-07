//go:build windows

package agent

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// groupRetry is how often the runner group is tried again until it exists.
const groupRetry = 30 * time.Second

// prepareHookDir locks the socket folder to SYSTEM and Administrators, then lets
// the runner group in. The group is made with the first runner and may not exist
// yet when the agent starts, so the second call is tried again in the background
// until it works; the returned stop ends that.
func prepareHookDir(dir string) (func(), error) {
	// Only crsp's own socket folder is locked; a folder named by CRSP_AGENT_SOCKET is the owner's.
	if !strings.EqualFold(filepath.Clean(dir), filepath.Clean(hooks.WindowsSocketDir(os.Getenv))) {
		return func() {}, nil
	}
	lock := hooks.SocketLockCommand(dir)
	if out, err := exec.CommandContext(context.Background(), lock[0], lock[1:]...).CombinedOutput(); err != nil { //nolint:gosec // fixed icacls call
		return nil, fmt.Errorf("lock %s: %w: %s", dir, err, out)
	}
	grant := func() bool {
		g := hooks.SocketGroupCommand(dir, runners.RunnersGroup)
		return exec.CommandContext(context.Background(), g[0], g[1:]...).Run() == nil //nolint:gosec // fixed icacls call
	}
	quit := make(chan struct{})
	if !grant() {
		go func() {
			t := time.NewTicker(groupRetry)
			defer t.Stop()
			for {
				select {
				case <-quit:
					return
				case <-t.C:
					if grant() {
						return
					}
				}
			}
		}()
	}
	return func() {
		select {
		case <-quit:
		default:
			close(quit)
		}
	}, nil
}
