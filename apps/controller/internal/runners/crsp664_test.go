package runners

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// CRSP664: only registrations in crsp's own naming that no record owns, offline
// and not busy, are deleted; every other name is left alone.
func TestSweepStaleRegistrations(t *testing.T) {
	r, reg := poolRegRig(t, Idle, "")
	reg.Name = "box-pool-1-r1378816711"
	_ = r.store.InsertRunner(context.Background(), reg)
	pool, _ := r.store.GetRunner(context.Background(), "r_pool")
	pool.Name = "box-pool-1"
	_ = r.store.InsertRunner(context.Background(), pool)
	r.gh.runners = []github.Runner{
		{ID: 1, Name: "box-pool-1-r1378816711", Status: "offline"}, // owned by a record
		{ID: 2, Name: "box-pool-4-r1378816711", Status: "offline"}, // removed pool runner of this machine
		{ID: 3, Name: "box-win-1-r22", Status: "offline"},          // replaced runner
		{ID: 4, Name: "box-win-2-r22", Status: "online"},           // online: left
		{ID: 5, Name: "box-win-3-r22", Status: "offline", Busy: true},
		{ID: 6, Name: "someone-else-r5", Status: "offline"}, // not this machine
		{ID: 7, Name: "box-notes", Status: "offline"},       // not the registration shape
	}
	r.svc.PoolRepos = func(context.Context) ([]PoolRepo, error) {
		return []PoolRepo{{ID: 1378816711, FullName: "a/b", Scope: Scope{Kind: "repository", RepositoryID: 1378816711}}}, nil
	}
	got, err := r.svc.SweepStaleRegistrations(context.Background(), "recovery")
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || len(r.gh.deleted) != 2 || r.gh.deleted[0] != 2 || r.gh.deleted[1] != 3 {
		t.Fatalf("removed %v deleted %v", got, r.gh.deleted)
	}
	if !strings.Contains(strings.Join(r.au.entries, "\n"), "runner.stale_registration_removed") {
		t.Fatal("an audit row per deletion")
	}
	// a running plan: nothing is touched
	r.gh.deleted = nil
	r.svc.beginRun("p1")
	if got, _ := r.svc.SweepStaleRegistrations(context.Background(), "recovery"); len(got) != 0 || len(r.gh.deleted) != 0 {
		t.Fatalf("a plan runs: %v", got)
	}
	r.svc.endRun("p1")
	// an unreadable list removes nothing
	r.gh.listErr = errors.New("boom")
	if _, err := r.svc.SweepStaleRegistrations(context.Background(), "recovery"); err == nil || len(r.gh.deleted) != 0 {
		t.Fatalf("fail closed: %v %v", err, r.gh.deleted)
	}
}

// CRSP664: no re-registration of a container runner while its machine's engine
// is down, and a failed try waits before the next one, longer each time.
func TestRecoverHoldsWhileEngineDownAndBacksOff(t *testing.T) {
	old := ReregisterFailedPrefix + "x"
	r, reg := poolRegRig(t, Failed, old)
	reg.Isolation = "container"
	_ = r.store.InsertRunner(context.Background(), reg)
	ctx := context.Background()
	down := true
	r.svc.EngineDown = func(context.Context, string) (bool, string) { return down, "Docker does not answer" }
	r.svc.Release = "0.1.99"
	for i := 0; i < 3; i++ {
		res, _ := r.svc.RecoverLostRegistrations(ctx, "recovery")
		if len(res.Failed) != 0 || len(r.ag.added) != 0 {
			t.Fatalf("pass %d: engine down, no try: %+v adds %d", i, res, len(r.ag.added))
		}
	}
	held := 0
	for _, e := range r.au.entries {
		if strings.Contains(e, "runner.reregister_held") {
			held++
		}
	}
	if held != 1 {
		t.Fatalf("the hold is written once, not each pass: %d", held)
	}
	// engine back, the try fails: the wait starts at one minute and doubles
	down = false
	r.ag.addErr = errors.New("boom")
	_, _ = r.svc.RecoverLostRegistrations(ctx, "recovery")
	if len(r.ag.added) != 1 {
		t.Fatalf("one try once the engine answers: %d", len(r.ag.added))
	}
	r.reset(ctx, t, reg, old)
	_, _ = r.svc.RecoverLostRegistrations(ctx, "recovery")
	if len(r.ag.added) != 1 {
		t.Fatalf("waits for the backoff: %d", len(r.ag.added))
	}
	r.clock = r.clock.Add(61 * time.Second)
	r.reset(ctx, t, reg, old)
	_, _ = r.svc.RecoverLostRegistrations(ctx, "recovery")
	if len(r.ag.added) != 2 {
		t.Fatalf("tries after the wait: %d", len(r.ag.added))
	}
	r.reset(ctx, t, reg, old)
	r.clock = r.clock.Add(61 * time.Second)
	_, _ = r.svc.RecoverLostRegistrations(ctx, "recovery")
	if len(r.ag.added) != 2 {
		t.Fatalf("the second wait is two minutes: %d", len(r.ag.added))
	}
}

// reset puts the record back to the failed state a service list leaves it in.
func (r *rig) reset(ctx context.Context, t *testing.T, reg Record, reason string) {
	t.Helper()
	reg.State, reg.Reason = Failed, reason
	if err := r.store.InsertRunner(ctx, reg); err != nil {
		t.Fatal(err)
	}
}

// CRSP664: Register again leaves an audit row when pressed, and says why when
// it cannot run, also for a pool runner.
func TestReregisterRunnerAuditsAndSaysWhy(t *testing.T) {
	r, reg := poolRegRig(t, Failed, "register service: already exists")
	ctx := context.Background()
	r.gh.listErr = errors.New("down")
	_, err := r.svc.ReregisterRunner(ctx, "r_pool", "luis")
	if err == nil || !strings.Contains(err.Error(), "GitHub could not be read") {
		t.Fatalf("the reason is said: %v", err)
	}
	if !strings.Contains(strings.Join(r.au.entries, "\n"), "runner.reregister_asked") {
		t.Fatal("a row for the press")
	}
	_ = reg
}
