package main

import (
	"context"
	"errors"
	"log/slog"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/registry"
)

// agentCacheSource lets an agent find its runners' cache folders from the OS
// service list (caches R5.36, runners R5.5). The agent measures and wipes; it
// takes no path from the controller.
func agentCacheSource() agent.CacheSource {
	reg := registry.Platform(realDeps(func(string, string) {}, secretRedactor.Redact, secretRedactor.Add))
	var ctr agent.ContainerRunners
	if b, ok := reg.Get(backend.Docker); ok {
		if pc, ok := b.(persistentContainer); ok {
			ctr = containerRunners{pc}
			startPoolReconciler(b)
		}
	}
	return agent.FoundRunners{Container: ctr, Find: func(ctx context.Context) ([]agent.CacheRunner, error) {
		b, ok := reg.Get(backend.Persistent)
		if !ok {
			return nil, nil
		}
		f, ok := b.(backend.Finder)
		if !ok {
			return nil, nil
		}
		found, err := f.Find(ctx)
		if err != nil {
			return nil, err
		}
		out := make([]agent.CacheRunner, 0, len(found))
		for _, r := range found {
			if r.Managed && r.Folder != "" {
				out = append(out, agent.CacheRunner{Name: r.Name, Service: r.ServiceName, Folder: r.Folder})
			}
		}
		return out, nil
	}}
}

// persistentContainer is the container backend's part for persistent Linux
// runners (runners R5.93).
type persistentContainer interface {
	PersistentStates(ctx context.Context) ([]container.PersistentState, error)
	ApplyHygiene(ctx context.Context, name string, keep, clear bool) error
}

type containerRunners struct{ b persistentContainer }

func (c containerRunners) Clean(ctx context.Context) ([]agent.ContainerClean, error) {
	st, err := c.b.PersistentStates(ctx)
	out := make([]agent.ContainerClean, 0, len(st))
	for _, s := range st {
		out = append(out, agent.ContainerClean{Name: s.Name, DependencyBytes: s.DependencyBytes, UncleanReason: s.UncleanReason})
	}
	return out, err
}

// CleanRunner implements agent.ContainerCleaner (OPS123).
func (c containerRunners) CleanRunner(ctx context.Context, name string) error {
	p, ok := c.b.(interface {
		CleanRunner(ctx context.Context, name string) error
	})
	if !ok {
		return errors.New("this machine's container backend cannot clean a runner")
	}
	return p.CleanRunner(ctx, name)
}

// StartPool implements agent.PoolStarter (OPS126): the pool container is started,
// or made again from its image, with the volumes that hold the runners' state.
func (c containerRunners) StartPool(ctx context.Context) error {
	p, ok := c.b.(interface {
		StartPersistentPool(ctx context.Context) error
	})
	if !ok {
		return errors.New("this machine's container backend cannot start the pool")
	}
	return p.StartPersistentPool(ctx)
}

func (c containerRunners) Apply(ctx context.Context, name string, keep, clear bool) error {
	return c.b.ApplyHygiene(ctx, name, keep, clear)
}

// poolLayerContainer is the container backend's way to run a pool layer script
// in the persistent pool (CRSP522).
type poolLayerContainer interface {
	RunPoolLayer(ctx context.Context, script string, args []string, stdin string) (int, string, error)
}

var (
	_ agent.PoolLayerRunner  = containerRunners{}
	_ agent.PoolImageRunner  = containerRunners{}
	_ agent.ContainerCleaner = containerRunners{}
	_ agent.PoolStarter      = containerRunners{}
)

// poolImageContainer is the container backend's way to rebuild the image of
// the persistent pool (IMG7).
type poolImageContainer interface {
	RebuildPoolImage(ctx context.Context, layers []string) (bool, error)
	PoolImageHasLayer(ctx context.Context, layer string) (bool, error)
}

// RebuildPoolImage implements agent.PoolImageRunner.
func (c containerRunners) RebuildPoolImage(ctx context.Context, layers []string) (bool, error) {
	p, ok := c.b.(poolImageContainer)
	if !ok {
		return false, errors.New("this machine's container backend cannot rebuild its pool image")
	}
	return p.RebuildPoolImage(ctx, layers)
}

// PoolImageHasLayer implements agent.PoolImageRunner.
func (c containerRunners) PoolImageHasLayer(ctx context.Context, layer string) (bool, error) {
	p, ok := c.b.(poolImageContainer)
	if !ok {
		return false, errors.New("this machine's container backend cannot read its pool image")
	}
	return p.PoolImageHasLayer(ctx, layer)
}

// RunPoolLayer implements agent.PoolLayerRunner.
func (c containerRunners) RunPoolLayer(ctx context.Context, script string, args []string, stdin string) (int, string, error) {
	p, ok := c.b.(poolLayerContainer)
	if !ok {
		return -1, "", errors.New("this machine's container backend cannot add a layer to its pool")
	}
	return p.RunPoolLayer(ctx, script, args, stdin)
}

var reconcilerOnce sync.Once

// poolReconciler is the container backend's image reconciler loop (IMG7).
type poolReconciler interface {
	ReconcileLoop(ctx context.Context, every time.Duration)
}

// startPoolReconciler runs the image reconciler of this machine once per
// process: a crsp update, a pin move or an extras change builds the new pool
// image aside and swaps it once no job runs.
func startPoolReconciler(b backend.Backend) {
	r, ok := b.(poolReconciler)
	if !ok {
		return
	}
	if p, ok := b.(dockerJobsProber); ok {
		jobsProber.Store(&p)
	}
	reconcilerOnce.Do(func() {
		go r.ReconcileLoop(context.Background(), 10*time.Minute)
		if w, ok := b.(poolWatcher); ok {
			startPoolWatch(w, slog.Default())
		}
		if h, ok := b.(poolVolumeHealer); ok {
			go healPoolVolumes(context.Background(), slog.Default(), h, poolHealEvery)
		}
	})
}

// poolHealEvery is how often the agent looks at the owner of the pool volumes.
const poolHealEvery = 5 * time.Minute

// poolVolumeHealer gives the persistent pool's volumes back to the pool's uid
// (CRSP597).
type poolVolumeHealer interface {
	HealPersistentVolumes(ctx context.Context) (bool, error)
}

// healPoolVolumes checks the volume owner at start and then every `every`. A
// repair is logged at Info and a failure at Warn, so a stuck repair is seen.
// The supervisor in the pool starts the runners again by itself.
func healPoolVolumes(ctx context.Context, logger *slog.Logger, h poolVolumeHealer, every time.Duration) {
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		repaired, err := h.HealPersistentVolumes(ctx)
		switch {
		case err != nil:
			logger.Warn("the pool volume owner was not repaired", "err", err)
		case repaired:
			logger.Info("the pool volumes were given back to the pool user")
		}
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}

// imageContainer is the container backend's way to act on the pool images (IMG9).
type imageContainer interface {
	RebuildImage(ctx context.Context, spec backend.ImageSpec) error
	DeleteUnusedImages(ctx context.Context) ([]string, error)
}

var _ agent.ImageActionRunner = containerRunners{}

// RebuildImage implements agent.ImageActionRunner.
func (c containerRunners) RebuildImage(ctx context.Context, layers, extras []string, arch string) error {
	p, ok := c.b.(imageContainer)
	if !ok {
		return errors.New("this machine's container backend cannot rebuild its image")
	}
	return p.RebuildImage(ctx, backend.ImageSpec{OS: "linux", Arch: arch, Layers: layers, Extras: extras})
}

// DeleteUnusedImages implements agent.ImageActionRunner.
func (c containerRunners) DeleteUnusedImages(ctx context.Context) ([]string, error) {
	p, ok := c.b.(imageContainer)
	if !ok {
		return nil, errors.New("this machine's container backend cannot delete its images")
	}
	return p.DeleteUnusedImages(ctx)
}

// dnsContainer is the container backend's way to read and fix the resolver of its pools (CRSP719).
type dnsContainer interface {
	PoolsDNS(ctx context.Context) ([]container.PoolDNS, error)
	FixPoolDNS(ctx context.Context) ([]container.DNSFix, error)
}

var _ agent.ContainerDNSRunner = containerRunners{}

// supervisorContainer is the container backend's way to read the pool supervisor's beat (CRSP965).
type supervisorContainer interface {
	SupervisorBeatAge(ctx context.Context) (time.Duration, bool, error)
}

var _ agent.SupervisorRunner = containerRunners{}

// SupervisorBeatAge implements agent.SupervisorRunner.
func (c containerRunners) SupervisorBeatAge(ctx context.Context) (time.Duration, bool, error) {
	p, ok := c.b.(supervisorContainer)
	if !ok {
		return 0, false, nil
	}
	return p.SupervisorBeatAge(ctx)
}

// PoolsDNS implements agent.ContainerDNSRunner.
func (c containerRunners) PoolsDNS(ctx context.Context) ([]container.PoolDNS, error) {
	p, ok := c.b.(dnsContainer)
	if !ok {
		return nil, errors.New("this machine's container backend cannot probe its resolver")
	}
	return p.PoolsDNS(ctx)
}

// FixPoolDNS implements agent.ContainerDNSRunner.
func (c containerRunners) FixPoolDNS(ctx context.Context) ([]container.DNSFix, error) {
	p, ok := c.b.(dnsContainer)
	if !ok {
		return nil, errors.New("this machine's container backend cannot fix its resolver")
	}
	return p.FixPoolDNS(ctx)
}
