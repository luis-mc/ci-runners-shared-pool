package container

import (
	"context"
	"errors"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// DiskLowError is a build that was not started because the disk is below the
// floor (IMG6). Reason says so in words a console can show.
type DiskLowError struct{ Reason string }

func (e *DiskLowError) Error() string { return e.Reason }

// IsDiskLow tells a DiskLowError.
func IsDiskLow(err error) bool {
	var d *DiskLowError
	return errors.As(err, &d)
}

// diskFreeMB is the free disk in MB; ok is false when it cannot be read (then
// no rule is applied: an unreadable disk never blocks a build).
func (b *Backend) diskFreeMB(ctx context.Context) (mb int64, ok bool) {
	if b.cfg.DiskFree == nil {
		return 0, false
	}
	n, err := b.cfg.DiskFree(ctx)
	if err != nil {
		b.log("prepare image", "cannot read the free disk: "+err.Error())
		return 0, false
	}
	return n, true
}

// checkDisk refuses a build below the floor.
func (b *Backend) checkDisk(ctx context.Context) error {
	free, ok := b.diskFreeMB(ctx)
	if !ok {
		return nil
	}
	if allowed, why := runnersBuildAllowed(free, b.cfg.DiskFloorMB); !allowed {
		return &DiskLowError{Reason: why}
	}
	return nil
}

func runnersBuildAllowed(free, floor int64) (bool, string) { return runners.BuildAllowed(free, floor) }
