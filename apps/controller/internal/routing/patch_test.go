package routing_test

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/routing"
)

const ciYML = `name: ci
on: push
jobs:
  unit:
    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}
    steps:
      - run: go test ./...
  e2e:
    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX_LARGE || '["self-hosted","Linux"]') }}  # big one
    steps:
      - run: pnpm e2e
  win:
    runs-on: "${{ fromJSON(vars.CRSP_RUNS_ON_WINDOWS) }}"
    steps: []
  hosted:
    runs-on: ubuntu-latest
    steps: []
  literal:
    runs-on: [self-hosted, Linux]
    steps: []
  done:
    runs-on: ${{ fromJSON(vars.CRSP_DONE || vars.CRSP_RUNS_ON_LINUX || '"ubuntu-latest"') }}
    steps: []
  multi:
    runs-on:
      ${{ fromJSON(vars.CRSP_RUNS_ON_MACOS) }}
    steps: []
`

// R5.107: every routed runs-on becomes the per-job form; the rest stays.
func TestMakePatchRewritesRoutedRunsOn(t *testing.T) {
	files := map[string][]byte{".github/workflows/ci.yml": []byte(ciYML)}
	p := routing.MakePatch(files)
	if len(p.Files) != 1 || len(p.Files[0].Changes) != 4 {
		t.Fatalf("patch %+v", p)
	}
	got := string(p.Files[0].New)
	for _, want := range []string{
		"runs-on: ${{ fromJSON(vars.CRSP_HOSTED || vars.CRSP_RUNS_ON_LINUX) }}",
		"runs-on: ${{ fromJSON(vars.CRSP_UNIT || vars.CRSP_RUNS_ON_LINUX || '\"ubuntu-latest\"') }}",
		"runs-on: ${{ fromJSON(vars.CRSP_E2E || vars.CRSP_RUNS_ON_LINUX_LARGE || '[\"self-hosted\",\"Linux\"]') }}  # big one",
		"runs-on: ${{ fromJSON(vars.CRSP_WIN || vars.CRSP_RUNS_ON_WINDOWS || '\"windows-latest\"') }}",
		"runs-on: [self-hosted, Linux]", "vars.CRSP_DONE || vars.CRSP_RUNS_ON_LINUX ||",
	} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %q in\n%s", want, got)
		}
	}
	if len(p.Skipped) != 1 || !strings.HasSuffix(p.Skipped[0], ": multi") {
		t.Fatalf("skipped %v", p.Skipped)
	}
	// The result is stable: patching the patched file changes nothing.
	again := routing.MakePatch(map[string][]byte{".github/workflows/ci.yml": p.Files[0].New})
	if !again.Empty() {
		t.Fatalf("second patch not empty: %+v", again)
	}
}

// R5.108: the Doctor shows the patch as a unified diff to copy or download.
func TestPatchDiff(t *testing.T) {
	p := routing.MakePatch(map[string][]byte{"w.yml": []byte(ciYML)})
	d := p.Diff()
	for _, want := range []string{"diff --git a/w.yml b/w.yml", "--- a/w.yml", "+++ b/w.yml", "@@ -", "-    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}", "+    runs-on: ${{ fromJSON(vars.CRSP_UNIT"} {
		if !strings.Contains(d, want) {
			t.Errorf("diff misses %q:\n%s", want, d)
		}
	}
	if (routing.Patch{}).Diff() != "" || !(routing.Patch{}).Empty() {
		t.Fatal("empty patch")
	}
}

// R5.107: a file that does not parse, or has no routed job, gives no patch.
func TestPatchIgnoresBrokenAndUnroutedFiles(t *testing.T) {
	p := routing.MakePatch(map[string][]byte{"a.yml": []byte("jobs: [unterminated"), "b.yml": []byte("jobs:\n  x:\n    runs-on: [self-hosted, linux]\n")})
	if !p.Empty() {
		t.Fatalf("patch %+v", p)
	}
}

// CRSP229: a workflow that still reads RUNS_ON_<OS> or RUNS_ON_<OS>_<SIZE>,
// the names older versions wrote, is routed too, and the patch writes the new
// CRSP_RUNS_ON_* name, also where the per-job form already falls back to the
// old one.
func TestMakePatchWritesTheNewPoolNames(t *testing.T) {
	const old = `jobs:
  unit:
    runs-on: ${{ fromJSON(vars.RUNS_ON_LINUX) }}
  big:
    runs-on: ${{ fromJSON(vars.RUNS_ON_WINDOWS_LARGE) }}
  half:
    runs-on: ${{ fromJSON(vars.CRSP_HALF || vars.RUNS_ON_MACOS || '"macos-latest"') }}
`
	files := map[string][]byte{"ci.yml": []byte(old)}
	routed := routing.Routed(files)
	if len(routed) != 3 {
		t.Fatalf("routed %+v", routed)
	}
	for _, r := range routed {
		if !r.OldBase || !routing.IsPoolVar(r.Base) {
			t.Fatalf("job %+v", r)
		}
	}
	p := routing.MakePatch(files)
	if len(p.Files) != 1 || len(p.Files[0].Changes) != 3 {
		t.Fatalf("patch %+v", p)
	}
	got := string(p.Files[0].New)
	for _, want := range []string{
		"runs-on: ${{ fromJSON(vars.CRSP_UNIT || vars.CRSP_RUNS_ON_LINUX || '\"ubuntu-latest\"') }}",
		"runs-on: ${{ fromJSON(vars.CRSP_BIG || vars.CRSP_RUNS_ON_WINDOWS_LARGE || '\"windows-latest\"') }}",
		"runs-on: ${{ fromJSON(vars.CRSP_HALF || vars.CRSP_RUNS_ON_MACOS || '\"macos-latest\"') }}",
	} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %q in\n%s", want, got)
		}
	}
	if strings.Contains(got, "vars.RUNS_ON_") {
		t.Errorf("an old name is left:\n%s", got)
	}
	if again := routing.MakePatch(map[string][]byte{"ci.yml": p.Files[0].New}); !again.Empty() {
		t.Fatalf("second patch not empty: %+v", again)
	}
}

// CRSP402: a workflow that reads the dev-standards names CI_RUNS_ON and
// CI_RUNS_ON_WINDOWS is routed; the old variable stays as the fallback, so the
// way back is deleting the CRSP_ variables. A line with no default keeps none.
func TestMakePatchRoutesCIRunsOn(t *testing.T) {
	cases := []struct{ name, in, want string }{
		{"linux with default", "${{ fromJSON(vars.CI_RUNS_ON || '\"ubuntu-latest\"') }}",
			"${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_LINUX || vars.CI_RUNS_ON || '\"ubuntu-latest\"') }}"},
		{"linux no default", "${{ fromJSON(vars.CI_RUNS_ON) }}",
			"${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_LINUX || vars.CI_RUNS_ON) }}"},
		{"windows no default", "${{ fromJSON(vars.CI_RUNS_ON_WINDOWS) }}",
			"${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_WINDOWS || vars.CI_RUNS_ON_WINDOWS) }}"},
		{"os and size", "${{ fromJSON(vars.CI_RUNS_ON_WINDOWS_LARGE) }}",
			"${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_WINDOWS_LARGE || vars.CI_RUNS_ON_WINDOWS_LARGE) }}"},
		{"other variable first", "${{ fromJSON(vars.NIGHTLY_RUNS_ON || vars.CI_RUNS_ON || '\"ubuntu-latest\"') }}",
			"${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_LINUX || vars.NIGHTLY_RUNS_ON || vars.CI_RUNS_ON || '\"ubuntu-latest\"') }}"},
		{"per-job form without pool variable", "${{ fromJSON(vars.CRSP_JOB || vars.CI_RUNS_ON) }}",
			"${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_LINUX || vars.CI_RUNS_ON) }}"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			wf := "jobs:\n  job:\n    runs-on: " + c.in + "  # keep\n"
			files := map[string][]byte{"w.yml": []byte(wf)}
			if r := routing.Routed(files); len(r) != 1 {
				t.Fatalf("routed %+v", r)
			}
			p := routing.MakePatch(files)
			if p.Empty() {
				t.Fatal("no patch")
			}
			if got, want := string(p.Files[0].New), "jobs:\n  job:\n    runs-on: "+c.want+"  # keep\n"; got != want {
				t.Fatalf("got\n%s\nwant\n%s", got, want)
			}
			if again := routing.MakePatch(map[string][]byte{"w.yml": p.Files[0].New}); !again.Empty() {
				t.Fatalf("not idempotent: %+v", again)
			}
		})
	}
}

func TestMakePatchMixedFileAndPerJobPresent(t *testing.T) {
	const wf = `jobs:
  a:
    runs-on: ${{ fromJSON(vars.CI_RUNS_ON) }}
  b:
    runs-on: ${{ fromJSON(vars.CRSP_B || vars.CRSP_RUNS_ON_LINUX || vars.CI_RUNS_ON || '"ubuntu-latest"') }}
  c:
    runs-on: ${{ fromJSON(vars.CI_RUNS_ON_WINDOWS) }}
  d:
    runs-on: ubuntu-latest
  e:
    runs-on: ${{ inputs.os == 'windows' && 'windows-latest' || 'ubuntu-latest' }}
  f:
    runs-on:
      ${{ fromJSON(vars.CI_RUNS_ON) }}
`
	p := routing.MakePatch(map[string][]byte{"w.yml": []byte(wf)})
	if len(p.Files) != 1 || len(p.Files[0].Changes) != 3 {
		t.Fatalf("patch %+v", p)
	}
	if len(p.Skipped) != 1 || !strings.HasSuffix(p.Skipped[0], ": f") {
		t.Fatalf("skipped %v", p.Skipped)
	}
	if !strings.Contains(p.Diff(), "+    runs-on: ${{ fromJSON(vars.CRSP_C || vars.CRSP_RUNS_ON_WINDOWS || vars.CI_RUNS_ON_WINDOWS) }}") {
		t.Fatalf("diff %s", p.Diff())
	}
}

const dbYML = `name: ci
on: push
jobs:
  unit:
    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}
    steps:
      - uses: actions/checkout@v4
      - name: Test
        run: |
          set -a; . "$HOME/db.env"; set +a
          go test ./...
  docker:
    runs-on: ubuntu-latest
    services:
      db:
        image: postgres:16
    steps:
      - run: make
`

// R5.204 (CRSP651): the Switch PR moves db.env to `crsp services-env` and
// says what it leaves; the diff still applies with git.
func TestMakePatchMovesDBEnvAndNamesServicesJobs(t *testing.T) {
	p := routing.MakePatch(map[string][]byte{".github/workflows/ci.yml": []byte(dbYML)})
	if len(p.Files) != 1 {
		t.Fatalf("patch %+v", p)
	}
	got := string(p.Files[0].New)
	for _, want := range []string{
		"vars.CRSP_UNIT || vars.CRSP_RUNS_ON_LINUX",
		"      - name: Load the pool database settings\n        run: crsp services-env\n      - name: Test\n        run: |\n          go test ./...",
	} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %q in\n%s", want, got)
		}
	}
	if strings.Contains(got, "db.env") {
		t.Errorf("db.env is still read:\n%s", got)
	}
	if len(p.Database) != 1 || len(p.Services) != 1 || p.Services[0].Job != "docker" {
		t.Fatalf("database %v services %v", p.Database, p.Services)
	}
	note := p.DatabaseNote()
	if !strings.Contains(note, "crsp services-env") || !strings.Contains(note, "do not run `services:` containers") {
		t.Fatalf("note %q", note)
	}
	if !routing.MakePatch(map[string][]byte{".github/workflows/ci.yml": p.Files[0].New}).Empty() {
		t.Fatal("a second patch is not empty")
	}
	dir := t.TempDir()
	run := func(args ...string) {
		t.Helper()
		cmd := exec.CommandContext(context.Background(), "git", args...)
		cmd.Dir = dir
		if out, err := cmd.CombinedOutput(); err != nil {
			t.Fatalf("git %v: %v\n%s", args, err, out)
		}
	}
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("no git")
	}
	if err := os.MkdirAll(filepath.Join(dir, ".github/workflows"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, ".github/workflows/ci.yml"), []byte(dbYML), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "d.patch"), []byte(p.Diff()), 0o644); err != nil {
		t.Fatal(err)
	}
	run("init", "-q")
	run("config", "core.autocrlf", "false") // the machine's own setting would turn the result into CRLF
	run("apply", "d.patch")
	applied, _ := os.ReadFile(filepath.Join(dir, ".github/workflows/ci.yml"))
	if string(applied) != got {
		t.Fatalf("git apply gave\n%s", applied)
	}
}
