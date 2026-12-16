package runners

import (
	"context"
	"errors"
	"strings"
	"time"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// OPS126: a registration whose state folder in the pool container is gone
// cannot run its own deregistration. The controller deletes it on GitHub with
// its own access, the removal goes on, and the pool runner record is deleted.
func TestRemovingAPoolWhoseRegistrationStateIsGoneFinishes(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b")}
	r, p := poolRig(t, &repos)
	var kid Record
	for _, k := range r.list(t) {
		if k.PoolRunnerID == p.ID {
			kid = k
		}
	}
	r.gh.runners = []github.Runner{{ID: 88, Name: kid.Name, Status: "offline"}}
	r.ag.rmErrFor = map[string]error{kid.ID: errors.New("deregister failed (exit 2): sh: 1: cd: can't cd to /state/" + kid.Name)}
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	if err := finish(ctx); err != nil {
		t.Fatalf("removal failed: %v", err)
	}
	if left := r.list(t); len(left) != 0 {
		t.Errorf("records left: %+v", left)
	}
	found := false
	for _, id := range r.gh.deleted {
		found = found || id == 88
	}
	if !found {
		t.Errorf("GitHub delete calls = %v, want one for 88", r.gh.deleted)
	}
}

// healKid is the one registration of the pool runner p, left not clean.
func healKid(t *testing.T, r *rig, p Record) Record {
	t.Helper()
	for _, k := range r.list(t) {
		if k.PoolRunnerID == p.ID {
			h := Hygiene{KeepDependencies: k.KeepDependencies, UncleanReason: "the pool container of this machine does not list runner " + k.Name}
			if err := r.store.SetRunnerHygiene(context.Background(), k.ID, h); err != nil {
				t.Fatal(err)
			}
			k.UncleanReason = h.UncleanReason
			return k
		}
	}
	t.Fatal("no registration")
	return Record{}
}

// OPS126: a registration left not clean heals without a click. The controller
// sends Clean up now itself after 0, 1, 2, 4 and 8 minutes; when it is still
// not clean after the fourth try, the registration is removed and made again,
// and the audit says so.
func TestHealPushesCleanNowWithBackoffThenMakesTheRunnerAgain(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	kid := healKid(t, r, p)
	var pushed []string
	r.svc.PushCleanNow = func(_, name string) { pushed = append(pushed, name) }
	start := r.clock
	at := func(d time.Duration) { r.clock = start.Add(d); r.svc.HealUnclean(ctx) }
	for _, step := range []struct {
		at   time.Duration
		want int
	}{{0, 1}, {30 * time.Second, 1}, {time.Minute, 2}, {2 * time.Minute, 2}, {3 * time.Minute, 3}, {7 * time.Minute, 4}, {14 * time.Minute, 4}} {
		at(step.at)
		if len(pushed) != step.want {
			t.Fatalf("at %s: %d pushes, want %d", step.at, len(pushed), step.want)
		}
	}
	if pushed[0] != kid.Name {
		t.Errorf("pushed %v, want %s", pushed, kid.Name)
	}
	at(15 * time.Minute)
	if len(pushed) != 4 {
		t.Errorf("the fifth try pushed again: %v", pushed)
	}
	if _, err := r.store.GetRunner(ctx, kid.ID); err == nil {
		t.Fatal("the registration that stayed not clean was not removed")
	}
	var again Record
	for _, k := range r.list(t) {
		if k.PoolRunnerID == p.ID {
			again = k
		}
	}
	if again.ID == "" || again.Name != kid.Name || again.UncleanReason != "" {
		t.Fatalf("the registration was not made again: %+v", again)
	}
	audited := false
	for _, e := range r.au.entries {
		audited = audited || strings.Contains(e, "runner.heal_recreated") && strings.Contains(e, kid.Name)
	}
	if !audited {
		t.Errorf("no audit line for the remake: %v", r.au.entries)
	}
	at(30 * time.Minute)
	if len(pushed) != 4 {
		t.Errorf("a clean runner was pushed: %v", pushed)
	}
}

// OPS126: a registration that turns clean again stops the heal and starts its
// count over.
func TestHealStopsWhenTheRunnerIsCleanAgain(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	kid := healKid(t, r, p)
	n := 0
	r.svc.PushCleanNow = func(_, _ string) { n++ }
	r.svc.HealUnclean(ctx)
	if err := r.svc.ReportClean(ctx, kid.MachineID, kid.Name, 0, ""); err != nil {
		t.Fatal(err)
	}
	r.clock = r.clock.Add(time.Hour)
	r.svc.HealUnclean(ctx)
	if n != 1 {
		t.Errorf("pushes = %d, want 1", n)
	}
	if _, err := r.store.GetRunner(ctx, kid.ID); err != nil {
		t.Errorf("a clean registration was removed: %v", err)
	}
}

// OPS126: the remake of a registration whose state folder is gone goes on: the
// agent's "can't cd" is a registration that is already gone.
func TestHealRemakesARegistrationWhoseStateIsGone(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	kid := healKid(t, r, p)
	r.ag.rmErrFor = map[string]error{kid.ID: errors.New("deregister failed (exit 2): sh: 1: cd: can't cd to /state/" + kid.Name)}
	r.svc.PushCleanNow = func(_, _ string) {}
	for _, m := range []time.Duration{0, 1, 3, 7, 15} {
		r.clock = r.clock.Add(m * time.Minute)
		r.svc.HealUnclean(ctx)
	}
	if _, err := r.store.GetRunner(ctx, kid.ID); err == nil {
		t.Fatalf("not removed; audit: %v", r.au.entries)
	}
}

// OPS126: a registration whose pool runner is going away (here its removal
// failed) and whose state the machine no longer lists leaves its same-name
// offline entries at GitHub to no runner: the sweep removes them, never the id
// the record holds and never a busy one. While the machine still lists it, or
// its pool runner is well, they stay (OPS123).
func TestSweepRemovesSameNameEntriesOfARegistrationNoRunnerOwns(t *testing.T) {
	ctx := context.Background()
	r, reg := poolRegRig(t, Idle, "")
	reg.Name = "gameroompc-pool-2-r1298239042"
	reg.ID = "r_reg2"
	reg.GitHubRunnerID = 100
	if err := r.store.InsertRunner(ctx, reg); err != nil {
		t.Fatal(err)
	}
	r.svc.PoolRepos = func(context.Context) ([]PoolRepo, error) {
		return []PoolRepo{{ID: 1378816711, FullName: "a/b", Scope: Scope{Kind: "repository", RepositoryID: 1378816711}}}, nil
	}
	list := []github.Runner{
		{ID: 99, Name: reg.Name, Status: "offline"},
		{ID: 98, Name: reg.Name, Status: "offline", Busy: true},
	}
	sweep := func() []int64 {
		r.gh.deleted = nil
		r.gh.runners = append([]github.Runner(nil), list...)
		if _, err := r.svc.SweepStaleRegistrations(ctx, "recovery"); err != nil {
			t.Fatal(err)
		}
		return r.gh.deleted
	}
	if got := sweep(); len(got) != 0 {
		t.Fatalf("its pool runner is well: deleted %v", got)
	}
	p := Record{ID: "r_pool"}
	if err := r.store.SetRunnerState(ctx, p.ID, Failed, "removal failed"); err != nil {
		t.Fatal(err)
	}
	if got := sweep(); len(got) != 1 || got[0] != 99 {
		t.Fatalf("deleted %v, want only 99", got)
	}
	r.svc.Services = func(context.Context, string) ([]backend.Found, error) {
		return []backend.Found{{Name: reg.Name, ServiceName: reg.ServiceName}}, nil
	}
	if got := sweep(); len(got) != 0 {
		t.Fatalf("the machine still lists it: deleted %v", got)
	}
}
