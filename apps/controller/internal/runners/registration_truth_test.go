package runners

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// CRSP639: one answer to what a registration needs.
func TestRegistrationNeedListedFailedIsSetUp(t *testing.T) {
	cases := []struct {
		shown          State
		known, isListd bool
		want           RegNeed
	}{
		{Failed, true, true, NeedSetUp},
		{Failed, true, false, NeedRegister},
		{Failed, false, false, NeedSetUp},
		{NotRegistered, true, false, NeedRegister},
		{Idle, true, true, NeedNone},
		{Busy, true, true, NeedNone},
	}
	for _, c := range cases {
		if got := registrationNeed(c.shown, c.known, c.isListd); got != c.want {
			t.Errorf("registrationNeed(%s, known %v, listed %v) = %v, want %v", c.shown, c.known, c.isListd, got, c.want)
		}
	}
}

// failOneKid makes the registration of repository id fail and returns it.
func failOneKid(t *testing.T, r *rig, id int64, reason string) Record {
	t.Helper()
	for _, k := range r.kids(t) {
		if k.Scope.RepositoryID == id {
			if err := r.store.SetRunnerState(context.Background(), k.ID, Failed, reason); err != nil {
				t.Fatal(err)
			}
			return k
		}
	}
	t.Fatalf("no registration for repository %d", id)
	return Record{}
}

func TestPoolViewWorstRegistrationWinsOverIdle(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b")}
	r, p := poolRig(t, &repos)
	good := r.kids(t)
	failed := failOneKid(t, r, 2, SetUpAgainFailedPrefix+"agent said no (crsp v1.2.3)")
	for _, k := range good {
		if k.ID != failed.ID {
			r.gh.runners = append(r.gh.runners, github.Runner{ID: 5, Name: k.Name, Status: "online"})
		}
	}
	r.gh.runners = append(r.gh.runners, github.Runner{ID: 6, Name: failed.Name, Status: "online"})
	r.svc.RefreshFacts(ctx)
	v, err := r.svc.GetView(ctx, p.ID)
	if err != nil {
		t.Fatal(err)
	}
	if v.State != Failed || !strings.Contains(v.Reason, "luis-mc/b") || !strings.Contains(v.Reason, "agent said no") ||
		strings.Contains(v.Reason, "crsp v1.2.3") || strings.Contains(v.Reason, "could not be set up again") {
		t.Fatalf("pool runner = %s %q, want failed with the repository and a plain reason", v.State, v.Reason)
	}
	list, _ := r.svc.ListView(ctx, Filter{})
	if len(list) != 1 || list[0].State != Failed || list[0].Reason != v.Reason {
		t.Errorf("the table says %s %q, the page %s %q: they must agree", list[0].State, list[0].Reason, v.State, v.Reason)
	}
}

func TestReregisterFailedListedRegistrationSetsUpAgain(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	k := failOneKid(t, r, 1, SetUpAgainFailedPrefix+"agent said no")
	r.gh.runners = []github.Runner{{ID: 5, Name: k.Name, Status: "online"}}
	before := len(r.ag.added)
	v, err := r.svc.ReregisterRunner(ctx, p.ID, "u")
	if err != nil {
		t.Fatalf("a failed registration GitHub lists is set up again, got %v", err)
	}
	if len(r.ag.added) != before+1 {
		t.Errorf("agent adds = %d, want one more", len(r.ag.added)-before)
	}
	if v.State == Failed {
		t.Errorf("still failed after set up again: %q", v.Reason)
	}
}

func TestReregisterIdleListedRegistrationStillHasNothingToDo(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	k := r.kids(t)[0]
	r.gh.runners = []github.Runner{{ID: 5, Name: k.Name, Status: "online"}}
	if _, err := r.svc.ReregisterRunner(ctx, p.ID, "u"); err == nil {
		t.Fatal("an idle listed registration needs nothing")
	}
}

func TestNoBannerBeforePoolOn(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{}
	r, p := poolRig(t, &repos)
	v, err := r.svc.GetView(ctx, p.ID)
	if err != nil {
		t.Fatal(err)
	}
	if v.State != Idle || v.CanReregister || v.Registrations != 0 {
		t.Errorf("before the pool is on: %s, can reregister %v, %d registrations", v.State, v.CanReregister, v.Registrations)
	}
}

func TestPoolViewShowsDraining(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b")}
	r, p := poolRig(t, &repos)
	if _, _, err := r.svc.BeginRemove(ctx, p.ID, true, "u"); err != nil {
		t.Fatal(err)
	}
	list, err := r.svc.ListView(ctx, Filter{})
	if err != nil {
		t.Fatal(err)
	}
	if len(list) != 1 || list[0].State != Draining || !strings.Contains(list[0].Reason, "removing its registrations") {
		t.Fatalf("list = %+v, want one draining row that says what it does", list)
	}
}

func TestFailedRegistrationRemovalIsReported(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a")}
	r, p := poolRig(t, &repos)
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	r.ag.rmErr = errors.New("service would not stop")
	if err := finish(ctx); err == nil {
		t.Fatal("the removal failed, finish must say so")
	}
	v, err := r.svc.GetView(ctx, p.ID)
	if err != nil {
		t.Fatal(err)
	}
	if v.State != Failed || !strings.Contains(v.Reason, "Delete failed") || !strings.Contains(v.Reason, "service would not stop") {
		t.Errorf("view = %s %q, want a failed delete with its reason", v.State, v.Reason)
	}
}

func TestSyncPoolRegistrationsScopedToRepository(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{}
	r, _ := poolRig(t, &repos)
	repos = append(repos, repo(1, "a"), repo(2, "b"))
	if err := r.svc.SyncPoolRegistrationsFor(ctx, "u", 2, nil); err != nil {
		t.Fatal(err)
	}
	kids := r.kids(t)
	if len(kids) != 1 || kids[0].Scope.RepositoryID != 2 {
		t.Fatalf("registrations = %+v, want only repository 2's", kids)
	}
}

func TestSyncReportsPerRegistrationProgress(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{}
	r, _ := poolRig(t, &repos)
	repos = append(repos, repo(1, "a"))
	var said []string
	if err := r.svc.SyncPoolRegistrationsFor(ctx, "u", 1, func(s string) { said = append(said, s) }); err != nil {
		t.Fatal(err)
	}
	if len(said) != 1 || !strings.Contains(said[0], "luis-mc/a") || !strings.HasSuffix(said[0], "1 of 1 repositories") {
		t.Fatalf("progress = %q", said)
	}
}
