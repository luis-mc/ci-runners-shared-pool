package needs

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func fixtures(t *testing.T) map[string][]byte {
	t.Helper()
	out := map[string][]byte{}
	for _, n := range []string{"ci.yml", "release.yaml", "broken.yml"} {
		b, err := os.ReadFile(filepath.Join("testdata", n))
		if err != nil {
			t.Fatal(err)
		}
		out[".github/workflows/"+n] = b
	}
	return out
}

func find(t *testing.T, rec Record, job string) []Need {
	t.Helper()
	var out []Need
	for _, n := range rec.Needs {
		for _, j := range n.Jobs {
			if j.Job == job {
				out = append(out, n)
			}
		}
	}
	if len(out) == 0 {
		t.Fatalf("no need for job %s in %+v", job, rec.Needs)
	}
	return out
}

func TestScanFixtures(t *testing.T) {
	vars := map[string]string{"CRSP_RUNS_ON_LINUX": `["self-hosted","linux","crsp"]`, "DEPLOY_RUNNER": "deployer"}
	rec := Scan(fixtures(t), vars)

	if len(rec.BadFiles) != 1 || rec.BadFiles[0] != ".github/workflows/broken.yml" {
		t.Errorf("bad files = %v", rec.BadFiles)
	}
	lint := find(t, rec, "lint")[0]
	if !lint.Hosted || lint.OS != "linux" || lint.Container {
		t.Errorf("lint = %+v, want hosted linux", lint)
	}
	test := find(t, rec, "test")[0]
	if test.Hosted || test.Variable != "CRSP_RUNS_ON_LINUX" || !test.VariableSet || !test.Container || test.OS != "linux" {
		t.Errorf("test = %+v, want the variable's labels, services as container", test)
	}
	if strings.Join(test.Labels, ",") != "self-hosted,linux,crsp" {
		t.Errorf("test labels = %v", test.Labels)
	}
	build := find(t, rec, "build")
	if len(build) != 3 {
		t.Fatalf("build matrix gave %d needs, want 3: %+v", len(build), build)
	}
	oses := map[string]bool{}
	for _, b := range build {
		oses[b.OS] = true
	}
	if !oses["linux"] || !oses["windows"] || !oses["macos"] {
		t.Errorf("build OSes = %v", oses)
	}
	for _, b := range build {
		if b.OS == "macos" && (b.Hosted || b.Arch != "arm64") {
			t.Errorf("macOS include = %+v, want self-hosted arm64", b)
		}
	}
	e2e := find(t, rec, "e2e")[0]
	if e2e.Variable != "CRSP_RUNS_ON_LINUX" || e2e.Size != "" || !e2e.Container {
		// the LARGE variable is not set, so the chain falls to CRSP_RUNS_ON_LINUX
		t.Errorf("e2e = %+v", e2e)
	}
	pkg := find(t, rec, "package")[0]
	if pkg.OS != "windows" || pkg.Arch != "x64" || pkg.Hosted {
		t.Errorf("package = %+v", pkg)
	}
	deploy := find(t, rec, "deploy")[0]
	if strings.Join(deploy.Labels, ",") != "deployer" || !deploy.Container || deploy.Variable != "DEPLOY_RUNNER" {
		t.Errorf("deploy = %+v", deploy)
	}
	sign := find(t, rec, "sign")[0]
	if sign.OS != "linux" || sign.Arch != "x64" {
		t.Errorf("sign = %+v", sign)
	}
	dyn := find(t, rec, "dyn")[0]
	if dyn.Unresolved == "" || len(dyn.Labels) != 0 {
		t.Errorf("dyn = %+v, want unresolved", dyn)
	}
	for _, n := range rec.Needs {
		for _, j := range n.Jobs {
			if j.Job == "call" {
				t.Errorf("a reusable workflow call has no runner: %+v", n)
			}
			if j.Line <= 0 {
				t.Errorf("job %s has no line", j.Job)
			}
		}
	}
}

func TestScanSizeVariableAndMissing(t *testing.T) {
	files := map[string][]byte{".github/workflows/a.yml": []byte(`jobs:
  big:
    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX_LARGE || vars.CRSP_RUNS_ON_LINUX || '"ubuntu-latest"') }}
    steps: [{run: make}]
  win:
    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_WINDOWS) }}
    steps: [{run: make}]
`)}
	rec := Scan(files, map[string]string{"CRSP_RUNS_ON_LINUX_LARGE": `["self-hosted","linux","crsp","large"]`})
	big := find(t, rec, "big")[0]
	if big.Size != "large" || big.OS != "linux" || big.Variable != "CRSP_RUNS_ON_LINUX_LARGE" {
		t.Errorf("big = %+v", big)
	}
	win := find(t, rec, "win")[0]
	if win.OS != "windows" || win.VariableSet || win.Unresolved == "" {
		t.Errorf("win = %+v, want an unset Windows variable", win)
	}
}

func TestScanSameNeedMerges(t *testing.T) {
	files := map[string][]byte{".github/workflows/a.yml": []byte("jobs:\n  a:\n    runs-on: [self-hosted, linux]\n  b:\n    runs-on: [Linux, self-hosted]\n")}
	rec := Scan(files, nil)
	if len(rec.Needs) != 1 || len(rec.Needs[0].Jobs) != 2 {
		t.Fatalf("needs = %+v, want one need with two jobs", rec.Needs)
	}
}

func linuxPool() Pool {
	return Pool{
		Machines: []Machine{{ID: "m1", Name: "box", OS: "linux", Arch: "x64", ContainerOS: "linux", Ephemeral: true, Online: true, FreeSlots: 2}},
		Runners:  []Runner{{Name: "box-1", MachineID: "m1", OS: "linux", Arch: "x64", Kind: "persistent", State: "idle", Labels: []string{"crsp"}, ForRepo: true, Container: true}},
	}
}

func one(t *testing.T, files string, vars map[string]string, pool Pool, repo Repo) Result {
	t.Helper()
	rec := Scan(map[string][]byte{".github/workflows/w.yml": []byte(files)}, vars)
	rs := Match(rec, pool, repo)
	if len(rs) != 1 {
		t.Fatalf("results = %+v, want one", rs)
	}
	return rs[0]
}

func TestMatchReady(t *testing.T) {
	r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, linux, crsp]\n    container: node:24\n", nil, linuxPool(), Repo{PoolOn: true})
	if r.Status != Ready || strings.Join(r.ServedBy, ",") != "box-1" || r.Action != ActNone {
		t.Errorf("got %+v, want ready by box-1", r)
	}
	if Status(true, []Result{r}) != Ready {
		t.Error("repository status should be ready")
	}
}

func TestMatchNeedsRunnerWindowsOnLinuxPool(t *testing.T) {
	r := one(t, "jobs:\n  w:\n    runs-on: [self-hosted, windows, x64]\n", nil, linuxPool(), Repo{PoolOn: true})
	if r.Status != NeedsRunner || r.Action != ActAddMachine || !strings.Contains(r.Problem, "No machine in the pool runs Windows") {
		t.Errorf("got %+v, want needs_runner with add_machine", r)
	}
	if r.AddRunner == nil || r.AddRunner.OS != "windows" || r.AddRunner.MachineID != "" {
		t.Errorf("add runner = %+v", r.AddRunner)
	}
	if Status(true, []Result{r, {Status: Ready}}) != NeedsRunner {
		t.Error("one needs_runner makes the repository needs_runner")
	}
}

func TestMatchNeedsRunnerFitsMachine(t *testing.T) {
	p := linuxPool()
	p.Runners = nil
	r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, linux, gpu]\n", nil, p, Repo{PoolOn: true})
	if r.Status != NeedsRunner || r.Action != ActAddRunner || r.AddRunner.MachineID != "m1" || strings.Join(r.AddRunner.Labels, ",") != "gpu" || r.AddRunner.Count != 1 {
		t.Errorf("got %+v / %+v", r, r.AddRunner)
	}
}

func TestMatchNeedsFix(t *testing.T) {
	t.Run("variable missing", func(t *testing.T) {
		r := one(t, "jobs:\n  t:\n    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX || '\"ubuntu-latest\"') }}\n", nil, linuxPool(),
			Repo{PoolOn: true, Expected: map[string]string{"CRSP_RUNS_ON_LINUX": `["self-hosted","linux","crsp"]`}})
		if r.Status != NeedsFix || r.Action != ActFixVariables || !strings.Contains(r.Problem, "not set") {
			t.Errorf("got %+v", r)
		}
	})
	t.Run("variable stale", func(t *testing.T) {
		vars := map[string]string{"CRSP_RUNS_ON_LINUX": `["self-hosted","linux","old"]`}
		r := one(t, "jobs:\n  t:\n    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}\n", vars, linuxPool(),
			Repo{PoolOn: true, Vars: vars, Expected: map[string]string{"CRSP_RUNS_ON_LINUX": `["self-hosted","linux","crsp"]`}})
		if r.Status != NeedsFix || r.Action != ActFixVariables || !strings.Contains(r.Problem, "expects") {
			t.Errorf("got %+v", r)
		}
	})
	t.Run("runner offline", func(t *testing.T) {
		p := linuxPool()
		p.Runners[0].State = "offline"
		r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, linux, crsp]\n", nil, p, Repo{PoolOn: true})
		if r.Status != NeedsFix || r.Action != ActFixRunner || !strings.Contains(r.Problem, "box-1 is offline") {
			t.Errorf("got %+v", r)
		}
	})
	t.Run("runner not clean", func(t *testing.T) {
		p := linuxPool()
		p.Runners[0].Unclean = true
		r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, linux]\n", nil, p, Repo{PoolOn: true})
		if r.Status != NeedsFix || !strings.Contains(r.Problem, "not clean") {
			t.Errorf("got %+v", r)
		}
	})
	t.Run("ephemeral only", func(t *testing.T) {
		r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, linux]\n", nil, linuxPool(), Repo{PoolOn: true, EphemeralOnly: true})
		if r.Status != NeedsFix || r.Action != ActFixRunner || !strings.Contains(r.Problem, "fresh runners only") {
			t.Errorf("got %+v", r)
		}
	})
	t.Run("label crsp does not serve", func(t *testing.T) {
		r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, linux, gpu]\n", nil, linuxPool(), Repo{PoolOn: true})
		// CRSP638: a literal capability label is no line the switch changes;
		// the fix is a runner that carries it.
		if r.Status != NeedsRunner || r.Action != ActAddRunner || !strings.Contains(r.Problem, "gpu") ||
			r.AddRunner == nil || strings.Join(r.AddRunner.Labels, ",") != "gpu" {
			t.Errorf("got %+v", r)
		}
	})
	t.Run("no container backend", func(t *testing.T) {
		p := linuxPool()
		p.Runners[0].Container = false
		r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, linux]\n    container: alpine\n", nil, p, Repo{PoolOn: true})
		if r.Status != NeedsFix || !strings.Contains(r.Problem, "cannot start containers") {
			t.Errorf("got %+v", r)
		}
	})
	t.Run("unresolved", func(t *testing.T) {
		r := one(t, "jobs:\n  t:\n    runs-on: ${{ needs.a.outputs.runner }}\n", nil, linuxPool(), Repo{PoolOn: true})
		if r.Status != NeedsFix || r.Action != ActChangeWorkflow || !strings.Contains(r.Problem, "could not tell") {
			t.Errorf("got %+v", r)
		}
	})
}

func TestMatchNotServed(t *testing.T) {
	r := one(t, "jobs:\n  t:\n    runs-on: macos-14\n", nil, linuxPool(), Repo{PoolOn: true})
	if r.Status != NotServed || r.Action != ActChangeWorkflow || !strings.Contains(r.Problem, "macos-14") {
		t.Errorf("got %+v", r)
	}
	if Status(true, []Result{r}) != NotServed {
		t.Error("only hosted jobs: not_served")
	}
	if Status(false, nil) != NotScanned {
		t.Error("never scanned: not_scanned")
	}
}

func TestHosted(t *testing.T) {
	for l, want := range map[string]bool{"ubuntu-latest": true, "ubuntu-24.04-arm": true, "windows-2025": true, "macos-15-xlarge": true,
		"self-hosted": false, "crsp": false, "linux": false} {
		if Hosted([]string{l}) != want {
			t.Errorf("Hosted(%s) = %v", l, !want)
		}
	}
}

// CRSP505: a variable from an old pool names a label no runner has, while a
// healthy runner of the system exists: one press sets it to the pool's labels.
func TestMatchStaleVariableIsFixable(t *testing.T) {
	vars := map[string]string{"CI_RUNS_ON": `["self-hosted","linux","pool-main"]`}
	p := linuxPool()
	p.Runners[0].Labels = []string{"crsp-home"}
	p.Runners = append(p.Runners, Runner{Name: "box-2", MachineID: "m1", OS: "linux", Arch: "x64", Kind: "persistent",
		State: "busy", Labels: []string{"crsp-home"}, ForRepo: true, Container: true})
	r := one(t, "jobs:\n  t:\n    runs-on: ${{ fromJSON(vars.CI_RUNS_ON) }}\n", vars, p, Repo{PoolOn: true})
	if r.Status != NeedsFix || r.Action != ActSetVariable || r.Fix == nil {
		t.Fatalf("got %+v, want needs_fix with set_variable", r)
	}
	if r.Fix.Variable != "CI_RUNS_ON" || r.Fix.Value != `["self-hosted","linux","crsp-home"]` || strings.Join(r.Fix.Runners, ",") != "box-1,box-2" {
		t.Errorf("fix = %+v", r.Fix)
	}
	if !strings.Contains(r.Problem, "pool-main") || !strings.Contains(r.Problem, "crsp-home") {
		t.Errorf("problem = %q", r.Problem)
	}
	t.Run("no healthy runner is not fixable", func(t *testing.T) {
		p := linuxPool()
		p.Runners[0].State = "offline"
		r := one(t, "jobs:\n  t:\n    runs-on: ${{ fromJSON(vars.CI_RUNS_ON) }}\n", vars, p, Repo{PoolOn: true})
		if r.Action == ActSetVariable || r.Fix != nil {
			t.Errorf("got %+v, want no set_variable", r)
		}
	})
	t.Run("no runner of the system prefills no stale label", func(t *testing.T) {
		p := linuxPool()
		p.Runners = nil
		r := one(t, "jobs:\n  t:\n    runs-on: ${{ fromJSON(vars.CI_RUNS_ON) }}\n", vars, p, Repo{PoolOn: true})
		if r.Status != NeedsRunner || r.AddRunner == nil || len(r.AddRunner.Labels) != 0 {
			t.Errorf("got %+v / %+v, want needs_runner with no prefilled labels", r, r.AddRunner)
		}
	})
}

// CRSP638: literal capability label gets Add runner with the label; the words
// name the systems that exist.
func TestLiteralKvmOffersAddRunnerWithLabel(t *testing.T) {
	p := linuxPool()
	p.Machines[0].Caps = []string{"kvm"} // the machine has /dev/kvm
	r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, kvm]\n", nil, p, Repo{PoolOn: true})
	if r.Status != NeedsRunner || r.Action != ActAddRunner || r.AddRunner == nil ||
		strings.Join(r.AddRunner.Labels, ",") != "kvm" || r.AddRunner.OS != "linux" || r.AddRunner.MachineID == "" {
		t.Fatalf("got %+v / %+v", r, r.AddRunner)
	}
	if !strings.Contains(r.Problem, "Linux runners exist, but none carries kvm") {
		t.Errorf("problem = %q", r.Problem)
	}
}

func TestNoOSWordsNameTheSystems(t *testing.T) {
	p := linuxPool()
	p.Runners = append(p.Runners, Runner{Name: "win-1", MachineID: "m2", OS: "windows", Arch: "x64", Kind: "persistent",
		State: "idle", Labels: []string{"crsp-home"}, ForRepo: true})
	p.Machines = nil // no machine to add on: the words stay a fix
	r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, kvm]\n", nil, p, Repo{PoolOn: true})
	if !strings.Contains(r.Problem, "Linux and Windows runners exist, but none carries kvm") || strings.Contains(r.Problem, "this system") {
		t.Errorf("problem = %q", r.Problem)
	}
}

// CRSP638: an old pool's label from CI_RUNS_ON, no healthy runner to adopt it:
// the answer is the switch, not an "Add this runner" that still lacks the label.
func TestOldPoolLabelFromVariableOffersSwitch(t *testing.T) {
	vars := map[string]string{"CI_RUNS_ON": `["self-hosted","linux","pool-main"]`}
	p := linuxPool()
	p.Runners[0].State = "offline"
	r := one(t, "jobs:\n  t:\n    runs-on: ${{ fromJSON(vars.CI_RUNS_ON) }}\n", vars, p, Repo{PoolOn: true})
	if r.Status != NeedsFix || r.Action != ActChangeWorkflow || !strings.Contains(r.Problem, "CI_RUNS_ON asks for pool-main, a label no crsp runner has. Switch to crsp runners.") {
		t.Errorf("got %+v", r)
	}
}

// CRSP638: `cond && 'a' || 'b'` with literal leaves gives one need for each.
func TestScanAndOrLiteralsGivesOneNeedEach(t *testing.T) {
	wf := "jobs:\n  t:\n    runs-on: ${{ inputs.os == 'windows' && 'windows-latest' || 'ubuntu-latest' }}\n"
	rec := Scan(map[string][]byte{".github/workflows/w.yml": []byte(wf)}, nil)
	if len(rec.Needs) != 2 {
		t.Fatalf("needs = %+v", rec.Needs)
	}
	for _, n := range rec.Needs {
		if !n.Hosted || n.Unresolved != "" {
			t.Errorf("need = %+v", n)
		}
	}
	for _, r := range Match(rec, linuxPool(), Repo{PoolOn: true}) {
		if r.Status != NotServed || r.Action != ActChangeWorkflow {
			t.Errorf("result = %+v", r)
		}
	}
}

// CRSP831: the Add runner words name the machine that can take the jobs, never
// a machine that cannot.
func TestAddRunnerNamesTheMachineOfTheSystem(t *testing.T) {
	p := Pool{Machines: []Machine{
		{ID: "w", Name: "GameRoomPC", OS: "windows", Arch: "x64", ContainerOS: "linux", Online: true, FreeSlots: 4},
		{ID: "l", Name: "crsp-nuc8-linux", OS: "linux", Arch: "x64", ContainerOS: "linux", Online: true, FreeSlots: 1},
	}}
	r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, linux]\n", nil, p, Repo{PoolOn: true})
	if r.Status != NeedsRunner || !strings.Contains(r.Problem, "Add one on crsp-nuc8-linux.") {
		t.Errorf("problem = %q, want the Linux machine", r.Problem)
	}
}

func TestKvmWordsNameTheKvmMachine(t *testing.T) {
	p := Pool{
		Machines: []Machine{
			{ID: "a", Name: "aaa-nokvm", OS: "linux", Arch: "x64", ContainerOS: "linux", Online: true, FreeSlots: 9},
			{ID: "w", Name: "GameRoomPC", OS: "windows", Arch: "x64", ContainerOS: "linux", Online: true, FreeSlots: 9},
			{ID: "k", Name: "crsp-nuc8-linux", OS: "linux", Arch: "x64", ContainerOS: "linux", Online: true, FreeSlots: 1, Caps: []string{"kvm"}},
		},
		Runners: []Runner{{Name: "win-1", MachineID: "w", OS: "windows", Arch: "x64", Kind: "persistent", State: "idle", ForRepo: true}},
	}
	r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, kvm]\n", nil, p, Repo{PoolOn: true})
	want := "Windows runners exist, but none carries kvm, which these jobs ask for. crsp-nuc8-linux has kvm: add a runner there."
	if r.Action != ActAddRunner || r.Problem != want || r.AddRunner == nil || r.AddRunner.MachineID != "k" {
		t.Errorf("got %q / %+v", r.Problem, r.AddRunner)
	}
}

func TestKvmNeverSuggestsAnUnableMachine(t *testing.T) {
	p := Pool{Machines: []Machine{
		{ID: "a", Name: "nokvm", OS: "linux", Arch: "x64", ContainerOS: "linux", Online: true, FreeSlots: 9},
		{ID: "w", Name: "GameRoomPC", OS: "windows", Arch: "x64", Online: true, FreeSlots: 9}, // no Linux containers
	}}
	r := one(t, "jobs:\n  t:\n    runs-on: [self-hosted, kvm]\n", nil, p, Repo{PoolOn: true})
	if strings.Contains(r.Problem, "nokvm") || strings.Contains(r.Problem, "GameRoomPC") || r.Action == ActAddRunner {
		t.Errorf("got %q / %v", r.Problem, r.Action)
	}
	// A Windows PC without Linux containers is never named for a Linux job.
	r = one(t, "jobs:\n  t:\n    runs-on: [self-hosted, linux]\n", nil, Pool{Machines: p.Machines[1:]}, Repo{PoolOn: true})
	if strings.Contains(r.Problem, "GameRoomPC") {
		t.Errorf("problem = %q", r.Problem)
	}
}
