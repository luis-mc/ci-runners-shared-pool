//go:build !windows

package main

import (
	"log/slog"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// newWindowsVMBackend: Windows job VMs exist on Windows only.
func newWindowsVMBackend(logger *slog.Logger, _ string, _ vmConfig) backend.Backend {
	logger.Warn("Windows VM jobs are set in the environment but this machine is not Windows; they stay off")
	return nil
}
