package container

import (
	"context"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cachetrust"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnercache"
)

// laneSweepEvery is how often the watch trims the lanes no container holds.
const laneSweepEvery = time.Hour

// laneFree says whether no job can be using a lane that the pool container
// holds. Docker jobs share the lanes and do not say which, so any one counts.
// It fails closed. The caller holds b.mu.
func (b *Backend) laneFree(ctx context.Context, pool string) bool {
	if len(b.liveDockerJobs(ctx)) > 0 {
		return false
	}
	exists, running, _, err := b.poolState(ctx, pool)
	if err != nil {
		return false
	}
	return !exists || !running || b.poolIdle(ctx, pool)
}

// guardLane keeps what an untrusted job wrote away from a trusted one (caches
// R5.43, D326). An untrusted job marks the lane of its repository. A trusted
// job finds the mark and clears the lane first, or waits while a job may still
// use it. Any trust but "trusted" is untrusted. The caller holds b.mu.
func (b *Backend) guardLane(ctx context.Context, pool, repoID, trust string) error {
	if b.cfg.CacheRoot == "" || repoID == "" {
		return nil
	}
	d := runnercache.LaneFor(b.cfg.CacheRoot, repoID, 1)
	if cachetrust.Parse(trust) != cachetrust.Trusted {
		return runnercache.MarkUntrusted(d)
	}
	if !runnercache.WrittenByUntrusted(d) {
		return nil
	}
	if !b.laneFree(ctx, pool) {
		return &backend.WaitError{Reason: "a fork's job could write the cache of this repository; it is cleared when the running jobs end, and then this job starts"}
	}
	if err := runnercache.ClearLane(d); err != nil {
		return &backend.WaitError{Reason: "the cache a fork's job could write is not cleared yet: " + b.redact(err.Error())}
	}
	b.log("start", "the cache lane of "+pool+" was cleared after a fork's job")
	return nil
}

// trimLane brings a lane under its cap. Only call it for a lane no container holds.
func (b *Backend) trimLane(d runnercache.LaneDirs) {
	freed, err := runnercache.TrimLane(d, runnercache.LaneCapBytes)
	if err != nil {
		b.log("watch", "a cache lane could not be trimmed: "+b.redact(err.Error()))
	} else if freed > 0 {
		b.log("watch", "a cache lane over 8 GiB was trimmed")
	}
}

// sweepLanes trims the lanes whose pool container is gone, at most once in
// laneSweepEvery. A held lane is skipped. It takes b.mu, so no container is
// made on a lane while it is trimmed.
func (b *Backend) sweepLanes(ctx context.Context) {
	if b.cfg.CacheRoot == "" {
		return
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	now := b.now()
	if !b.lanesSwept.IsZero() && now.Sub(b.lanesSwept) < laneSweepEvery {
		return
	}
	b.lanesSwept = now
	for _, l := range runnercache.AllLanes(b.cfg.CacheRoot) {
		if l.Holder != "" {
			if exists, _, _, err := b.poolState(ctx, l.Holder); err != nil || exists {
				continue
			}
		}
		if len(b.liveDockerJobs(ctx)) == 0 {
			b.trimLane(l.LaneDirs)
		}
	}
}
