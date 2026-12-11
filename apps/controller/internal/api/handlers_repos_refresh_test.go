package api

import (
	"context"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// gatedGitHub holds the App's installation listing until a test opens the gate, and counts how often it was asked.
type gatedGitHub struct {
	repos.GitHub
	mu    sync.Mutex
	gate  chan struct{}
	calls atomic.Int64
}

// hold makes GitHub slow from now on and returns the gate that lets it answer again.
func (g *gatedGitHub) hold() chan struct{} {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.gate = make(chan struct{})
	return g.gate
}

func (g *gatedGitHub) ListAppInstallations(ctx context.Context) ([]github.Installation, error) {
	g.calls.Add(1)
	g.mu.Lock()
	gate := g.gate
	g.mu.Unlock()
	select {
	case <-gate:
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

	// The first listing starts the sync and answers at once; a later read has the rows (CRSP657).
	waitFor(t, func() bool {
		res, b := h.do("GET", "/api/v1/github/repositories", nil, owner, nil)
		return res.StatusCode == 200 && strings.Contains(string(b), "alice/app")
	})
	// Each read of an old listing starts a refresh: let the last one end before GitHub turns slow and the new
	// repository appears, or it would carry that repository in (the read above is the last one until the hold).
	waitFor(t, func() bool { return !h.repos.SyncRunning() })
	gate = gh.hold() // GitHub is slow from now on
	h.fake.AddRepo(101, 10, "alice", "lib", true, 1)
	before := gh.calls.Load()

	start := time.Now()
	for range 3 {
		res, b := h.doNow("/api/v1/github/repositories", owner)
		if res.StatusCode != 200 || !strings.Contains(string(b), "alice/app") || strings.Contains(string(b), "alice/lib") {
			t.Fatalf("stored rows expected while GitHub is slow: %d %s", res.StatusCode, b)
		}
	}
	_, _ = h.doNow("/api/v1/github/installations", owner)
	if d := time.Since(start); d > 2*time.Second {
		t.Fatalf("four calls took %s while GitHub was held: the page waited for GitHub", d)
	}
	// A sync that started before the hold may still finish; the next read then starts the one held sync.
	waitFor(t, func() bool {
		_, _ = h.doNow("/api/v1/github/repositories", owner)
		return gh.calls.Load() > before
	})
	if n := gh.calls.Load() - before; n > 2 {
		t.Fatalf("GitHub was asked %d times while one refresh was held, want at most 2 (one sync at a time)", n)
	}

	close(gate) // GitHub answers: the next read has the new row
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

// CRSP645, CRSP657: a first listing (nothing stored) never waits for GitHub. A blocked GitHub gets the stored (empty)
// list at once, stale without a reason while the sync runs; a second request is not held by the slow sync and asks
// GitHub no second time; the rows arrive on a later read once GitHub answers.
func TestFirstRepositoryListDoesNotHangOnSlowGitHub(t *testing.T) {
	var gh *gatedGitHub
	h := newHarnessWith(t, nil, func(c *repos.Config, _ *Options) {
		gh = &gatedGitHub{GitHub: c.GitHub, gate: make(chan struct{})}
		c.GitHub = gh
	})
	owner, _ := h.setup(1, "alice")
	h.fake.AddInstall(10, "alice", "User", 1)
	h.fake.AddRepo(100, 10, "alice", "app", true, 1)

	for range 2 {
		start := time.Now()
		res, b := h.doNow("/api/v1/github/repositories?pool=on&limit=100", owner)
		if d := time.Since(start); d > time.Second {
			t.Fatalf("first listing took %s with GitHub blocked", d)
		}
		if res.StatusCode != 200 || !strings.Contains(string(b), `"stale":true`) || strings.Contains(string(b), `"reason"`) {
			t.Fatalf("want 200, stale, no reason while the sync runs: %d %s", res.StatusCode, b)
		}
	}
	waitFor(t, func() bool { return gh.calls.Load() == 1 })
	if n := gh.calls.Load(); n != 1 {
		t.Fatalf("GitHub asked %d times, want 1 (single flight)", n)
	}

	close(gh.gate)
	waitFor(t, func() bool {
		_, b := h.do("GET", "/api/v1/github/repositories", nil, owner, nil)
		return strings.Contains(string(b), "alice/app")
	})
}
