package container

import (
	"context"
	"time"
)

// PoolIdleRemoveAfter is how long a pool container may run no job before it and
// its work volume are removed (D324). The next job makes them again.
const PoolIdleRemoveAfter = 30 * time.Minute

// jobSeen starts the idle time of a pool container again.
func (b *Backend) jobSeen(pool string) {
	b.watch.mu.Lock()
	delete(b.watch.idleSince, pool)
	b.watch.mu.Unlock()
}

// removeAfterIdle removes a pool container that ran no job for
// PoolIdleRemoveAfter and says whether it did. It holds b.mu from the check to
// the removal, and a start holds it too, so a job that arrives meanwhile waits
// and then gets a new container.
func (b *Backend) removeAfterIdle(ctx context.Context, name string, now time.Time) bool {
	if IsPersistentPool(name) {
		return false
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	b.rec.mu.Lock()
	swapping := b.draining[name] || b.rec.busy[name]
	b.rec.mu.Unlock()
	if swapping {
		return false
	}
	if !b.poolIdle(ctx, name) {
		b.jobSeen(name)
		return false
	}
	w := &b.watch
	w.mu.Lock()
	if w.idleSince == nil {
		w.idleSince = map[string]time.Time{}
	}
	since, ok := w.idleSince[name]
	if !ok {
		w.idleSince[name] = now
	}
	w.mu.Unlock()
	if !ok || now.Sub(since) < PoolIdleRemoveAfter || !b.removeIdlePool(ctx, name) {
		return false
	}
	b.jobSeen(name)
	b.log("watch", "the pool container "+name+" ran no job for 30 minutes and was removed; the next job makes it again")
	return true
}

func (b *Backend) logMadeRoom(name string) {
	b.log("start", "the idle pool container "+name+" was removed to make room for a Docker job; it is made again at the next job")
}
