package runners

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// CRSP635: names, audit and the plain failure of a pool add.

type scopeAgent struct {
	*fakeAgent
	aside      []backend.SetAside
	folders    []string
	foldersErr error
}

func (a *scopeAgent) AddRunner(ctx context.Context, m string, spec backend.RunnerSpec, cfg backend.StartConfig) (backend.Handle, error) {
	h, err := a.fakeAgent.AddRunner(ctx, m, spec, cfg)
	h.SetAside = a.aside
	return h, err
}

func (a *scopeAgent) PersistentFolders(context.Context, string) ([]string, error) {
	return a.folders, a.foldersErr
}

func nameBase(t *testing.T, r *rig) string {
	t.Helper()
	m, _ := r.svc.Machines.GetMachine(context.Background(), "m1")
	n, err := r.svc.freeName(context.Background(), m, map[string]bool{}, "-pool")
	if err != nil {
		t.Fatal(err)
	}
	return strings.TrimSuffix(n, "-pool-1")
}

// A new pool runner never takes a number whose state may still be on the machine.
func TestFreeNameSkipsNumbersWithFoldersOnTheMachine(t *testing.T) {
	ctx := context.Background()
	r := newRig(machine("linux", "x64", true))
	base := nameBase(t, r)
	if err := r.store.InsertRunner(ctx, Record{ID: "r_4", Name: base + "-pool-4", MachineID: "m1", Scope: Scope{Kind: ScopePool}}); err != nil {
		t.Fatal(err)
	}
	r.svc.Agent = &scopeAgent{fakeAgent: r.ag, folders: []string{base + "-pool-3-r9", base + "-pool-6-g-acme"}}
	m, _ := r.svc.Machines.GetMachine(ctx, "m1")
	got, err := r.svc.freeName(ctx, m, map[string]bool{}, "-pool")
	if err != nil || got != base+"-pool-1" {
		// pool-1 and pool-2 have no folder and no record: the first gap is still free
		t.Fatalf("with a lister: %q %v", got, err)
	}
	taken := map[string]bool{base + "-pool-1": true, base + "-pool-2": true}
	if got, _ := r.svc.freeName(ctx, m, taken, "-pool"); got != base+"-pool-5" {
		t.Fatalf("pool-3 has a folder, pool-4 a record: next is %q, want pool-5", got)
	}
}

// The machine cannot say what it holds: the next number is above the highest one.
func TestFreeNameWithoutAFolderListIsAboveTheHighestNumber(t *testing.T) {
	ctx := context.Background()
	for _, down := range []bool{false, true} {
		r := newRig(machine("linux", "x64", true))
		base := nameBase(t, r)
		if err := r.store.InsertRunner(ctx, Record{ID: "r_4", Name: base + "-pool-4", MachineID: "m1", Scope: Scope{Kind: ScopePool}}); err != nil {
			t.Fatal(err)
		}
		if down { // a lister that fails
			r.svc.Agent = &scopeAgent{fakeAgent: r.ag, foldersErr: errors.New("the machine is not reachable")}
		}
		m, _ := r.svc.Machines.GetMachine(ctx, "m1")
		if got, err := r.svc.freeName(ctx, m, map[string]bool{}, "-pool"); err != nil || got != base+"-pool-5" {
			t.Fatalf("down=%v: %q %v", down, got, err)
		}
	}
}

// Damaged state an add set aside is written to the audit log, one row each.
func TestAddWritesAnAuditRowForSetAsideState(t *testing.T) {
	repos := []PoolRepo{repo(1, "a")}
	r := newRig(machine("linux", "x64", true))
	r.svc.Background = func(f func()) { f() }
	r.svc.PoolRepos = func(context.Context) ([]PoolRepo, error) { return repos, nil }
	r.svc.Agent = &scopeAgent{fakeAgent: r.ag, aside: []backend.SetAside{{Name: "box-pool-4-r1", Reason: "its files were damaged and were set aside", Path: "/state/.damaged/box-pool-4-r1.20261205T100000Z"}}}
	ctx := context.Background()
	p, err := r.svc.PlanAdd(ctx, AddRequest{OS: "linux", Kind: "persistent", MachineID: "m1", Count: 1, Scope: Scope{Kind: ScopePool}}, "luis-mc")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := r.svc.Apply(ctx, p.ID, nil, "luis-mc"); err != nil {
		t.Fatal(err)
	}
	var rows []string
	for _, e := range r.au.entries {
		if strings.Contains(e, "|runner.state_set_aside|") {
			rows = append(rows, e)
		}
	}
	for _, st := range func() []Step { pl, _ := r.store.GetPlan(ctx, p.ID); return pl.Steps }() {
		if st.State == "done" && !strings.Contains(st.Error, "Some files of runner box-pool-4-r1 were damaged. crsp set them aside and started it clean.") {
			t.Errorf("the done step carries no plain note: %q", st.Error)
		}
	}
	if len(rows) != 1 || !strings.Contains(rows[0], "|m1|") || !strings.Contains(rows[0], "box-pool-4-r1") || !strings.Contains(rows[0], "/state/.damaged/") {
		t.Fatalf("audit rows: %v", rows)
	}
}

// The failure of the pool volumes step reads as one plain sentence, with no raw
// engine text and no "remove it" advice.
func TestPoolAddFailureIsPlain(t *testing.T) {
	repos := []PoolRepo{repo(1, "a")}
	r := newRig(machine("linux", "x64", true))
	r.svc.Background = func(f func()) { f() }
	r.svc.PoolRepos = func(context.Context) ([]PoolRepo, error) { return repos, nil }
	r.ag.addErr = errors.New("pool volumes failed (exit 1): chown: cannot read directory '/state/x': Bad message")
	ctx := context.Background()
	p, err := r.svc.PlanAdd(ctx, AddRequest{OS: "linux", Kind: "persistent", MachineID: "m1", Count: 1, Scope: Scope{Kind: ScopePool}}, "luis-mc")
	if err != nil {
		t.Fatal(err)
	}
	done, _ := r.svc.Apply(ctx, p.ID, nil, "luis-mc")
	got := ""
	for _, st := range done.Steps {
		if st.State == "failed" {
			got = st.Error
		}
	}
	if got == "" {
		t.Fatalf("the add must fail: %+v", done.Steps)
	}
	for _, bad := range []string{"Bad message", "chown", "remove it", "fix the cause"} {
		if strings.Contains(got, bad) {
			t.Errorf("%q in %q", bad, got)
		}
	}
	if !strings.Contains(got, "crsp could not prepare its storage for Linux runners on") {
		t.Errorf("no plain sentence: %q", got)
	}
}
