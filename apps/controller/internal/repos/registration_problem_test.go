package repos

import (
	"context"
	"strings"
	"testing"
)

// CRSP837 (LOOK509): a repository with a runner registration that needs the
// person gets the registration problem code, with no action of its own.
func TestRegistrationNeedsGiveTheRepositoryAProblem(t *testing.T) {
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	repo := Repository{ID: 100, FullName: "alice/web", Owner: "alice", Name: "web", Visibility: "private", PoolOn: true}

	if p := e.svc.problemOf(ctx, repo); p != nil {
		t.Fatalf("no source, no problem: %+v", p)
	}
	need := map[string]int{"alice/web": 1}
	e.svc.SetRegistrationNeeds(func(context.Context) map[string]int { return need })
	p := e.svc.problemOf(ctx, repo)
	if p == nil || p.Code != ProblemRunnerGroupNotOpen || len(p.Actions) != 0 ||
		p.Text != "A runner registration for this repository needs you. Open Runners and read the Why column." {
		t.Fatalf("one: %+v", p)
	}
	need["alice/web"] = 3
	if p := e.svc.problemOf(ctx, repo); p == nil || !strings.HasPrefix(p.Text, "3 runner registrations for this repository need you.") {
		t.Fatalf("three: %+v", p)
	}
	// Another repository, or one whose pool is off, has none.
	other := repo
	other.FullName = "alice/other"
	if p := e.svc.problemOf(ctx, other); p != nil {
		t.Errorf("other repository: %+v", p)
	}
	off := repo
	off.PoolOn = false
	if p := e.svc.problemOf(ctx, off); p != nil {
		t.Errorf("pool off: %+v", p)
	}
	// A public repository on the pool while the setting is off keeps its own problem first.
	pub := repo
	pub.Visibility = "public"
	e.setPublic(false)
	if p := e.svc.problemOf(ctx, pub); p == nil || p.Code != ProblemPublicPoolOnWhileOff {
		t.Errorf("public problem must win: %+v", p)
	}
}
