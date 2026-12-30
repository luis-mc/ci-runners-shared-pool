package runners

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// regRig has one pool slot "crsp-box-win-1" with a registration on repository 1,
// a second slot that is paused, and GitHub's list for repository 1.
func regRig(t *testing.T) *rig {
	t.Helper()
	r := newRig(machine("windows", "x64", true))
	r.svc.PoolRepos = func(context.Context) ([]PoolRepo, error) {
		return []PoolRepo{{ID: 1, FullName: "luis-mc/moobable", Scope: Scope{Kind: "repository", RepositoryID: 1}}}, nil
	}
	ctx := context.Background()
	add := func(rec Record) {
		if err := r.store.InsertRunner(ctx, rec); err != nil {
			t.Fatal(err)
		}
	}
	add(Record{ID: "p1", Name: "crsp-box-win-1", MachineID: "m1", OS: "windows", Kind: "persistent", Scope: Scope{Kind: ScopePool}, State: Idle, Managed: true})
	add(Record{ID: "k1", Name: "crsp-box-win-1-r1", MachineID: "m1", OS: "windows", Kind: "persistent", Scope: Scope{Kind: "repository", RepositoryID: 1}, State: Idle, Managed: true, PoolRunnerID: "p1", Labels: []string{"windows"}})
	add(Record{ID: "p2", Name: "crsp-box-win-2", MachineID: "m1", OS: "windows", Kind: "persistent", Scope: Scope{Kind: ScopePool}, State: Paused, Managed: true})
	add(Record{ID: "k2", Name: "crsp-box-win-2-r1", MachineID: "m1", OS: "windows", Kind: "persistent", Scope: Scope{Kind: "repository", RepositoryID: 1}, State: Idle, Managed: true, PoolRunnerID: "p2"})
	r.gh.runners = []github.Runner{
		{ID: 1, Name: "crsp-box-win-1-r1", Status: "online", OS: "Windows", Labels: []string{"self-hosted", "windows"}},
		{ID: 2, Name: "crsp-box-win-2-r1", Status: "online"},
		{ID: 3, Name: "crsp-box-old-r1", Status: "offline"},
		{ID: 4, Name: "hand-made", Status: "offline"},
		{ID: 5, Name: "hand-online", Status: "online"},
	}
	r.svc.RefreshFacts(ctx)
	return r
}

func regByName(t *testing.T, rs []Registration, name string) Registration {
	t.Helper()
	for _, g := range rs {
		if g.Name == name {
			return g
		}
	}
	t.Fatalf("no registration %s in %+v", name, rs)
	return Registration{}
}

func TestListRegistrationsJoinsSlotsAndFindsTheRest(t *testing.T) {
	r := regRig(t)
	rs, err := r.svc.ListRegistrations(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if len(rs) != 5 {
		t.Fatalf("got %d: %+v", len(rs), rs)
	}
	ok := regByName(t, rs, "crsp-box-win-1-r1")
	if ok.State != RegOnline || ok.SlotID != "p1" || !ok.MadeByCrsp || ok.Fix != "" || ok.Why != "" || ok.Repository != "luis-mc/moobable" || ok.MachineName != "box" || ok.OS != "windows" {
		t.Errorf("online registration: %+v", ok)
	}
	paused := regByName(t, rs, "crsp-box-win-2-r1")
	if paused.State != RegPaused || paused.Why != WhySlotPaused || paused.SlotID != "p2" || paused.NeedsYou() {
		t.Errorf("paused: %+v", paused)
	}
	gone := regByName(t, rs, "crsp-box-old-r1")
	if gone.State != RegOffline || !gone.MadeByCrsp || gone.Fix != FixRemoveRegistration || gone.SlotID != "" ||
		gone.Why != "Its pool slot on box was removed, so nothing runs this registration." || gone.MachineName != "box" || !gone.NeedsYou() {
		t.Errorf("slot gone: %+v", gone)
	}
	hand := regByName(t, rs, "hand-made")
	if hand.MadeByCrsp || hand.State != RegOffline || hand.Fix != "" || !strings.HasPrefix(hand.Why, "Made by hand on GitHub.") || !hand.NeedsYou() {
		t.Errorf("by hand offline: %+v", hand)
	}
	online := regByName(t, rs, "hand-online")
	if online.MadeByCrsp || online.State != RegOnline || online.Why != "" || online.NeedsYou() {
		t.Errorf("by hand online: %+v", online)
	}
}

func TestRegistrationWithoutItsParentSlotRecordIsGone(t *testing.T) {
	r := regRig(t)
	ctx := context.Background()
	_ = r.store.DeleteRunner(ctx, "p1")
	rs, _ := r.svc.ListRegistrations(ctx)
	g := regByName(t, rs, "crsp-box-win-1-r1")
	if g.Fix != FixRemoveRegistration || g.State != RegOffline || g.SlotID != "" {
		t.Errorf("%+v", g)
	}
}

func TestNeedingYouByRepositoryCountsFixAndOfflineByHand(t *testing.T) {
	r := regRig(t)
	got := r.svc.NeedingYouByRepository(context.Background())
	if got["luis-mc/moobable"] != 2 || len(got) != 1 {
		t.Errorf("got %v, want 2 (gone slot, by hand offline)", got)
	}
}

func TestRemoveStrayRegistrationByID(t *testing.T) {
	r := regRig(t)
	ctx := context.Background()
	rs, _ := r.svc.ListRegistrations(ctx)
	gone := regByName(t, rs, "crsp-box-old-r1")
	var nc *NeedsConfirmation
	if err := r.svc.RemoveRegistrationByID(ctx, gone.ID, false, "u"); !errors.As(err, &nc) || len(r.gh.deleted) != 0 {
		t.Fatalf("without a yes nothing goes: %v %v", err, r.gh.deleted)
	}
	if err := r.svc.RemoveRegistrationByID(ctx, gone.ID, true, "u"); err != nil || len(r.gh.deleted) != 1 || r.gh.deleted[0] != 3 {
		t.Fatalf("err %v deleted %v", err, r.gh.deleted)
	}
}

func TestRemoveRegistrationRefusals(t *testing.T) {
	r := regRig(t)
	ctx := context.Background()
	rs, _ := r.svc.ListRegistrations(ctx)
	// Made by hand: the prefix keeps crsp away from it.
	if err := r.svc.RemoveRegistrationByID(ctx, regByName(t, rs, "hand-made").ID, true, "u"); err == nil || !strings.Contains(err.Error(), "name prefix") {
		t.Errorf("by hand: %v", err)
	}
	// Online: left alone.
	if err := r.svc.RemoveRegistrationByID(ctx, regByName(t, rs, "hand-online").ID, true, "u"); err == nil || !strings.Contains(err.Error(), "not offline") {
		t.Errorf("online: %v", err)
	}
	// Already gone at GitHub: not found, which the console treats as done.
	gone := regByName(t, rs, "crsp-box-old-r1")
	r.gh.runners = nil
	if err := r.svc.RemoveRegistrationByID(ctx, gone.ID, true, "u"); !errors.Is(err, ErrNotFound) {
		t.Errorf("gone: %v", err)
	}
	if err := r.svc.RemoveRegistrationByID(ctx, "nope", true, "u"); !errors.Is(err, ErrNotFound) {
		t.Errorf("unknown id: %v", err)
	}
	if len(r.gh.deleted) != 0 {
		t.Errorf("deleted %v", r.gh.deleted)
	}
}
