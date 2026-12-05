package repos

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
)

// scopedPool counts a runner for a repository the way the wiring does:
// a pool-scope runner serves a repository whose pool is on, a repository-scope
// runner serves its own repository only.
type scopedPool struct {
	machines []needs.Machine
	runners  []scopedRunner
}

type scopedRunner struct {
	needs.Runner
	scope  string // "pool" or "repository"
	repoID int64
}

func (p scopedPool) NeedsPool(_ context.Context, r Repository) (needs.Pool, error) {
	out := needs.Pool{Machines: p.machines}
	for _, sr := range p.runners {
		ru := sr.Runner
		switch sr.scope {
		case "pool":
			ru.ForRepo = r.PoolOn
		case "repository":
			ru.ForRepo = sr.repoID == r.ID
		}
		out.Runners = append(out.Runners, ru)
	}
	return out, nil
}

func linuxPoolRunner(name string) scopedRunner {
	return scopedRunner{scope: "pool", Runner: needs.Runner{Name: name, OS: "linux", Arch: "x64", Kind: "persistent", State: "idle"}}
}

const asOnWF = `jobs:
  build:
    runs-on: [self-hosted, linux, x64]
    steps: [{run: make}]
  main:
    runs-on: [self-hosted, pool-main]
    steps: [{run: make}]
  win:
    runs-on: [self-hosted, windows, x64]
    steps: [{run: make}]
  lint:
    runs-on: ubuntu-latest
    steps: [{run: make lint}]
`

func asOnEnv(t *testing.T, p scopedPool) *env {
	t.Helper()
	e := newEnv(t)
	e.world()
	e.svc.SetNeedsPool(p)
	e.fake.SetWorkflow("alice/secret", ".github/workflows/ci.yml", asOnWF)
	if err := e.svc.ScanNeeds(context.Background(), 101); err != nil { // the pool of 101 stays off
		t.Fatal(err)
	}
	return e
}

// CRSP630: a repository being turned on is judged as if its pool were on, so
// the pool's runners count; the live page of a repository that is really off
// keeps the truth but says to turn the pool on.
func TestNeedsAsOnCountsPoolRunners(t *testing.T) {
	linux := needs.Machine{ID: "m1", Name: "GameRoomPC", OS: "linux", Arch: "x64", Online: true, FreeSlots: 2}
	e := asOnEnv(t, scopedPool{machines: []needs.Machine{linux},
		runners: []scopedRunner{linuxPoolRunner("gameroompc-pool-1"), linuxPoolRunner("gameroompc-pool-2"),
			// another repository's own runner is never counted
			{scope: "repository", repoID: 999, Runner: needs.Runner{Name: "theirs", OS: "windows", Arch: "x64", Kind: "persistent", State: "idle"}}}})
	ctx := context.Background()

	pv, err := e.svc.NeedsAsOn(ctx, 101, true)
	if err != nil {
		t.Fatal(err)
	}
	got := byStatus(pv)
	if b := got["build"]; b.Status != needs.Ready || strings.Join(b.ServedBy, ",") != "gameroompc-pool-1,gameroompc-pool-2" {
		t.Errorf("preview build = %+v", b)
	}
	// A literal label no runner carries (CRSP638): the Switch pull request cannot
	// change a literal line, so the fix is a runner that carries the label.
	if m := got["main"]; m.Status != needs.NeedsRunner || m.Action != needs.ActAddRunner || m.AddRunner == nil ||
		strings.Join(m.AddRunner.Labels, ",") != "pool-main" || !strings.Contains(m.Problem, "none carries pool-main") {
		t.Errorf("preview main = %+v", m)
	}
	// A Windows need with no Windows runner of the repository stays missing.
	if w := got["win"]; w.Status != needs.NeedsRunner || w.Action != needs.ActAddMachine {
		t.Errorf("preview win = %+v", w)
	}

	live, err := e.svc.NeedsAsOn(ctx, 101, false)
	if err != nil {
		t.Fatal(err)
	}
	b := byStatus(live)["build"]
	if b.Status != needs.NeedsRunner || b.Action != needs.ActNone || b.AddRunner != nil ||
		b.Problem != "Turn the pool on for this repository; then gameroompc-pool-1, gameroompc-pool-2 take these jobs." {
		t.Errorf("live build = %+v", b)
	}
	if strings.Contains(b.Problem, "Missing a runner") || strings.Contains(b.Problem, "Add one") {
		t.Errorf("live build still asks for a runner: %q", b.Problem)
	}
	if w := byStatus(live)["win"]; w.Status != needs.NeedsRunner || w.Action != needs.ActAddMachine {
		t.Errorf("live win = %+v", w)
	}
	// Needs is the live answer.
	if rep, _ := e.svc.Needs(ctx, 101); byStatus(rep)["build"].Problem != b.Problem {
		t.Errorf("Needs differs from the live answer")
	}
}

// A repository-scope runner of another repository does not make a need ready,
// and no pool runner means the preview still asks for one.
func TestNeedsAsOnIgnoresOtherRepositoryRunners(t *testing.T) {
	linux := needs.Machine{ID: "m1", Name: "box", OS: "linux", Arch: "x64", Online: true, FreeSlots: 1}
	other := scopedRunner{scope: "repository", repoID: 999, Runner: needs.Runner{Name: "theirs", OS: "linux", Arch: "x64", Kind: "persistent", State: "idle"}}
	e := asOnEnv(t, scopedPool{machines: []needs.Machine{linux}, runners: []scopedRunner{other}})
	pv, err := e.svc.NeedsAsOn(context.Background(), 101, true)
	if err != nil {
		t.Fatal(err)
	}
	if b := byStatus(pv)["build"]; b.Status != needs.NeedsRunner || b.Action != needs.ActAddRunner {
		t.Errorf("build = %+v", b)
	}
}

// The jobs that name GitHub's own runners say they still run on GitHub, point
// at the switch step, and never say the repository cannot use crsp.
func TestNeedsHostedWords(t *testing.T) {
	e := asOnEnv(t, scopedPool{})
	for _, asOn := range []bool{true, false} {
		rep, err := e.svc.NeedsAsOn(context.Background(), 101, asOn)
		if err != nil {
			t.Fatal(err)
		}
		l := byStatus(rep)["lint"]
		if l.Status != needs.NotServed || l.Action != needs.ActChangeWorkflow ||
			!strings.Contains(l.Problem, "name GitHub's own runners (ubuntu-latest), so they still run on GitHub.") ||
			!strings.Contains(l.Problem, "switch them to crsp runners: crsp opens one pull request that changes these runs-on lines.") {
			t.Errorf("asOn=%v lint = %+v", asOn, l)
		}
		if strings.Contains(strings.ToLower(l.Problem), "cannot use") {
			t.Errorf("claims the repository cannot use crsp: %q", l.Problem)
		}
	}
}
