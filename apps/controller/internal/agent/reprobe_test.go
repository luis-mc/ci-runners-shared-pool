package agent

import (
	"context"
	"testing"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
)

func dockerUsableIn(f *agentv1.Facts) bool {
	for _, b := range f.GetBackends() {
		if b.GetName() == "docker" {
			return b.GetUsable()
		}
	}
	return false
}

func lastFacts(s *sent) *agentv1.Facts {
	s.mu.Lock()
	defer s.mu.Unlock()
	var out *agentv1.Facts
	for _, m := range s.msgs {
		if f := m.GetFacts(); f != nil {
			out = f
		}
	}
	return out
}

// CRSP828 a: docker is not usable before the install; the next re-probe says it is,
// with no agent restart.
func TestReprobeSeesDockerAfterInstall(t *testing.T) {
	up := okRule("docker version", "27.0.1")
	sys := &fixSys{goos: "linux", rules: []*fixRule{
		{prefix: "docker version", res: load.Result{}, ok: false, then: up},
	}}
	l, s := newFixLink(sys, Config{})
	l.reprobe(context.Background())
	l.bg.Wait()
	if f := lastFacts(s); f == nil || dockerUsableIn(f) {
		t.Fatalf("before the install docker must not be usable: %v", f)
	}
	if !l.engineNotUsable() {
		t.Fatal("the link must know the engine is not usable")
	}
	// the throttle: a tick right after sends nothing new; a tick 30 s later re-probes.
	now := time.Now()
	l.reprobeIfBroken(context.Background(), now)
	l.bg.Wait()
	if !dockerUsableIn(lastFacts(s)) {
		t.Fatalf("the heartbeat re-probe must see docker: %v", lastFacts(s))
	}
	if l.engineNotUsable() {
		t.Fatal("the engine is usable now")
	}
}

func TestReprobeIsThrottled(t *testing.T) {
	sys := &fixSys{goos: "linux"}
	l, s := newFixLink(sys, Config{})
	l.reprobe(context.Background())
	l.bg.Wait()
	now := time.Now()
	l.reprobeIfBroken(context.Background(), now)
	l.reprobeIfBroken(context.Background(), now.Add(5*time.Second))
	l.bg.Wait()
	n := func() int {
		s.mu.Lock()
		defer s.mu.Unlock()
		c := 0
		for _, m := range s.msgs {
			if m.GetFacts() != nil {
				c++
			}
		}
		return c
	}
	if n() != 2 { // the first reprobe plus one throttled tick
		t.Fatalf("facts sent = %d, want 2", n())
	}
	l.reprobeIfBroken(context.Background(), now.Add(31*time.Second))
	l.bg.Wait()
	if n() != 3 {
		t.Fatalf("after 30 s facts sent = %d, want 3", n())
	}
}
