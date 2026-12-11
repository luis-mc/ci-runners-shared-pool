package runners

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// hangAgent is an agent whose removal never answers until its context ends: a
// container engine that does not respond.
type hangAgent struct{ *fakeAgent }

func (h hangAgent) RemoveRunner(ctx context.Context, _ string, _ RemoveRequest) error {
	<-ctx.Done()
	return ctx.Err()
}

func (r *rig) events(parent string) []string {
	var out []string
	for _, e := range r.au.entries {
		if strings.Contains(e, "|"+ActionRemoveStep+"|") && strings.Contains(e, "|"+parent+"|") {
			out = append(out, e)
		}
	}
	return out
}

func offlineKids(t *testing.T, r *rig, parent Record) {
	t.Helper()
	r.gh.runners = nil
	for i, k := range r.kids(t) {
		r.gh.runners = append(r.gh.runners, github.Runner{ID: int64(70 + i), Name: k.Name, Status: "offline"})
	}
}

// CRSP797: an idle pool runner whose registrations GitHub shows offline is
// removed within one poll: rows gone, one GitHub delete per registration,
// events on the runner.
func TestRemovingAnIdlePoolRunnerWithOfflineRegistrationsFinishes(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b")}
	r, p := poolRig(t, &repos)
	offlineKids(t, r, p)
	start := r.clock
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	if err := finish(ctx); err != nil {
		t.Fatal(err)
	}
	if left := r.list(t); len(left) != 0 {
		t.Errorf("records left: %+v", left)
	}
	if len(r.gh.deleted) != 2 {
		t.Errorf("GitHub deletes = %v, want one per registration", r.gh.deleted)
	}
	if waited := r.clock.Sub(start); waited >= r.svc.Poll {
		t.Errorf("waited %s, want less than one poll", waited)
	}
	ev := strings.Join(r.events(p.ID), "\n")
	for _, want := range []string{"remove asked", "deleted from GitHub", "row is removed"} {
		if !strings.Contains(ev, want) {
			t.Errorf("events lack %q:\n%s", want, ev)
		}
	}
}

// CRSP797: Remove on a row already in `finishing jobs` checks again now and
// finishes; it never does nothing.
func TestRemoveOnADrainingPoolRunnerChecksAgainAndFinishes(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b")}
	r, p := poolRig(t, &repos)
	offlineKids(t, r, p)
	for _, rec := range append(r.kids(t), p) {
		if err := r.store.SetRunnerState(ctx, rec.ID, Draining, "remove asked"); err != nil {
			t.Fatal(err)
		}
	}
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	if err := finish(ctx); err != nil {
		t.Fatal(err)
	}
	if left := r.list(t); len(left) != 0 {
		t.Errorf("records left: %+v", left)
	}
	if len(r.events(p.ID)) == 0 {
		t.Error("the second Remove wrote no event")
	}
}

// CRSP797: an idle check that keeps failing turns the row failed with one
// reason after the error timeout; it never stays Draining with no event.
func TestErroringIdleCheckFailsTheRowWithOneReason(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	r.gh.listErr = errors.New("github is unreachable")
	r.svc.ErrorTimeout = 5 * time.Minute
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	start := r.clock
	if err := finish(ctx); err == nil {
		t.Fatal("the failure was swallowed")
	}
	if waited := r.clock.Sub(start); waited < 5*time.Minute {
		t.Errorf("gave up after %s, want it to keep asking for the error timeout", waited)
	}
	rec, err := r.store.GetRunner(ctx, p.ID)
	if err != nil {
		t.Fatal(err)
	}
	if rec.State == Draining || rec.State == Removing {
		t.Fatalf("the row stays %s", rec.State)
	}
	if !strings.HasPrefix(rec.Reason, RemoveFailedPrefix) || strings.Count(rec.Reason, "github is unreachable") != 1 {
		t.Errorf("reason = %q, want one clear reason", rec.Reason)
	}
	if ev := r.events(p.ID); len(ev) < 2 {
		t.Errorf("events = %v, want the ask and the failure", ev)
	}
	if v := poolViewBase(rec, nil, nil, ""); v.State != Failed {
		t.Errorf("the console state is %s, want failed so Remove shows again", v.State)
	}
}

// CRSP797: a container engine that does not answer ends the removal with one
// reason; the row is not left in `finishing jobs`.
func TestUnansweringEngineFailsTheRowAfterTheStepTimeout(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	offlineKids(t, r, p)
	r.svc.Agent = hangAgent{r.ag}
	r.svc.StepTimeout = 20 * time.Millisecond
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	if err := finish(ctx); err == nil {
		t.Fatal("the hang was swallowed")
	}
	rec, _ := r.store.GetRunner(ctx, p.ID)
	if rec.State == Draining || rec.State == Removing || !strings.Contains(rec.Reason, "did not answer") {
		t.Errorf("row = %s %q", rec.State, rec.Reason)
	}
}

// CRSP797: a pool runner's idle check reads its registrations, never its own
// pool scope.
func TestPoolRunnerIdleReadsItsRegistrations(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	kid := r.kids(t)[0]
	r.gh.runners = []github.Runner{{ID: 5, Name: kid.Name, Status: "online", Busy: true}}
	if idle, job, err := r.svc.idle(ctx, p); err != nil || idle || job == "" {
		t.Errorf("busy registration: idle=%v job=%q err=%v", idle, job, err)
	}
	r.gh.runners[0].Busy = false
	if idle, _, err := r.svc.idle(ctx, p); err != nil || !idle {
		t.Errorf("idle registration: idle=%v err=%v", idle, err)
	}
}
