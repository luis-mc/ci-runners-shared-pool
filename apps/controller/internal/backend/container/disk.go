package container

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnercache"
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

// diskRead says what a read of the free disk gave.
type diskRead int

const (
	diskNoRule     diskRead = iota // the backend was made with no way to read the disk
	diskOK                         // mb is the free disk
	diskUnreadable                 // a disk that matters could not be read
)

// HostDiskFree gives the free MB of the disk that holds dir (or its nearest
// existing parent), on Linux and Windows.
func HostDiskFree(dir string) func(context.Context) (int64, error) {
	return func(context.Context) (int64, error) { return dirFreeMB(dir) }
}

func dirFreeMB(dir string) (int64, error) {
	for {
		if _, err := os.Stat(dir); err == nil || filepath.Dir(dir) == dir {
			break
		}
		dir = filepath.Dir(dir)
	}
	d, err := runnercache.OSDisk(dir)
	if err != nil {
		return 0, err
	}
	return d.Free / (1 << 20), nil
}

// SmallestDiskFree is the smallest of the disks that hold the paths. One that cannot be read
// fails the whole read.
func SmallestDiskFree(paths func(context.Context) []string, free func(dir string) (int64, error)) func(context.Context) (int64, error) {
	return func(ctx context.Context) (int64, error) {
		low := int64(-1)
		for _, p := range paths(ctx) {
			n, err := free(p)
			if err != nil {
				return 0, err
			}
			if low < 0 || n < low {
				low = n
			}
		}
		if low < 0 {
			return 0, errors.New("no disk to read")
		}
		return low, nil
	}
}

// diskState is the smallest free disk, in MB, of the disks that matter (CRSP968): the disk of this
// machine that crsp writes to (cfg.DiskFree), the folder Docker keeps its data in when the engine
// runs on this kernel (cfg.DataRootFree), and, when the engine runs in a virtual machine, the disk
// as a running pool container sees it (cfg.InsideDisk).
func (b *Backend) diskState(ctx context.Context) (int64, diskRead) {
	if b.cfg.DiskFree == nil {
		return 0, diskNoRule
	}
	low, err := b.cfg.DiskFree(ctx)
	if err != nil {
		b.log("disk", "cannot read the free disk: "+err.Error())
		return 0, diskUnreadable
	}
	inside := b.cfg.InsideDisk
	if b.cfg.DataRootFree != nil {
		// An engine that does not answer is not a disk problem: the start says what is wrong.
		res, err := b.run(ctx, "info", "--format", "{{.DockerRootDir}}")
		if dir := strings.TrimSpace(res.Stdout); err == nil && res.ExitCode == 0 && dir != "" {
			n, err := b.cfg.DataRootFree(dir)
			switch {
			case errors.Is(err, fs.ErrNotExist):
				inside = true // the engine's folders are not on this machine
			case err != nil:
				b.log("disk", "cannot read the disk of the engine's data: "+err.Error())
				return 0, diskUnreadable
			default:
				low = min(low, n)
			}
		}
	}
	if inside {
		if n, ok := b.insideFreeMB(ctx); ok {
			low = min(low, n)
		}
	}
	return low, diskOK
}

// insideFreeMB reads the disk of a home volume from inside a running pool container.
func (b *Backend) insideFreeMB(ctx context.Context) (int64, bool) {
	rows, err := b.listPoolContainers(ctx)
	if err != nil {
		return 0, false
	}
	for _, r := range rows {
		if r.state != "running" || IsPersistentPool(r.name) || IsDockerJobContainer(r.name) {
			continue
		}
		res, err := b.run(ctx, "exec", r.name, "df", "-Pk", RunnerHome)
		if err != nil || res.ExitCode != 0 {
			continue
		}
		if mb, ok := parseDf(res.Stdout); ok {
			return mb, true
		}
	}
	return 0, false
}

// parseDf reads the available column of `df -Pk <dir>`, in MB.
func parseDf(out string) (int64, bool) {
	lines := strings.Split(strings.TrimSpace(strings.ReplaceAll(out, "\r", "")), "\n")
	f := strings.Fields(lines[len(lines)-1])
	if len(lines) < 2 || len(f) < 6 {
		return 0, false
	}
	kb, err := strconv.ParseInt(f[3], 10, 64)
	return kb / 1024, err == nil
}

// diskFreeMB is the free disk in MB; ok is false when it cannot be read or no rule applies.
func (b *Backend) diskFreeMB(ctx context.Context) (mb int64, ok bool) {
	mb, state := b.diskState(ctx)
	return mb, state == diskOK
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
