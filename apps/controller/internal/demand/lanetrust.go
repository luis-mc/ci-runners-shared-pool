package demand

import (
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cachetrust"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// laneTrust is the trust of the runner made for j (caches R5.43, D326). GitHub
// decides which queued job a runner takes, so while a fork's job of the same
// repository is known and not ended, every runner of it is untrusted.
func (l *Loop) laneTrust(j github.Job) cachetrust.Trust {
	t := cachetrust.LaneOf(cachetrust.Facts{Event: j.Event, FromFork: j.FromFork, Partial: j.Partial})
	if t != cachetrust.Trusted {
		return t
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	for _, o := range l.seen {
		if o.Repository == j.Repository && o.FromFork && o.Status != "completed" {
			return cachetrust.Untrusted
		}
	}
	return t
}
