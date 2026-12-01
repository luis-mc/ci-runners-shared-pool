package repos

import (
	"context"
	"errors"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github/fake"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
)

const staleWF = `jobs:
  build:
    runs-on: ${{ fromJSON(vars.CI_RUNS_ON) }}
    steps: [{run: make}]
`

const staleValue = `["self-hosted","linux","pool-main"]`

// homePool has one healthy Linux runner carrying crsp-home.
func homePool() needs.Pool {
	p := linuxOnly()
	p.Runners = []needs.Runner{{Name: "home-1", MachineID: "m1", OS: "linux", Arch: "x64", Kind: "persistent",
		State: "idle", Labels: []string{"crsp-home"}, ForRepo: true, Container: true}}
	return p
}

// staleEnv: repository 101 is on, its jobs read CI_RUNS_ON, which names the
// old pool's label, and run 7 waits with that label.
func staleEnv(t *testing.T) (*env, string) {
	t.Helper()
	e := newEnv(t)
	e.world()
	e.svc.SetNeedsPool(fixedPool{p: homePool()})
	e.fake.SetWorkflow("alice/secret", ".github/workflows/ci.yml", staleWF)
	e.fake.SetVariable("alice/secret", "CI_RUNS_ON", staleValue)
	e.fake.AddJob(fake.Job{ID: 70, RunID: 7, Repo: "alice/secret", Name: "build", Status: "queued",
		Labels: []string{"self-hosted", "linux", "pool-main"}})
	e.turnOn(101)
	rep, err := e.svc.Needs(context.Background(), 101)
	if err != nil {
		t.Fatal(err)
	}
	b := byStatus(rep)["build"]
	if b.Action != needs.ActSetVariable || b.Fix == nil {
		t.Fatalf("build = %+v, want set_variable", b)
	}
	return e, needs.ID(b.Key)
}

// CRSP505: Fix sets the variable to the pool's labels, restarts the waiting
// run, scans again, and the need is ready.
func TestFixNeedSetsVariableAndRestartsRuns(t *testing.T) {
	e, id := staleEnv(t)
	out, err := e.svc.FixNeed(context.Background(), adminP, 101, id)
	if err != nil {
		t.Fatal(err)
	}
	want := `["self-hosted","linux","crsp-home"]`
	if out.Outcome != FixDone || out.Variable != "CI_RUNS_ON" || out.Value != want || out.Permission != "" {
		t.Errorf("outcome = %+v", out)
	}
	if v, _ := e.fake.Variable("alice/secret", "CI_RUNS_ON"); v != want {
		t.Errorf("variable on GitHub = %s, want %s", v, want)
	}
	var cancelled, reran []int64
	e.fake.Lock(func() { cancelled, reran = append(cancelled, e.fake.Cancelled...), append(reran, e.fake.Reran...) })
	if len(cancelled) != 1 || cancelled[0] != 7 || len(reran) != 1 || reran[0] != 7 {
		t.Errorf("cancelled %v, reran %v; want run 7 both", cancelled, reran)
	}
	if out.Restarted != 1 || out.Left != 0 {
		t.Errorf("restarted %d, left %d", out.Restarted, out.Left)
	}
	if out.Report.Status != needs.Ready {
		t.Errorf("after the fix: %s %+v", out.Report.Status, out.Report.Results)
	}
	if !e.audit.has("repository.variable_fixed") {
		t.Error("the fix is not in the audit log")
	}
}

// Without the Variables permission nothing changes and the answer names what to grant.
func TestFixNeedWithoutVariablesPermission(t *testing.T) {
	e, id := staleEnv(t)
	e.fake.FailMatching("actions/variables/CI_RUNS_ON", 403, 1)
	out, err := e.svc.FixNeed(context.Background(), adminP, 101, id)
	if err != nil {
		t.Fatal(err)
	}
	if out.Outcome != FixNeedsPermission || out.Permission != PermVariables {
		t.Errorf("outcome = %+v", out)
	}
	if v, _ := e.fake.Variable("alice/secret", "CI_RUNS_ON"); v != staleValue {
		t.Errorf("variable changed to %s", v)
	}
	if n := e.fake.Count("POST", "/repos/alice/secret/actions/runs/7"); n != 0 {
		t.Errorf("%d run calls; want none", n)
	}
}

// Without the Actions permission the variable is set and the runs are left, named.
func TestFixNeedWithoutActionsPermission(t *testing.T) {
	e, id := staleEnv(t)
	e.fake.FailMatching("/actions/runs/7/cancel", 403, 1)
	out, err := e.svc.FixNeed(context.Background(), adminP, 101, id)
	if err != nil {
		t.Fatal(err)
	}
	if out.Outcome != FixDone || out.Permission != PermActions || out.Restarted != 0 || out.Left != 1 {
		t.Errorf("outcome = %+v", out)
	}
}

func TestFixNeedRefusals(t *testing.T) {
	e, id := staleEnv(t)
	if _, err := e.svc.FixNeed(context.Background(), viewerP, 101, id); !errors.Is(err, auth.ErrForbidden) {
		t.Errorf("viewer: %v, want forbidden", err)
	}
	if _, err := e.svc.FixNeed(context.Background(), adminP, 101, "000000000000"); !errors.Is(err, ErrNotFixable) {
		t.Errorf("unknown need: %v, want not fixable", err)
	}
}
