package repos

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
)

type fixedPool struct{ p needs.Pool }

func (f fixedPool) NeedsPool(context.Context, Repository) (needs.Pool, error) { return f.p, nil }

const needsWF = `jobs:
  build:
    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX || '"ubuntu-latest"') }}
    steps: [{run: make}]
  win:
    runs-on: [self-hosted, windows, x64]
    steps: [{run: make}]
  lint:
    runs-on: ubuntu-latest
    steps: [{run: make lint}]
`

func linuxOnly() needs.Pool {
	return needs.Pool{Machines: []needs.Machine{{ID: "m1", Name: "box", OS: "linux", Arch: "x64", Online: true, FreeSlots: 2}}}
}

func byStatus(rep NeedsReport) map[string]needs.Result {
	out := map[string]needs.Result{}
	for _, r := range rep.Results {
		out[r.Jobs[0].Job] = r
	}
	return out
}

// R5.118, R5.119: turning the pool on scans the workflows; the needs are
// matched against the pool now; a Windows job with a Linux-only pool needs a
// machine; the repository is not ready.
func TestNeedsScanOnTurnOnAndMatch(t *testing.T) {
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	e.svc.SetNeedsPool(fixedPool{p: linuxOnly()})
	e.fake.SetWorkflow("alice/secret", ".github/workflows/ci.yml", needsWF)

	rep, err := e.svc.Needs(ctx, 101)
	if err != nil || rep.Status != needs.NotScanned || len(rep.Results) != 0 {
		t.Fatalf("before any scan: %+v %v", rep, err)
	}
	if v, _ := e.svc.Get(ctx, adminP, 101); v.NeedsStatus != needs.NotScanned {
		t.Fatalf("list status before scan = %q", v.NeedsStatus)
	}

	e.turnOn(101) // the plan's check step scans
	rep, err = e.svc.Needs(ctx, 101)
	if err != nil {
		t.Fatal(err)
	}
	if rep.ScannedAt.IsZero() || rep.Status != needs.NeedsRunner {
		t.Fatalf("after turn on: %+v", rep)
	}
	got := byStatus(rep)
	if w := got["win"]; w.Status != needs.NeedsRunner || w.Action != needs.ActAddMachine || !strings.Contains(w.Problem, "Windows") {
		t.Errorf("win = %+v", w)
	}
	if l := got["lint"]; l.Status != needs.NotServed {
		t.Errorf("lint = %+v", l)
	}
	// build reads CRSP_RUNS_ON_LINUX, which the plan wrote: the pool has a Linux machine but no runner.
	if b := got["build"]; b.Status != needs.NeedsRunner || b.Action != needs.ActAddRunner || b.AddRunner == nil || b.AddRunner.MachineID != "m1" {
		t.Errorf("build = %+v / %+v", b, b.AddRunner)
	}
	if v, _ := e.svc.Get(ctx, adminP, 101); v.NeedsStatus != needs.NeedsRunner {
		t.Errorf("list status = %q, want needs_runner", v.NeedsStatus)
	}

	// A Linux runner and a Windows runner arrive: ready, and nothing was scanned again.
	before := e.fake.Count("GET", "/repos/alice/secret/contents/.github/workflows/ci.yml")
	p := linuxOnly()
	p.Runners = []needs.Runner{
		{Name: "box-1", OS: "linux", Arch: "x64", Kind: "persistent", State: "idle", ForRepo: true, Labels: []string{"docker", "crsp-home"}},
		{Name: "win-1", OS: "windows", Arch: "x64", Kind: "persistent", State: "busy", ForRepo: true},
	}
	e.svc.SetNeedsPool(fixedPool{p: p})
	rep, _ = e.svc.Needs(ctx, 101)
	if rep.Status != needs.Ready {
		t.Fatalf("with runners: %+v", rep.Results)
	}
	if e.fake.Count("GET", "/repos/alice/secret/contents/.github/workflows/ci.yml") != before {
		t.Error("reading the needs must not call GitHub")
	}
}

// R5.118: Scan again reads the files; an unchanged file costs no download; a
// refused read keeps the last needs and says which permission is missing.
func TestNeedsScanAgainAndPermissionError(t *testing.T) {
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	e.fake.SetWorkflow("alice/web", ".github/workflows/ci.yml", needsWF)
	if err := e.svc.ScanNeeds(ctx, 100); err != nil { // pool off: Scan again still works
		t.Fatal(err)
	}
	rep, _ := e.svc.Needs(ctx, 100)
	if len(rep.Results) != 3 || rep.Error != "" {
		t.Fatalf("scan: %+v", rep)
	}
	if err := e.svc.ScanNeeds(ctx, 100); err != nil {
		t.Fatal(err)
	}
	etag := false
	for _, r := range e.fake.Requests() {
		if r.Path == "/repos/alice/web/contents/.github/workflows/ci.yml" && r.Header.Get("If-None-Match") != "" {
			etag = true
		}
	}
	if !etag {
		t.Error("the second scan sends the ETag")
	}
	e.fake.FailMatching("/contents/.github/workflows", 403, 1)
	if err := e.svc.ScanNeeds(ctx, 100); err == nil {
		t.Fatal("a refused read is an error")
	}
	rep, _ = e.svc.Needs(ctx, 100)
	if !strings.Contains(rep.Error, "Contents") || len(rep.Results) != 3 {
		t.Fatalf("after a refused read: error %q, %d needs", rep.Error, len(rep.Results))
	}
	if err := e.svc.ScanNeeds(ctx, 100); err != nil {
		t.Fatal(err)
	}
	if rep, _ = e.svc.Needs(ctx, 100); rep.Error != "" {
		t.Fatalf("a good scan clears the error: %q", rep.Error)
	}
}

// R5.119: a variable that differs from what the product writes is a fix the
// repair plan makes.
func TestNeedsStaleVariableIsFix(t *testing.T) {
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	e.svc.SetNeedsPool(fixedPool{p: needs.Pool{Runners: []needs.Runner{{Name: "box-1", OS: "linux", State: "idle", ForRepo: true, Labels: []string{"crsp-home"}}}}})
	e.fake.SetWorkflow("alice/secret", ".github/workflows/ci.yml", "jobs:\n  build:\n    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}\n")
	e.turnOn(101)
	e.fake.SetVariable("alice/secret", "CRSP_RUNS_ON_LINUX", `["self-hosted","old"]`)
	if err := e.svc.ScanNeeds(ctx, 101); err != nil {
		t.Fatal(err)
	}
	rep, _ := e.svc.Needs(ctx, 101)
	if len(rep.Results) != 1 || rep.Results[0].Status != needs.NeedsFix || rep.Results[0].Action != needs.ActFixVariables {
		t.Fatalf("got %+v", rep.Results)
	}
}

// R5.118: the needs survive a restart of the controller.
func TestNeedsPersist(t *testing.T) {
	e, p := persistentEnv(t)
	e.world()
	ctx := context.Background()
	e.fake.SetWorkflow("alice/web", ".github/workflows/ci.yml", needsWF)
	if err := e.svc.ScanNeeds(ctx, 100); err != nil {
		t.Fatal(err)
	}
	e.restart(p)
	rep, err := e.svc.Needs(ctx, 100)
	if err != nil || rep.Status == needs.NotScanned || len(rep.Results) != 3 {
		t.Fatalf("after restart: %+v %v", rep, err)
	}
}

// R5.118: the App's repository list changed: a pool repository never scanned
// is scanned by the reconcile.
func TestNeedsScanOnNewRepositories(t *testing.T) {
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	e.fake.AddRepo(103, 10, "alice", "fresh", true, 1) // added to the App after the last read
	e.fake.SetWorkflow("alice/fresh", ".github/workflows/ci.yml", needsWF)
	e.fake.SetVariable("alice/fresh", "CRSP_RUNS_ON_LINUX", `["self-hosted","linux","crsp-home"]`)
	if err := e.svc.ReconcileInstallations(ctx); err != nil { // adopts alice/fresh (its variable shows the pool)
		t.Fatal(err)
	}
	rep, _ := e.svc.Needs(ctx, 103)
	if rep.Status == needs.NotScanned {
		t.Fatalf("a new pool repository is scanned: %+v", rep)
	}
}

// OPS99: a repository that is not ready says why, in the need's own sentence and next step; a runner to add
// comes before a fix; a ready or unscanned repository says nothing.
func TestNeedsWhyNamesTheFirstWaitingNeed(t *testing.T) {
	fix := needs.Result{Status: needs.NeedsFix, Action: needs.ActFixVariables, Problem: "CRSP_RUNS_ON_LINUX is not set, so these jobs do not reach the pool."}
	add := needs.Result{Status: needs.NeedsRunner, Action: needs.ActAddRunner, Problem: "No Linux runner can take these jobs."}
	ok := needs.Result{Status: needs.Ready}
	cases := []struct {
		name string
		rep  NeedsReport
		want *NeedsWhy
	}{
		{"fix", NeedsReport{Status: needs.NeedsFix, Results: []needs.Result{ok, fix}},
			&NeedsWhy{Action: needs.ActFixVariables, Problem: fix.Problem}},
		{"runner first, one more", NeedsReport{Status: needs.NeedsRunner, Results: []needs.Result{fix, add}},
			&NeedsWhy{Action: needs.ActAddRunner, Problem: add.Problem, More: 1}},
		{"ready", NeedsReport{Status: needs.Ready, Results: []needs.Result{ok}}, nil},
		{"not scanned", NeedsReport{Status: needs.NotScanned}, nil},
	}
	for _, c := range cases {
		got := whyOf(c.rep)
		if (got == nil) != (c.want == nil) {
			t.Fatalf("%s: got %+v want %+v", c.name, got, c.want)
		}
		if got != nil && (got.Action != c.want.Action || got.Problem != c.want.Problem || got.More != c.want.More) {
			t.Fatalf("%s: got %+v want %+v", c.name, got, c.want)
		}
	}
}

// OPS99: the repository list carries the reason (the stale-variable need of TestNeedsStaleVariableIsFix).
func TestNeedsSummaryCarriesWhy(t *testing.T) {
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	e.svc.SetNeedsPool(fixedPool{p: needs.Pool{Runners: []needs.Runner{{Name: "box-1", OS: "linux", State: "idle", ForRepo: true, Labels: []string{"crsp-home"}}}}})
	e.fake.SetWorkflow("alice/secret", ".github/workflows/ci.yml", "jobs:\n  build:\n    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}\n")
	e.turnOn(101)
	e.fake.SetVariable("alice/secret", "CRSP_RUNS_ON_LINUX", `["self-hosted","old"]`)
	if err := e.svc.ScanNeeds(ctx, 101); err != nil {
		t.Fatal(err)
	}
	r, err := e.svc.cfg.Store.GetRepository(ctx, 101)
	if err != nil {
		t.Fatal(err)
	}
	st, why := e.svc.NeedsSummary(ctx, r)
	if st != needs.NeedsFix || why == nil || why.Action != needs.ActFixVariables || why.Problem == "" || why.NeedID == "" {
		t.Fatalf("got %s %+v", st, why)
	}
}
