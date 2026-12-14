package windows

import (
	"strings"
	"time"
)

// removingTTL is how long a service stays marked after its removal began or
// finished. A heal pass that listed the services before the removal must not
// start the service once it is deleted, so the mark outlives the removal.
const removingTTL = time.Hour

// errNoSuchService is the text PowerShell gives when a service is not there.
const errNoSuchService = "cannot find any service with service name"

// isServiceGone says whether a failed start only means the service is gone.
func isServiceGone(msg string) bool {
	return strings.Contains(strings.ToLower(msg), errNoSuchService)
}

func (b *Backend) nowTime() time.Time {
	if b.now != nil {
		return b.now()
	}
	return time.Now()
}

// markRemoving records that the service is being removed (or was, in the last
// hour). It reports whether it was already marked.
func (b *Backend) markRemoving(ref string) (was bool) {
	if ref == "" {
		return false
	}
	key := strings.ToLower(ref)
	b.removeMu.Lock()
	defer b.removeMu.Unlock()
	was = b.removeLive(key)
	if b.removed == nil {
		b.removed = map[string]time.Time{}
	}
	b.removed[key] = b.nowTime()
	return was
}

// unmarkRemoving takes the mark away: the removal did not go on.
func (b *Backend) unmarkRemoving(ref string) {
	b.removeMu.Lock()
	defer b.removeMu.Unlock()
	delete(b.removed, strings.ToLower(ref))
}

// isRemoving says whether the service is marked and the mark is still fresh.
func (b *Backend) isRemoving(ref string) bool {
	b.removeMu.Lock()
	defer b.removeMu.Unlock()
	return b.removeLive(strings.ToLower(ref))
}

// removeLive needs removeMu. An old mark is dropped.
func (b *Backend) removeLive(key string) bool {
	at, ok := b.removed[key]
	if !ok {
		return false
	}
	if b.nowTime().Sub(at) >= removingTTL {
		delete(b.removed, key)
		return false
	}
	return true
}
