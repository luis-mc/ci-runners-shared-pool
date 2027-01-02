package hypervvm

import (
	"context"
	"fmt"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// Pool is the size of the machine's pool and the disk floor the VMs share
// with every other job (runners R5.63, R5.83).
type Pool struct {
	MemoryMB int
	CPUs     int
	// DiskFloorBytes is the free space the volume keeps; 0 turns it off.
	DiskFloorBytes int64
}

// DefaultDiskGrowth is the space a job VM's disk may take while it runs, and
// the space a start must leave free above the floor. A few GiB in practice
// (study CRSP866); the number is a guess until the spike measures it.
const DefaultDiskGrowth = int64(8) << 30

// GuestMemoryMB is the memory every running VM on the host holds, crsp's and
// other tools'. Guest memory is taken from the host, so it counts against the
// memory budget like a container's (runners R5.54).
func GuestMemoryMB(vms []VMInfo) int {
	n := 0
	for _, v := range vms {
		if v.Running {
			n += v.MemoryMB
		}
	}
	return n
}

// GuestBytes is GuestMemoryMB in bytes, the figure poolsize.Inputs.GuestBytes takes.
func GuestBytes(vms []VMInfo) int64 { return int64(GuestMemoryMB(vms)) << 20 }

// ErrTooBig is wrapped when one job alone is bigger than the whole pool: it
// can never start here, so it is a failure and not a wait.
var ErrTooBig = fmt.Errorf("the job is bigger than the pool")

// Admit says whether a job of this size may start now. It returns nil when it
// may, a *backend.WaitError when it must wait (the pool's memory or CPUs are
// taken by running VMs, or the disk is under the floor), and ErrTooBig when
// it can never fit. Two jobs never add up to more than the pool (CRSP893).
// The read of the VMs counts every VM on the host for memory and only crsp's
// for CPUs.
func (c *Core) Admit(ctx context.Context, pool Pool, job Size, growthBytes int64) error {
	if job.CPUs <= 0 || job.MemoryMB <= 0 {
		return fmt.Errorf("hypervvm: the job has no admitted size")
	}
	if pool.MemoryMB > 0 && job.MemoryMB > pool.MemoryMB || pool.CPUs > 0 && job.CPUs > pool.CPUs {
		return fmt.Errorf("%w: it asks %d CPUs and %d MB, the pool is %d CPUs and %d MB",
			ErrTooBig, job.CPUs, job.MemoryMB, pool.CPUs, pool.MemoryMB)
	}
	all, err := c.Driver.List(ctx)
	if err != nil {
		return fmt.Errorf("count the running VMs: %w", err)
	}
	usedMem, usedCPU := GuestMemoryMB(all), 0
	for _, v := range all {
		if v.Running && IsOurs(v) {
			usedCPU += v.CPUs
		}
	}
	if pool.MemoryMB > 0 && usedMem+job.MemoryMB > pool.MemoryMB {
		return &backend.WaitError{Reason: fmt.Sprintf("VMs hold %d MB of the pool's %d MB, and this job needs %d MB", usedMem, pool.MemoryMB, job.MemoryMB)}
	}
	if pool.CPUs > 0 && usedCPU+job.CPUs > pool.CPUs {
		return &backend.WaitError{Reason: fmt.Sprintf("VMs use %d of the pool's %d CPUs, and this job needs %d", usedCPU, pool.CPUs, job.CPUs)}
	}
	return c.CheckDisk(ctx, pool, growthBytes)
}

// CheckDisk holds a start while the free space, less what the new VM's disk
// may grow by, would fall under the floor (R5.83). A volume that cannot be
// read holds nothing here; the doctor reports it.
func (c *Core) CheckDisk(ctx context.Context, pool Pool, growthBytes int64) error {
	if pool.DiskFloorBytes <= 0 {
		return nil
	}
	if growthBytes <= 0 {
		growthBytes = DefaultDiskGrowth
	}
	free, err := c.Driver.FreeBytes(ctx, c.Dir)
	if err != nil {
		return nil
	}
	if free-growthBytes < pool.DiskFloorBytes {
		return &backend.WaitError{Reason: fmt.Sprintf("disk_low: %.1f GiB free, and a VM may grow by %.1f GiB above the floor of %.1f GiB",
			gib(free), gib(growthBytes), gib(pool.DiskFloorBytes))}
	}
	return nil
}

func gib(b int64) float64 { return float64(b) / float64(int64(1)<<30) }
