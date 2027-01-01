//go:build windows

package main

import (
	"context"
	"log/slog"
	"path/filepath"
	"strconv"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/cachedisk"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/image"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/startstats"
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
	core := &hypervvm.Core{Driver: drv, Owner: owner, Dir: cfg.Dir, Switch: "crsp-nat"}
	var cache hypervvm.CacheLeaser
	if cfg.CacheGB > 0 {
		m := &cachedisk.Manager{Driver: drv, Root: filepath.Join(cfg.Dir, "cache"), QuotaBytes: int64(cfg.CacheGB) << 30,
			BudgetBytes: int64(cfg.CacheBudgetGB) << 30,
			Alive:       func(ctx context.Context, jobID string) bool { return core.JobRuns(ctx, jobID) },
			Log:         func(level, msg string) { logger.Info(msg, "level", level, "area", "windows-vm-cache") }}
		// Every job of an earlier run is gone: clear its locks and layers.
		if err := m.Recover(context.Background()); err != nil {
			logger.Warn("recover the Windows VM cache disks", "err", err)
		}
		cache = m
	}
	var imageLease func(context.Context, string) (string, func(), error)
	if cfg.ImageDir != "" {
		im := &image.Manager{Driver: drv, Dir: cfg.ImageDir}
		im.Recover(context.Background())
		if gone, err := im.Expire(context.Background()); err != nil {
			logger.Warn("delete old Windows VM images", "err", err)
		} else if len(gone) > 0 {
			logger.Info("deleted old Windows VM images", "images", gone)
		}
		if st := im.Status(context.Background()); st.Present && st.Expired {
			logger.Warn("the Windows VM image is older than its expiry; build a new one", "image", st.Name, "age", st.Age.Round(time.Hour).String())
		}
		imageLease = im.Lease
	}
	rec := &startstats.Recorder{}
	setVMStarts(rec)
	return &hypervvm.Backend{
		Stages: rec.Record,
		Core:   core,
		Cache:  cache,
		Pool: func(context.Context) hypervvm.Pool {
			return hypervvm.Pool{MemoryMB: cfg.MemoryMB, CPUs: cfg.CPUs, DiskFloorBytes: int64(cfg.FloorGB) << 30}
		},
		Image:      func(context.Context) (string, error) { return cfg.Image, nil },
		ImageLease: imageLease,
		Fence:      func(context.Context) hypervvm.FenceSpec { return fence },
		Log:        func(job, level, msg string) { logger.Info(msg, "job", job, "level", level) },
	}
}
