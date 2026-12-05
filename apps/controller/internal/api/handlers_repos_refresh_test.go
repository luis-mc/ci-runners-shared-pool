package api

import (
	"context"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// gatedGitHub holds the App's installation listing until a test opens the gate, and counts how often it was asked.
type gatedGitHub struct {
	repos.GitHub
	gate  chan struct{}
	calls atomic.Int64
}

func (g *gatedGitHub) ListAppInstallations(ctx context.Context) ([]github.Installation, error) {
	g.calls.Add(1)
	select {
	case <-g.gate:
	case <-ctx.Done():
		return nil, ctx.Err()
	}
	return g.GitHub.ListAppInstallations(ctx)
}

// CRSP410: a page that already has stored repositories does not wait for GitHub when the listing is older than a
// minute. It shows the stored rows at once, one refresh runs beside it however many calls arrive, and the next read
// has the refreshed rows.
func TestRepositoryListShowsStoredRowsWhileGitHubRefreshes(t *testing.T) {
	gate := make(chan struct{})
	close(gate)
	var gh *gatedGitHub
	h := newHarnessWith(t, nil, func(c *repos.Config, _ *Options) {
		gh = &gatedGitHub{GitHub: c.GitHub, gate: gate}
		c.GitHub = gh
		// The listing the first call makes is two minutes old by the time the next one asks.
		c.Now = func() time.Time { return time.Now().Add(-2 * time.Minute) }
	})
	owner, _ := h.setup(1, "alice")
	h.fake.AddInstall(10, "alice", "User", 1)
	h.fake.AddRepo(100, 10, "alice", "app", true, 1)

	if res, b := h.do("GET", "/api/v1/github/repositories", nil, owner, nil); res.StatusCode != 200 || !strings.Contains(string(b), "alice/app") {
		t.Fatalf("first listing: %d %s", res.StatusCode, b)
	}
	gh.gate = make(chan struct{}) // GitHub is slow from now on
	h.fake.AddRepo(101, 10, "alice", "lib", true, 1)
	before := gh.calls.Load()

	start := time.Now()
	for range 3 {
		res, b := h.do("GET", "/api/v1/github/repositories", nil, owner, nil)
		if res.StatusCode != 200 || !strings.Contains(string(b), "alice/app") || strings.Contains(string(b), "alice/lib") {
			t.Fatalf("stored rows expected while GitHub is slow: %d %s", res.StatusCode, b)
		}
	}
	_, _ = h.do("GET", "/api/v1/github/installations", nil, owner, nil)
	if d := time.Since(start); d > 2*time.Second {
		t.Fatalf("four calls took %s while GitHub was held: the page waited for GitHub", d)
	}
	waitFor(t, func() bool { return gh.calls.Load() > before })
	if n := gh.calls.Load() - before; n != 1 {
		t.Fatalf("GitHub was asked %d times for one refresh, want 1 (one sync at a time)", n)
	}

	close(gh.gate) // GitHub answers: the next read has the new row
	waitFor(t, func() bool {
		_, b := h.do("GET", "/api/v1/github/repositories", nil, owner, nil)
		return strings.Contains(string(b), "alice/lib")
	})
}

func waitFor(t *testing.T, ok func() bool) {
	t.Helper()
	for end := time.Now().Add(5 * time.Second); time.Now().Before(end); time.Sleep(20 * time.Millisecond) {
		if ok() {
			return
		}
	}
	t.Fatal("condition not reached in 5 s")
}

// CRSP645: a first listing (nothing stored) never waits for GitHub past firstListWait. A blocked GitHub gets the
// stored (empty) list with a stale reason inside the deadline, a second request is not held by the slow sync, and the
// rows arrive on a later read once GitHub answers.
func TestFirstRepositoryListDoesNotHangOnSlowGitHub(t *testing.T) {
	old := firstListWait
	firstListWait = 300 * time.Millisecond
	t.Cleanup(func() { firstListWait = old })

	var gh *gatedGitHub
	h := newHarnessWith(t, nil, func(c *repos.Config, _ *Options) {
		gh = &gatedGitHub{GitHub: c.GitHub, gate: make(chan struct{})}
		c.GitHub = gh
	})
	owner, _ := h.setup(1, "alice")
	h.fake.AddInstall(10, "alice", "User", 1)
	h.fake.AddRepo(100, 10, "alice", "app", true, 1)

	start := time.Now()
	res, b := h.do("GET", "/api/v1/github/repositories?pool=on&limit=100", nil, owner, nil)
	if d := time.Since(start); d > 3*time.Second {
		t.Fatalf("first listing took %s with GitHub blocked", d)
	}
	if res.StatusCode != 200 || !strings.Contains(string(b), `"stale":true`) || !strings.Contains(string(b), `"reason":"unreachable"`) {
		t.Fatalf("want 200 with stale unreachable: %d %s", res.StatusCode, b)
	}

	// A second request while the first sync is still held: answers at once, asks GitHub no second time.
	start = time.Now()
	res, b = h.do("GET", "/api/v1/github/repositories?pool=on&limit=100", nil, owner, nil)
	if d := time.Since(start); d > 3*time.Second || res.StatusCode != 200 {
		t.Fatalf("second request held by the slow refresh: %s %d %s", time.Since(start), res.StatusCode, b)
	}
	if n := gh.calls.Load(); n != 1 {
		t.Fatalf("GitHub asked %d times, want 1 (single flight)", n)
	}

	close(gh.gate)
	waitFor(t, func() bool {
		_, b := h.do("GET", "/api/v1/github/repositories", nil, owner, nil)
		return strings.Contains(string(b), "alice/app")
	})
}
