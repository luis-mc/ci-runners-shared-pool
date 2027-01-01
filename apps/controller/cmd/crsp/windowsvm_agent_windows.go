//go:build windows

package main

import (
	"context"
	"log/slog"
	"strconv"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// newWindowsVMBackend is the real Windows build. It compiles here and is
// unproven until the owner runs the hand spike (CRSP889).
func newWindowsVMBackend(logger *slog.Logger, owner string, cfg vmConfig) backend.Backend {
	drv := &hypervvm.PSDriver{Cmd: sys.ExecCommands{}, Dialer: hypervvm.DialHV}
	var ports []uint16
	for _, p := range cfg.Ports {
		if n, err := strconv.ParseUint(p, 10, 16); err == nil {
			ports = append(ports, uint16(n))
		}
	}
	fence, err := hypervvm.FenceFromAddrs(cfg.Host, ports, cfg.Allow)
	if err != nil {
		logger.Warn("Windows VM jobs stay off: the allowed addresses are not valid", "err", err)
		return nil
	}
	return &hypervvm.Backend{
		Core: &hypervvm.Core{Driver: drv, Owner: owner, Dir: cfg.Dir, Switch: "crsp-nat"},
		Pool: func(context.Context) hypervvm.Pool {
			return hypervvm.Pool{MemoryMB: cfg.MemoryMB, CPUs: cfg.CPUs, DiskFloorBytes: int64(cfg.FloorGB) << 30}
		},
		Image: func(context.Context) (string, error) { return cfg.Image, nil },
		Fence: func(context.Context) hypervvm.FenceSpec { return fence },
		Log:   func(job, level, msg string) { logger.Info(msg, "job", job, "level", level) },
	}
}
