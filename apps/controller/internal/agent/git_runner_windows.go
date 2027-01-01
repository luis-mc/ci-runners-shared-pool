//go:build windows

package agent

import (
	"bytes"
	"context"
	"fmt"
	"os/exec"
	"strings"
	"syscall"
	"time"

	"golang.org/x/sys/windows"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerjob"
)

// OSRunnerGit runs git as a runner account on Windows. crsp keeps no password of a
// runner account, so the agent (LocalSystem) takes the token of the running runner
// service process of that account, makes a primary copy and starts git with it.
// The account's own environment (its profile, so its git config) comes from the token.
type OSRunnerGit struct{}

var _ RunnerGit = OSRunnerGit{}

// Run implements RunnerGit.
func (OSRunnerGit) Run(ctx context.Context, who RunnerAccount, args ...string) (string, error) {
	pid, err := (&runnerjob.OSSys{}).ServicePID(who.Service)
	if err != nil {
		return "", err
	}
	if pid == 0 {
		return "", fmt.Errorf("the runner service %s is not running", who.Service)
	}
	h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return "", fmt.Errorf("open the runner service process: %w", err)
	}
	defer func() { _ = windows.CloseHandle(h) }()
	var tok windows.Token
	if err := windows.OpenProcessToken(h, windows.TOKEN_DUPLICATE|windows.TOKEN_QUERY|windows.TOKEN_ASSIGN_PRIMARY, &tok); err != nil {
		return "", fmt.Errorf("open the token of the runner service: %w", err)
	}
	defer func() { _ = tok.Close() }()
	var prim windows.Token
	if err := windows.DuplicateTokenEx(tok, windows.MAXIMUM_ALLOWED, nil, windows.SecurityImpersonation, windows.TokenPrimary, &prim); err != nil {
		return "", fmt.Errorf("copy the token of the runner service: %w", err)
	}
	defer func() { _ = prim.Close() }()
	env, err := prim.Environ(false)
	if err != nil {
		return "", fmt.Errorf("read the environment of the runner account: %w", err)
	}
	cmd := exec.CommandContext(ctx, "git", args...) //nolint:gosec // fixed program; every argument is fixed by the agent
	cmd.Env = append(env, "GIT_TERMINAL_PROMPT=0")
	cmd.SysProcAttr = &syscall.SysProcAttr{Token: syscall.Token(prim), HideWindow: true}
	cmd.WaitDelay = 2 * time.Second
	var out, errb bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &errb
	if err := cmd.Run(); err != nil {
		if msg := strings.TrimSpace(errb.String()); msg != "" {
			line, _, _ := strings.Cut(msg, "\n")
			return out.String(), fmt.Errorf("%w: %s", err, strings.TrimSpace(line))
		}
		return out.String(), err
	}
	return out.String(), nil
}
