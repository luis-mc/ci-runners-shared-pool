//go:build !windows

package agent

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"os/exec"
	"os/user"
	"runtime"
	"strings"
	"time"
)

// OSRunnerGit runs git as a runner account on Linux with `runuser`, which the agent
// (root) may use for any account. macOS is not read: its runner accounts are not
// probed (Supported is false there). The environment is built from nothing but the account's
// home, so the git config it reads is the one a job reads.
type OSRunnerGit struct{}

var _ RunnerGit = OSRunnerGit{}

// Supported says the agent can run git as a runner account on this system.
func (OSRunnerGit) Supported() bool { return runtime.GOOS == "linux" }

// Run implements RunnerGit.
func (OSRunnerGit) Run(ctx context.Context, who RunnerAccount, args ...string) (string, error) {
	name := strings.TrimPrefix(who.Account, `.\`)
	u, err := user.Lookup(name)
	if err != nil {
		return "", fmt.Errorf("find the runner account %s: %w", name, err)
	}
	argv := []string{"-u", name, "--"}
	argv = append(argv, "env", "-i", "HOME="+u.HomeDir, "PATH="+os.Getenv("PATH"), "LC_ALL=C", "GIT_TERMINAL_PROMPT=0", "git")
	argv = append(argv, args...)
	cmd := exec.CommandContext(ctx, "runuser", argv...) //nolint:gosec // fixed program; the account is a crsp runner account and every argument is fixed by the agent
	cmd.WaitDelay = 2 * time.Second
	var out, errb bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &errb
	if err := cmd.Run(); err != nil {
		if msg := strings.TrimSpace(errb.String()); msg != "" {
			return out.String(), fmt.Errorf("%w: %s", err, firstLine(msg))
		}
		return out.String(), err
	}
	return out.String(), nil
}

func firstLine(s string) string {
	line, _, _ := strings.Cut(s, "\n")
	return strings.TrimSpace(line)
}
