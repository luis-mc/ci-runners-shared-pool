package hypervvm

import (
	"context"
	"errors"
	"fmt"
	"net"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/vmguest"
)

// Stage names, in order. Each is timed for every start (CRSP901).
const (
	StageDisk   = "disk"   // make the differencing disk
	StageCreate = "create" // create the VM
	StageFence  = "fence"  // apply the network fence
	StageBoot   = "boot"   // start the VM until the guest service answers
	StageGuest  = "guest"  // hello, and send the job
)

// StageOrder lists the stages in the order a start runs them.
var StageOrder = []string{StageDisk, StageCreate, StageFence, StageBoot, StageGuest}

// Stage is the time one start stage took.
type Stage struct {
	Name string
	Took time.Duration
}

// Core makes and ends job VMs through a Driver.
type Core struct {
	Driver Driver
	// Owner is the agent id written into each VM's notes.
	Owner string
	// Dir holds the job disks.
	Dir string
	// Switch is the internal NAT switch the VMs join.
	Switch string
	// Now is the clock; nil is time.Now.
	Now func() time.Time
	// DialTimeout is how long a started VM has to answer on the guest channel;
	// 0 is two minutes. DialPoll is how often to try again; 0 is one second.
	DialTimeout time.Duration
	DialPoll    time.Duration
	// Sleep waits between dial tries; nil uses a timer.
	Sleep func(ctx context.Context, d time.Duration) error
}

// Size is the admitted size of a job's VM (R5.63): never the whole pool.
type Size struct {
	CPUs     int
	MemoryMB int
}

// Launch is one job VM to start.
type Launch struct {
	JobID string
	// Parent is the read-only golden disk.
	Parent string
	Size   Size
	// JITConfig is the runner's JIT config. It is sent over the guest channel
	// only and never stored (R5.163).
	JITConfig string
	Fence     FenceSpec
	// Env is extra, non-secret environment for the runner.
	Env map[string]string
	// CacheDisk is the repository's cache disk to attach, or nil (R5.43).
	CacheDisk *CacheAttach
}

// CacheAttach is a cache disk to attach to the VM.
type CacheAttach struct {
	// Path is the disk file to attach: the lane disk itself for a trusted
	// writer, or a throwaway layer on top of it for any other job.
	Path string
	// Layer is true when Path is a throwaway layer; Close deletes it.
	Layer bool
}

func (c *Core) now() time.Time {
	if c.Now != nil {
		return c.Now()
	}
	return time.Now()
}

// SafeName keeps a job id usable as a VM and file name.
func SafeName(id string) string {
	return strings.Map(func(r rune) rune {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9', r == '-':
			return r
		}
		return '-'
	}, id)
}

// VMName is the VM name of a job.
func VMName(jobID string) string { return NamePrefix + SafeName(jobID) }

// DiskFile is the disk file of a job.
func (c *Core) DiskFile(jobID string) string {
	return filepath.Join(c.Dir, SafeName(jobID)+DiskSuffix)
}

// Instance is a running job VM.
type Instance struct {
	Ref    VMRef
	Disk   string
	Stages []Stage

	core      *Core
	sess      *vmguest.Session
	cache     *CacheAttach
	closeOnce sync.Once
	closeErr  error
}

// Start makes the disk and the VM, fences it, boots it, and sends the job over
// the guest channel. On any error it undoes what it made before it returns.
// The disk floor, the budget and the route are checked by the callers first
// (CRSP893, CRSP894).
func (c *Core) Start(ctx context.Context, l Launch) (_ *Instance, err error) {
	switch {
	case l.JobID == "" || l.Parent == "":
		return nil, errors.New("hypervvm: a job id and a golden disk are required")
	case l.Size.CPUs <= 0 || l.Size.MemoryMB <= 0:
		// A VM with no admitted size would take the whole pool (R5.63).
		return nil, errors.New("hypervvm: the job has no admitted size; refusing to start a VM the size of the pool")
	case c.Dir == "" || c.Switch == "":
		return nil, errors.New("hypervvm: the disk folder and the switch are required")
	}
	rules := BuildFence(l.Fence)
	if err := CheckFence(rules); err != nil {
		return nil, err
	}
	in := &Instance{core: c, Disk: c.DiskFile(l.JobID), cache: l.CacheDisk}
	defer func() {
		if err != nil {
			// The job's context may be cancelled; the undo must still run.
			err = errors.Join(err, in.Close(context.WithoutCancel(ctx)))
		}
	}()
	stage := func(name string, fn func() error) error {
		t0 := c.now()
		e := fn()
		in.Stages = append(in.Stages, Stage{Name: name, Took: c.now().Sub(t0)})
		return e
	}
	if err := stage(StageDisk, func() error {
		if e := c.Driver.NewDiff(ctx, l.Parent, in.Disk); e != nil {
			return fmt.Errorf("make the job disk: %w", e)
		}
		return nil
	}); err != nil {
		return nil, err
	}
	if err := stage(StageCreate, func() error {
		ref, e := c.Driver.NewVM(ctx, VMSpec{Name: VMName(l.JobID), JobID: l.JobID, Owner: c.Owner,
			CPUs: l.Size.CPUs, MemoryMB: l.Size.MemoryMB, Disk: in.Disk, Switch: c.Switch})
		if e != nil {
			return fmt.Errorf("create the VM: %w", e)
		}
		in.Ref = ref
		if l.CacheDisk != nil {
			if e := c.Driver.Attach(ctx, ref, l.CacheDisk.Path); e != nil {
				return fmt.Errorf("attach the cache disk: %w", e)
			}
		}
		return nil
	}); err != nil {
		return nil, err
	}
	if err := stage(StageFence, func() error {
		if e := c.Driver.ApplyFence(ctx, in.Ref, rules); e != nil {
			return fmt.Errorf("%w: %v", ErrFenceFailed, e)
		}
		return nil
	}); err != nil {
		return nil, err
	}
	if err := stage(StageBoot, func() error {
		if e := c.Driver.Start(ctx, in.Ref); e != nil {
			return fmt.Errorf("start the VM: %w", e)
		}
		return nil
	}); err != nil {
		return nil, err
	}
	if err := stage(StageGuest, func() error {
		nc, e := c.dialGuest(ctx, in.Ref)
		if e != nil {
			return e
		}
		s, e := vmguest.Hello(nc, in.Ref.ID, c.dialTimeout())
		if e != nil {
			return fmt.Errorf("guest hello: %w", e)
		}
		in.sess = s
		return s.SendJob(vmguest.Job{JITConfig: l.JITConfig, CPUs: l.Size.CPUs, MemoryMB: l.Size.MemoryMB,
			Env: l.Env, CacheDisk: l.CacheDisk != nil})
	}); err != nil {
		return nil, err
	}
	return in, nil
}

func (c *Core) dialTimeout() time.Duration {
	if c.DialTimeout > 0 {
		return c.DialTimeout
	}
	return 2 * time.Minute
}

func (c *Core) dialPoll() time.Duration {
	if c.DialPoll > 0 {
		return c.DialPoll
	}
	return time.Second
}

// dialGuest tries the guest channel until the guest service answers or the
// timeout passes: a VM that just booted has no service yet.
func (c *Core) dialGuest(ctx context.Context, ref VMRef) (net.Conn, error) {
	deadline := c.now().Add(c.dialTimeout())
	var last error
	for {
		nc, err := c.Driver.Dial(ctx, ref)
		if err == nil {
			return nc, nil
		}
		last = err
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if !c.now().Before(deadline) {
			return nil, fmt.Errorf("the guest service did not answer within %s: %w", c.dialTimeout(), last)
		}
		if e := c.sleep(ctx, c.dialPoll()); e != nil {
			return nil, e
		}
	}
}

func (c *Core) sleep(ctx context.Context, d time.Duration) error {
	if c.Sleep != nil {
		return c.Sleep(ctx, d)
	}
	t := time.NewTimer(d)
	defer t.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-t.C:
		return nil
	}
}

// Wait follows the guest until the job ends. log gets each guest log line.
func (i *Instance) Wait(ctx context.Context, log func(level, msg string)) (vmguest.Result, error) {
	if i.sess == nil {
		return vmguest.Result{}, errors.New("hypervvm: the VM has no guest session")
	}
	return i.sess.Follow(ctx, log)
}

// Close stops the VM, deletes it and its disk. It is safe to call twice and
// runs on a cancelled context too. A cache disk is detached, never deleted.
func (i *Instance) Close(ctx context.Context) error {
	i.closeOnce.Do(func() {
		ctx = context.WithoutCancel(ctx)
		d := i.core.Driver
		var errs []error
		if i.sess != nil {
			_ = i.sess.Close()
		}
		if i.Ref.ID != "" {
			if e := d.Stop(ctx, i.Ref); e != nil {
				errs = append(errs, fmt.Errorf("stop the VM: %w", e))
			}
			if i.cache != nil {
				if e := d.Detach(ctx, i.Ref, i.cache.Path); e != nil {
					errs = append(errs, fmt.Errorf("detach the cache disk: %w", e))
				}
			}
			if e := d.RemoveVM(ctx, i.Ref); e != nil {
				errs = append(errs, fmt.Errorf("delete the VM: %w", e))
			}
		}
		if e := d.RemoveDisk(ctx, i.Disk); e != nil {
			errs = append(errs, fmt.Errorf("delete the job disk: %w", e))
		}
		if i.cache != nil && i.cache.Layer {
			if e := d.RemoveDisk(ctx, i.cache.Path); e != nil {
				errs = append(errs, fmt.Errorf("delete the cache layer: %w", e))
			}
		}
		i.closeErr = errors.Join(errs...)
	})
	return i.closeErr
}

// Sweep deletes every VM and disk this package made that no running job owns:
// the start-up sweep and the clean-up after an agent crash (R5.162). owned
// holds the job ids that run. A VM without the marker is never touched.
// It returns the names of what it deleted.
func (c *Core) Sweep(ctx context.Context, owned map[string]bool) ([]string, error) {
	vms, err := c.Driver.List(ctx)
	if err != nil {
		return nil, fmt.Errorf("list the VMs: %w", err)
	}
	var gone []string
	var errs []error
	keepDisk := map[string]bool{}
	for id, ok := range owned {
		if ok {
			keepDisk[c.DiskFile(id)] = true
		}
	}
	for _, v := range vms {
		if !IsOurs(v) || NotesOwner(v.Notes) != c.Owner {
			continue
		}
		if owned[NotesJob(v.Notes)] {
			continue
		}
		if e := c.Driver.Stop(ctx, v.Ref); e != nil {
			errs = append(errs, e)
			continue
		}
		if e := c.Driver.RemoveVM(ctx, v.Ref); e != nil {
			errs = append(errs, e)
			continue
		}
		gone = append(gone, v.Ref.Name)
	}
	disks, err := c.Driver.ListDisks(ctx, c.Dir)
	if err != nil {
		errs = append(errs, fmt.Errorf("list the disks: %w", err))
	}
	for _, d := range disks {
		if keepDisk[d] {
			continue
		}
		if e := c.Driver.RemoveDisk(ctx, d); e != nil {
			errs = append(errs, e)
			continue
		}
		gone = append(gone, filepath.Base(d))
	}
	return gone, errors.Join(errs...)
}

// List returns the VMs of this package on the host.
func (c *Core) List(ctx context.Context) ([]VMInfo, error) {
	all, err := c.Driver.List(ctx)
	if err != nil {
		return nil, err
	}
	var ours []VMInfo
	for _, v := range all {
		if IsOurs(v) && NotesOwner(v.Notes) == c.Owner {
			ours = append(ours, v)
		}
	}
	return ours, nil
}

// JobRuns says whether a VM of this agent still exists for the job. A host that
// cannot be listed counts as "yes": nothing that might still run is dropped.
func (c *Core) JobRuns(ctx context.Context, jobID string) bool {
	vms, err := c.List(ctx)
	if err != nil {
		return true
	}
	for _, v := range vms {
		if NotesJob(v.Notes) == jobID {
			return true
		}
	}
	return false
}
