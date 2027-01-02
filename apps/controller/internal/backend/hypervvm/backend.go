package hypervvm

import (
	"context"
	"errors"
	"fmt"
	"net/netip"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// Name is this backend's name.
const Name = backend.HyperV

// DefaultMaxJob is how long a job VM may run: the longest GitHub job (6 h)
// plus 10 minutes, then the VM is stopped hard (runners R5.160).
const DefaultMaxJob = 6*time.Hour + 10*time.Minute

// CacheLeaser gives a job the repository's cache disk, or nothing (caches
// R5.43). The disk is the job's for as long as it runs; release gives it back.
// A nil disk with no error means the job runs with no cache disk, a cache
// miss and never a failed job.
type CacheLeaser interface {
	Lease(ctx context.Context, repoID, jobID, trust string) (disk *CacheAttach, release func(), err error)
}

// Backend is the Windows job VM backend. It implements backend.Backend for the
// agent; LocalAgent calls it only for a start that asks for a VM.
type Backend struct {
	Core *Core
	// Pool reads the machine's pool size and the disk floor now.
	Pool func(ctx context.Context) Pool
	// Image gives the golden disk new jobs start from (CRSP899).
	Image func(ctx context.Context) (string, error)
	// ImageLease, when set, is used instead of Image: it also holds the disk
	// until the job's VM is gone, so expiry never deletes a parent in use.
	ImageLease func(ctx context.Context, jobID string) (path string, release func(), err error)
	// Fence gives the addresses the pool lists: the controller, mirrors, the hub.
	Fence func(ctx context.Context) FenceSpec
	// Cache gives the cache disk of a repository; nil runs every job with none.
	Cache CacheLeaser
	// Stages gets the stage times of every start that got as far as the job,
	// for the median (CRSP901).
	Stages func(jobID, repo string, stages []Stage)
	// Log gets log lines of the VM and of the start, already safe to show.
	Log func(jobID, level, msg string)
	// MaxJob is how long a job may run; 0 is DefaultMaxJob.
	MaxJob time.Duration

	mu   sync.Mutex
	live map[string]*liveJob
}

var _ backend.Backend = (*Backend)(nil)

type liveJob struct {
	inst    *Instance
	cancel  context.CancelFunc
	release func()
	done    chan struct{}
	started time.Time
}

// Name implements backend.Backend.
func (b *Backend) Name() backend.Name { return Name }

// Detect implements backend.Backend.
func (b *Backend) Detect(ctx context.Context) (backend.Support, error) {
	s := backend.Support{Name: Name, Isolation: backend.IsolationVM, OS: []string{"windows"}}
	h, err := b.Core.Driver.Host(ctx)
	if err != nil {
		return s, err
	}
	s.Present = h.Enabled || h.Reason != ""
	s.Usable = h.Enabled && h.SwitchPresent
	switch {
	case s.Usable:
	case h.Enabled:
		s.Reason = "the crsp-nat switch is not made yet"
	default:
		s.Reason = h.Reason
	}
	return s, nil
}

// PrepareImage implements backend.Backend: the golden disk is built by the
// image flow (CRSP899), so this only says which one is current.
func (b *Backend) PrepareImage(ctx context.Context, _ backend.ImageSpec) (backend.ImageRef, error) {
	if b.Image == nil && b.ImageLease == nil {
		return backend.ImageRef{}, errors.New("no Windows VM image is built on this machine")
	}
	if b.Image == nil {
		p, rel, err := b.ImageLease(ctx, "prepare")
		if err != nil {
			return backend.ImageRef{}, err
		}
		rel()
		return backend.ImageRef{ID: p}, nil
	}
	p, err := b.Image(ctx)
	if err != nil {
		return backend.ImageRef{}, err
	}
	return backend.ImageRef{ID: p}, nil
}

// Start implements backend.Backend. It returns when the VM runs and holds the
// job; the job then runs and the VM is deleted in the background. A start
// that cannot happen yet returns a backend.WaitError, so the job stays queued.
func (b *Backend) Start(ctx context.Context, r backend.RunnerSpec, cfg backend.StartConfig) (backend.Handle, error) {
	if !r.WindowsVM {
		return backend.Handle{}, errors.New("hypervvm: this runner did not ask for a Windows VM")
	}
	if cfg.JITConfig == "" {
		return backend.Handle{}, errors.New("hypervvm: a VM runner takes a JIT config only")
	}
	size := Size{CPUs: r.JobCPUs, MemoryMB: r.JobMemoryMB}
	if b.Pool == nil || (b.Image == nil && b.ImageLease == nil) || b.Fence == nil {
		return backend.Handle{}, errors.New("hypervvm: the backend is not set up")
	}
	pool := b.Pool(ctx)
	if err := b.Core.Admit(ctx, pool, size, 0); err != nil {
		return backend.Handle{}, err
	}
	var parent string
	releaseImage := func() {}
	var err error
	if b.ImageLease != nil {
		parent, releaseImage, err = b.ImageLease(ctx, r.ID)
	} else {
		parent, err = b.Image(ctx)
	}
	if err != nil {
		return backend.Handle{}, fmt.Errorf("find the Windows VM image: %w", err)
	}
	l := Launch{JobID: r.ID, Parent: parent, Size: size, JITConfig: cfg.JITConfig, Fence: b.Fence(ctx)}
	release := func() {}
	repo := r.CacheRepo
	if repo == "" {
		repo = r.Pool.RepoID
	}
	if b.Cache != nil && repo != "" {
		disk, rel, err := b.Cache.Lease(ctx, repo, r.ID, r.CacheTrust)
		switch {
		case err != nil:
			b.log(r.ID, "warn", "no cache disk for this job: "+err.Error())
		case disk != nil:
			l.CacheDisk, release = disk, rel
		}
	}
	cacheRelease := release
	release = func() { cacheRelease(); releaseImage() }
	// The VM outlives this call, so it runs on its own context, not the
	// request's (the request ends when the runner has started).
	runCtx, cancel := context.WithCancel(context.WithoutCancel(ctx))
	inst, err := b.Core.Start(runCtx, l)
	if err != nil {
		cancel()
		release()
		return backend.Handle{}, err
	}
	if b.Stages != nil {
		b.Stages(r.ID, repo, inst.Stages)
	}
	lj := &liveJob{inst: inst, cancel: cancel, release: release, done: make(chan struct{}), started: b.Core.now()}
	b.mu.Lock()
	if b.live == nil {
		b.live = map[string]*liveJob{}
	}
	b.live[inst.Ref.Name] = lj
	b.mu.Unlock()
	go b.follow(runCtx, r.ID, lj)
	return backend.Handle{RunnerID: r.ID, Ref: backend.VMRefPrefix + inst.Ref.Name}, nil
}

func (b *Backend) maxJob() time.Duration {
	if b.MaxJob > 0 {
		return b.MaxJob
	}
	return DefaultMaxJob
}

// follow waits for the job, then deletes the VM and gives the cache disk back.
func (b *Backend) follow(ctx context.Context, jobID string, lj *liveJob) {
	defer close(lj.done)
	wctx, stop := context.WithTimeout(ctx, b.maxJob())
	defer stop()
	res, err := lj.inst.Wait(wctx, func(level, msg string) { b.log(jobID, level, msg) })
	switch {
	case errors.Is(err, context.DeadlineExceeded):
		b.log(jobID, "error", "the job ran past its time limit; the VM is stopped")
	case err != nil:
		b.log(jobID, "error", "the guest ended with an error: "+err.Error())
	case res.ExitCode != 0:
		b.log(jobID, "warn", fmt.Sprintf("the runner exited with code %d", res.ExitCode))
	}
	if err := lj.inst.Close(context.WithoutCancel(ctx)); err != nil {
		b.log(jobID, "error", "clean-up of the job VM: "+err.Error())
	}
	lj.release()
	b.mu.Lock()
	delete(b.live, lj.inst.Ref.Name)
	b.mu.Unlock()
}

func (b *Backend) log(jobID, level, msg string) {
	if b.Log != nil {
		b.Log(jobID, level, msg)
	}
}

func (b *Backend) get(ref string) *liveJob {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.live[strings.TrimPrefix(ref, backend.VMRefPrefix)]
}

// StreamLogs implements backend.Backend. VM log lines go to Log as they come;
// there is no second stream to read.
func (b *Backend) StreamLogs(ctx context.Context, h backend.Handle, _ chan<- backend.LogLine) error {
	lj := b.get(h.Ref)
	if lj == nil {
		return nil
	}
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-lj.done:
		return nil
	}
}

// Stop implements backend.Backend: it ends the job, stops the VM and waits for
// the clean-up.
func (b *Backend) Stop(ctx context.Context, h backend.Handle) error {
	lj := b.get(h.Ref)
	if lj == nil {
		return nil
	}
	lj.cancel()
	select {
	case <-lj.done:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// CleanUp implements backend.Backend. It is safe to call twice (R5.10); a VM
// the backend no longer knows is deleted by name, so a call after an agent
// restart still removes it.
func (b *Backend) CleanUp(ctx context.Context, h backend.Handle) error {
	if err := b.Stop(ctx, h); err != nil {
		return err
	}
	vms, err := b.Core.List(ctx)
	if err != nil {
		return err
	}
	for _, v := range vms {
		if v.Ref.Name == strings.TrimPrefix(h.Ref, backend.VMRefPrefix) {
			_ = b.Core.Driver.Stop(ctx, v.Ref)
			return b.Core.Driver.RemoveVM(ctx, v.Ref)
		}
	}
	return nil
}

// ReportUsage implements backend.Backend.
func (b *Backend) ReportUsage(_ context.Context, h backend.Handle) (backend.Usage, error) {
	lj := b.get(h.Ref)
	if lj == nil {
		return backend.Usage{}, nil
	}
	return backend.Usage{Wall: b.Core.now().Sub(lj.started)}, nil
}

// Running returns the job ids that hold a VM now, for the sweep.
func (b *Backend) Running() map[string]bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	out := map[string]bool{}
	for name := range b.live {
		out[name] = true
	}
	return out
}

// SweepAtStart deletes the VMs and disks an earlier run of the agent left
// (R5.162). It runs once, before the first job. owned is empty: a fresh agent
// owns nothing.
func (b *Backend) SweepAtStart(ctx context.Context) ([]string, error) {
	return b.Core.Sweep(ctx, map[string]bool{})
}

// FenceFromAddrs builds the allowed part of a fence from address texts; a text
// that is not an address:port is left out and named in the error.
func FenceFromAddrs(hostAddr string, hostPorts []uint16, allowed []string) (FenceSpec, error) {
	var spec FenceSpec
	var bad []string
	for _, a := range allowed {
		ap, err := netip.ParseAddrPort(a)
		if err != nil {
			bad = append(bad, a)
			continue
		}
		spec.Allowed = append(spec.Allowed, ap)
	}
	if hostAddr != "" {
		ad, err := netip.ParseAddr(hostAddr)
		if err != nil {
			bad = append(bad, hostAddr)
		} else {
			spec.HostAddr, spec.HostPorts = ad, hostPorts
		}
	}
	if len(bad) > 0 {
		return spec, fmt.Errorf("not an address and port: %v", bad)
	}
	return spec, nil
}
