package api

import (
	"context"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poollayers"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// silentAgents is a layer adder whose machines stop answering once hang is set: Status waits until its context ends,
// the way a pool layer step over the agent link waits minutes for an agent that does not answer.
type silentAgents struct {
	hang  atomic.Bool
	calls atomic.Int64
}

func (a *silentAgents) Status(ctx context.Context, layer string, _ []string) (poollayers.Status, error) {
	a.calls.Add(1)
	if a.hang.Load() {
		<-ctx.Done()
		return poollayers.Status{}, ctx.Err()
	}
	return poollayers.Status{Layer: layer, Route: poollayers.RouteOf(layer).Route, State: needs.LayerAdding}, nil
}

func (a *silentAgents) Add(context.Context, audit.Actor, string, []string) (poollayers.Status, error) {
	return poollayers.Status{}, nil
}

func (a *silentAgents) Idle(context.Context, []string) (bool, error) { return true, nil }

// CRSP657: v0.1.63 still hung on GET /github/repositories?limit=5 with rows stored. Every list row asked the
// machines' agents for its layer states (pool layer steps with minutes of timeout). With GitHub that never answers
// and agents that never answer, every list call answers within a second from stored data and the last layer state.
func TestRepositoryListNeverWaitsOnGitHubOrAgents(t *testing.T) {
	var offset atomic.Int64
	offset.Store(int64(-5 * time.Minute))
	var gh *gatedGitHub
	h := newHarnessWith(t, nil, func(c *repos.Config, _ *Options) {
		open := make(chan struct{})
		close(open)
		gh = &gatedGitHub{GitHub: c.GitHub, gate: open}
		c.GitHub = gh
		c.Now = func() time.Time { return time.Now().Add(time.Duration(offset.Load())) }
	})
	owner, csrf := h.setup(1, "alice")
	h.fake.AddInstall(10, "alice", "User", 1)
	h.fake.AddRepo(100, 10, "alice", "app", true, 1)
	h.fake.SetWorkflow("alice/app", ".github/workflows/e2e.yml", layerWorkflow)
	h.repos.SetNeedsPool(homeNeedsPool{})
	agents := &silentAgents{}
	h.repos.SetLayerAdder(agents)
	h.repos.SetLayersMode(&apiMode{})
	// The first listing starts the sync and answers at once; a later read has the rows (CRSP657).
	waitFor(t, func() bool {
		res, b := h.do("GET", "/api/v1/github/repositories", nil, owner, nil)
		return res.StatusCode == 200 && strings.Contains(string(b), "alice/app")
	})
	if res, b := h.do("POST", "/api/v1/repositories/100/needs/scan", nil, owner, map[string]string{"X-CSRF-Token": csrf}); res.StatusCode != 200 {
		t.Fatalf("scan: %d %s", res.StatusCode, b)
	}

	// From now on GitHub and the agents never answer, and both the listing and the layer state are old.
	gate := gh.hold()
	agents.hang.Store(true)
	offset.Store(int64(-4 * time.Minute))
	before := agents.calls.Load()

	for _, path := range []string{"/api/v1/github/repositories?limit=5", "/api/v1/github/repositories?pool=on&limit=5",
		"/api/v1/github/repositories?pool=on&limit=100", "/api/v1/github/installations"} {
		start := time.Now()
		res, b := h.do("GET", path, nil, owner, nil)
		if d := time.Since(start); d > time.Second {
			t.Fatalf("%s took %s with GitHub and the agents silent", path, d)
		}
		if res.StatusCode != 200 {
			t.Fatalf("%s: %d %s", path, res.StatusCode, b)
		}
		if strings.HasPrefix(path, "/api/v1/github/repositories?limit") && !strings.Contains(string(b), "alice/app") {
			t.Fatalf("%s: stored row expected: %s", path, b)
		}
	}
	// The layer state was read again beside the list, once, not by the list.
	waitFor(t, func() bool { return agents.calls.Load() > before })
	if n := agents.calls.Load() - before; n != 1 {
		t.Fatalf("the agents were asked %d times for one layer, want 1 (one read at a time)", n)
	}
	close(gate)
}
