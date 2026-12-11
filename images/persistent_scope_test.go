package images

import (
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

// CRSP635: the owner step is scoped, damaged runner state is set aside, a new
// record never reuses a left-over folder and a layer never keeps a setuid file.

// scopeRig runs the scripts with fake chown and find on the PATH.
func (r *layerRig) scopeSh(stdin string, env []string, script string, args ...string) (string, int) {
	r.t.Helper()
	env = append([]string{"PATH=" + r.fakes + ":" + os.Getenv("PATH"), "CRSP_ADD_WAIT=0"}, env...)
	return r.sh(stdin, env, script, args...)
}

func (r *layerRig) mk(paths ...string) {
	r.t.Helper()
	for _, p := range paths {
		if err := os.MkdirAll(p, 0o755); err != nil {
			r.t.Fatal(err)
		}
	}
}

func (r *layerRig) fakeChown() string {
	log := filepath.Join(r.dir, "chown.log")
	r.write(filepath.Join(r.fakes, "chown"), `#!/bin/sh
echo "$*" >>`+log+`
for a in "$@"; do
  case "$a" in */bad) echo "chown: cannot read directory '$a/externals/node20': Bad message" >&2; exit 1 ;; esac
done
exit 0
`, 0o755)
	return log
}

func TestOwnVolumesScriptWalksOnlyRunnerFoldersAndReportsFailures(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	log := r.fakeChown()
	r.mk(filepath.Join(r.state, "a"), filepath.Join(r.state, "bad"), filepath.Join(r.state, "bin"), filepath.Join(r.state, "runners.d"),
		filepath.Join(r.deps, "a"), filepath.Join(r.deps, "layers", "browsers", "1", "root", "usr", "bin"), filepath.Join(r.deps, "layers", ".apt", "lists", "partial"))
	other := strconv.Itoa(os.Getuid() + 1) // every folder of the test belongs to another uid
	out, code := r.scopeSh("", nil, "own-volumes.sh", other)
	if code != 0 {
		t.Fatalf("exit %d: %s", code, out)
	}
	if got := strings.TrimSpace(out); !strings.HasPrefix(got, "FAILED|bad|") || !strings.Contains(got, "Bad message") || strings.Contains(got, r.state) {
		t.Fatalf("output %q", out)
	}
	if strings.Count(out, "FAILED|") != 1 {
		t.Fatalf("one failure expected: %q", out)
	}
	calls := readFile(t, log)
	own := other + ":" + other
	for _, want := range []string{"-R " + own + " " + filepath.Join(r.state, "a"), "-R " + own + " " + filepath.Join(r.deps, "a")} {
		if !strings.Contains(calls, want) {
			t.Errorf("missing %q in\n%s", want, calls)
		}
	}
	for _, ln := range strings.Split(calls, "\n") {
		if strings.Contains(ln, "-R") && (strings.Contains(ln, "layers") || strings.Contains(ln, "bin") || strings.Contains(ln, "runners.d") || strings.HasSuffix(ln, r.state) || strings.HasSuffix(ln, r.deps)) {
			t.Errorf("a shared folder walked recursively: %s", ln)
		}
	}
	if !strings.Contains(calls, own+" "+r.state+" "+r.deps) {
		t.Errorf("the two top folders are not chowned alone:\n%s", calls)
	}
}

func TestOwnVolumesScriptNamedScopeAndSameOwnerSkip(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	log := r.fakeChown()
	r.mk(filepath.Join(r.state, "a"), filepath.Join(r.state, "b"), filepath.Join(r.deps, "a"), filepath.Join(r.deps, "b"))
	other := strconv.Itoa(os.Getuid() + 1)
	if out, code := r.scopeSh("", nil, "own-volumes.sh", other, "a"); code != 0 || out != "" {
		t.Fatalf("exit %d: %q", code, out)
	}
	calls := readFile(t, log)
	if !strings.Contains(calls, filepath.Join(r.state, "a")) || strings.Contains(calls, "-R "+other+":"+other+" "+filepath.Join(r.state, "b")) {
		t.Fatalf("only the named runner is walked:\n%s", calls)
	}
	// the right owner: nothing is walked
	_ = os.Remove(log)
	mine := strconv.Itoa(os.Getuid())
	if out, code := r.scopeSh("", nil, "own-volumes.sh", mine); code != 0 || out != "" {
		t.Fatalf("exit %d: %q", code, out)
	}
	if strings.Contains(readFile(t, log), "-R") {
		t.Fatalf("a folder with the right owner was walked:\n%s", readFile(t, log))
	}
}

func TestOwnVolumesScriptFailsOnlyWhenTheTopFoldersFail(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.write(filepath.Join(r.fakes, "chown"), "#!/bin/sh\necho 'chown: Operation not permitted' >&2\nexit 1\n", 0o755)
	if _, code := r.scopeSh("", nil, "own-volumes.sh", "1001"); code != 1 {
		t.Fatalf("exit %d, want 1", code)
	}
}

func (r *layerRig) damagedFind() {
	r.write(filepath.Join(r.fakes, "find"), `#!/bin/sh
case "$1" in *bad*) echo "find: '$1/externals/node20/bin/node': Bad message" >&2; exit 1 ;; esac
exit 0
`, 0o755)
}

func TestCheckRunnerSetsDamagedStateAside(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.damagedFind()
	r.mk(filepath.Join(r.state, "ok1", "_work"), filepath.Join(r.state, "bad1", "_work"), filepath.Join(r.deps, "bad1", "npm"))
	r.write(filepath.Join(r.state, "runners.d", "bad1.env"), "", 0o644)
	if out, code := r.scopeSh("", nil, "check-runner.sh", "ok1"); code != 0 || strings.TrimSpace(out) != "OK|ok1" {
		t.Fatalf("healthy: %d %q", code, out)
	}
	out, code := r.scopeSh("", nil, "check-runner.sh", "bad1")
	if code != 0 || !strings.HasPrefix(out, "DAMAGED|bad1|") || !strings.Contains(out, "Bad message") {
		t.Fatalf("damaged: %d %q", code, out)
	}
	f := strings.Split(strings.TrimSpace(out), "|")
	if len(f) != 4 || f[3] == "" || !strings.HasPrefix(f[3], filepath.Join(r.state, ".damaged", "bad1.")) {
		t.Fatalf("no set-aside path: %q", out)
	}
	if exists(filepath.Join(r.state, "bad1")) || exists(filepath.Join(r.deps, "bad1")) || !exists(f[3]) {
		t.Error("the folders were not moved to .damaged")
	}
	if m, _ := filepath.Glob(filepath.Join(r.deps, ".damaged", "bad1.*")); len(m) != 1 {
		t.Errorf("the dependency folder was not set aside: %v", m)
	}
	if exists(filepath.Join(r.state, "runners.d", "bad1.env")) || !strings.Contains(readFile(t, filepath.Join(r.state, "runners.d", "bad1.lost")), "were damaged") {
		t.Error("the entry file stays or the .lost reason is missing")
	}
	// list.sh keeps it listed as lost, so the controller registers it again
	if l, _ := r.scopeSh("", nil, "list.sh"); !strings.HasPrefix(l, "bad1|0|its files were damaged") {
		t.Errorf("list.sh: %q", l)
	}
}

func TestCheckRunnerLeavesABusyRunnerAlone(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.damagedFind()
	r.mk(filepath.Join(r.state, "bad2", "_work"))
	r.write(filepath.Join(r.state, "busy", "bad2"), "", 0o644)
	out, code := r.scopeSh("", nil, "check-runner.sh", "bad2")
	if code != 0 || !strings.HasPrefix(out, "DAMAGED|bad2|") || !strings.HasSuffix(strings.TrimSpace(out), "|") {
		t.Fatalf("%d %q", code, out)
	}
	if !exists(filepath.Join(r.state, "bad2")) || exists(filepath.Join(r.state, ".damaged")) {
		t.Error("a busy runner was moved")
	}
}

func TestAddRunnerMovesALeftOverFolderAside(t *testing.T) {
	t.Parallel()
	a := newAddRig(t, "exit 0")
	deps := filepath.Join(filepath.Dir(a.state), "deps")
	old := filepath.Join(a.state, "pool-1-r7")
	for _, f := range []string{filepath.Join(old, "config.sh"), filepath.Join(old, "old-state"), filepath.Join(deps, "pool-1-r7", "npm")} {
		if err := os.MkdirAll(filepath.Dir(f), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(f, []byte("#!/bin/sh\nexit 0\n"), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	run := func() {
		cmd := exec.CommandContext(a.t.Context(), "sh", a.add, "pool-1-r7", "https://github.com/o/r", "linux", "", "1")
		cmd.Env = append(os.Environ(), "CRSP_STATE_DIR="+a.state, "CRSP_DEPS_DIR="+deps, "CRSP_SUPERVISOR_RUN="+a.run, "CRSP_RUNNER_SRC="+a.src, "CRSP_ADD_WAIT=0")
		cmd.Stdin = strings.NewReader("tok\n")
		if out, err := cmd.CombinedOutput(); err != nil {
			t.Fatal(err, string(out))
		}
	}
	// a folder with no entry file and no .lost marker is left over: never reused
	run()
	if exists(filepath.Join(old, "old-state")) || !exists(filepath.Join(old, "config.sh")) {
		t.Error("the new add did not start from a fresh copy")
	}
	m, _ := filepath.Glob(filepath.Join(a.state, ".damaged", "pool-1-r7.leftover.*", "old-state"))
	d, _ := filepath.Glob(filepath.Join(deps, ".damaged", "pool-1-r7.leftover.*"))
	if len(m) != 1 || len(d) != 1 {
		t.Fatalf("left-over state not set aside: %v %v", m, d)
	}
	// the runner is registered now (entry file there): another add keeps its folder
	if err := os.WriteFile(filepath.Join(old, "kept"), nil, 0o644); err != nil {
		t.Fatal(err)
	}
	run()
	if !exists(filepath.Join(old, "kept")) {
		t.Error("an add of a registered runner moved its folder")
	}
}

func TestAddLayerStripsSetuidAndSetgid(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.shim()
	r.write(filepath.Join(r.fakes, "dpkg-deb"), `#!/bin/sh
[ "$1" = -x ] || exit 2
mkdir -p "$3/usr/bin" "$3/usr/lib/x86_64-linux-gnu"
: >"$3/usr/bin/su"; chmod 4755 "$3/usr/bin/su"
: >"$3/usr/bin/wall"; chmod 2755 "$3/usr/bin/wall"
: >"$3/usr/lib/x86_64-linux-gnu/libnss3.so"
`, 0o755)
	if out, code := r.add("1.0", "libnss3\n"); code != 0 {
		t.Fatalf("%d %s", code, out)
	}
	for _, f := range []string{"su", "wall"} {
		st, err := os.Stat(filepath.Join(r.deps, "layers", "browsers", "1.0", "root", "usr", "bin", f))
		if err != nil {
			t.Fatal(err)
		}
		if st.Mode()&(os.ModeSetuid|os.ModeSetgid) != 0 {
			t.Errorf("%s keeps a setuid or setgid bit: %v", f, st.Mode())
		}
		if st.Mode().Perm() != 0o755 {
			t.Errorf("%s lost its other bits: %v", f, st.Mode())
		}
	}
}
