package runners

import (
	"context"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// slowGitHub is a GitHub whose runner list does not answer until released, and
// ignores the context, like a stuck connection.
type slowGitHub struct {
	*fakeGitHub
	release chan struct{}
	calls   atomic.Int32
}

func (g *slowGitHub) ListRunners(context.Context, int64, github.RunnerScope) ([]github.Runner, error) {
	g.calls.Add(1)
	<-g.release
	return nil, nil
}

// fastGitHub answers at once with every runner of the pool online.
type fastGitHub struct {
	*fakeGitHub
	names func() []string
}

func (g *fastGitHub) ListRunners(context.Context, int64, github.RunnerScope) ([]github.Runner, error) {
	var out []github.Runner
	for i, n := range g.names() {
		out = append(out, github.Runner{ID: int64(i + 1), Name: n, Status: "online"})
	}
	return out, nil
}

func sevenRepoRig(t *testing.T) (*rig, Record) {
	t.Helper()
	var repos []PoolRepo
	for i, n := range []string{"a", "b", "c", "d", "e", "f", "g"} {
		repos = append(repos, repo(int64(i+1), n))
	}
	r, p := poolRig(t, &repos)
	if len(r.kids(t)) != 7 {
		t.Fatalf("kids = %d", len(r.kids(t)))
	}
	for _, k := range r.kids(t) {
		if err := r.store.SetRunnerState(context.Background(), k.ID, Idle, ""); err != nil {
			t.Fatal(err)
		}
	}
	return r, p
}

// CRSP796: 7 scopes whose GitHub list does not answer: the lookup answers within
// the shared deadline (one wait, not one per scope), from the cached facts.
func TestGetViewAnswersInTimeWhenGitHubIsSlowForEveryScope(t *testing.T) {
	old := liveLookupTimeout
	liveLookupTimeout = 200 * time.Millisecond
	t.Cleanup(func() { liveLookupTimeout = old })
	r, p := sevenRepoRig(t)
	slow := &slowGitHub{fakeGitHub: r.gh, release: make(chan struct{})}
	t.Cleanup(func() { close(slow.release) })
	r.svc.GitHub = slow
	// The last refresh knew every scope: GitHub lists all seven registrations online.
	for _, k := range r.kids(t) {
		r.svc.facts.mu.Lock()
		if r.svc.facts.gh == nil {
			r.svc.facts.gh = map[string]ghEntry{}
		}
		r.svc.facts.gh[ghKey(k.Scope)] = ghEntry{list: ghList{ok: true, list: []github.Runner{{ID: 1, Name: k.Name, Status: "online"}}}}
		r.svc.facts.mu.Unlock()
	}
	start := time.Now()
	v, err := r.svc.GetView(context.Background(), p.ID)
	elapsed := time.Since(start)
	if err != nil {
		t.Fatal(err)
	}
	if elapsed > liveLookupTimeout+300*time.Millisecond {
		t.Fatalf("the lookup took %v, the shared deadline is %v", elapsed, liveLookupTimeout)
	}
	if got := slow.calls.Load(); got != 7 {
		t.Fatalf("GitHub lists asked = %d, want 7 (side by side)", got)
	}
	if v.ID != p.ID || v.State != Idle {
		t.Fatalf("state = %s (%s), want idle from the cached facts", v.State, v.Reason)
	}
}

// CRSP796: with no cached facts either, the page still answers and says the
// state is not known.
func TestGetViewSaysNotKnownWhenGitHubIsSlowAndNothingIsCached(t *testing.T) {
	old := liveLookupTimeout
	liveLookupTimeout = 100 * time.Millisecond
	t.Cleanup(func() { liveLookupTimeout = old })
	r, p := sevenRepoRig(t)
	slow := &slowGitHub{fakeGitHub: r.gh, release: make(chan struct{})}
	t.Cleanup(func() { close(slow.release) })
	r.svc.GitHub = slow
	start := time.Now()
	v, err := r.svc.GetView(context.Background(), p.ID)
	if err != nil {
		t.Fatal(err)
	}
	if e := time.Since(start); e > liveLookupTimeout+300*time.Millisecond {
		t.Fatalf("the lookup took %v", e)
	}
	if v.State == Idle || v.Reason == "" {
		t.Fatalf("state = %s (%q), want a state that says it is not known", v.State, v.Reason)
	}
}

// CRSP796: a fast GitHub still gives live facts, not the cache.
func TestGetViewUsesLiveFactsWhenGitHubIsFast(t *testing.T) {
	r, p := sevenRepoRig(t)
	r.svc.GitHub = &fastGitHub{fakeGitHub: r.gh, names: func() []string {
		var n []string
		for _, k := range r.kids(t) {
			n = append(n, k.Name)
		}
		return n
	}}
	// The cache says GitHub lists nothing; live says online.
	for _, k := range r.kids(t) {
		r.svc.facts.mu.Lock()
		if r.svc.facts.gh == nil {
			r.svc.facts.gh = map[string]ghEntry{}
		}
		r.svc.facts.gh[ghKey(k.Scope)] = ghEntry{list: ghList{ok: true}}
		r.svc.facts.mu.Unlock()
	}
	v, err := r.svc.GetView(context.Background(), p.ID)
	if err != nil {
		t.Fatal(err)
	}
	if v.State != Idle {
		t.Fatalf("state = %s (%s), want idle from the live facts", v.State, v.Reason)
	}
}
