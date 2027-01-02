package images

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"testing"
	"time"
)

// CRSP522: the scripts that add a layer to the running pool, run with sh in a
// temp folder, with fake apt-get, dpkg-deb and ldd.

type layerRig struct {
	t                                      *testing.T
	dir, bin, state, deps, run, fakes, log string
}

func newLayerRig(t *testing.T) *layerRig {
	t.Helper()
	if runtime.GOOS != "linux" {
		t.Skip("the container scripts run on Linux")
	}
	d := t.TempDir()
	r := &layerRig{t: t, dir: d, bin: filepath.Join(d, "bin"), state: filepath.Join(d, "state"),
		deps: filepath.Join(d, "deps"), run: filepath.Join(d, "run"), fakes: filepath.Join(d, "fakes"), log: filepath.Join(d, "apt.log")}
	for _, p := range []string{r.bin, filepath.Join(r.state, "runners.d"), filepath.Join(r.state, "busy"), r.deps, r.run, r.fakes} {
		if err := os.MkdirAll(p, 0o755); err != nil {
			t.Fatal(err)
		}
	}
	ents, err := FS.ReadDir("persistent")
	if err != nil {
		t.Fatal(err)
	}
	for _, e := range ents {
		b, err := FS.ReadFile("persistent/" + e.Name())
		if err != nil {
			t.Fatal(err)
		}
		r.write(filepath.Join(r.bin, e.Name()), string(b), 0o755)
	}
	// apt-get: logs its words; an install puts two packages in Dir::Cache/archives.
	r.write(filepath.Join(r.fakes, "apt-get"), `#!/bin/sh
echo "$*" >>"$CRSP_TEST_LOG"
cache=
while [ $# -gt 0 ]; do
  case "$1" in -o) case "$2" in Dir::Cache=*) cache=${2#Dir::Cache=} ;; esac; shift 2 ;; *) shift ;; esac
done
case "$CRSP_TEST_LAST" in install) mkdir -p "$cache/archives"; : >"$cache/archives/libnss3.deb"; : >"$cache/archives/fonts-liberation.deb" ;; esac
exit 0
`, 0o755)
	// dpkg-deb -x DEB DEST: a library, or a font for a font package.
	r.write(filepath.Join(r.fakes, "dpkg-deb"), `#!/bin/sh
[ "$1" = -x ] || exit 2
case "$(basename "$2")" in
fonts-*) mkdir -p "$3/usr/share/fonts/truetype" && : >"$3/usr/share/fonts/truetype/a.ttf" ;;
*) mkdir -p "$3/usr/lib/x86_64-linux-gnu" && : >"$3/usr/lib/x86_64-linux-gnu/libnss3.so" ;;
esac
`, 0o755)
	// ldd: libnss3 is found only when the layer's library folder is on LD_LIBRARY_PATH.
	r.write(filepath.Join(r.fakes, "ldd"), `#!/bin/sh
case ":$LD_LIBRARY_PATH:" in
*/root/usr/lib/x86_64-linux-gnu:*) echo "	libnss3.so => /x/libnss3.so" ;;
*) echo "	libnss3.so => not found" ;;
esac
`, 0o755)
	return r
}

func (r *layerRig) write(p, body string, mode os.FileMode) {
	r.t.Helper()
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		r.t.Fatal(err)
	}
	if err := os.WriteFile(p, []byte(body), mode); err != nil {
		r.t.Fatal(err)
	}
}

func (r *layerRig) sh(stdin string, env []string, script string, args ...string) (string, int) {
	r.t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "sh", append([]string{filepath.Join(r.bin, script)}, args...)...)
	cmd.Env = append(os.Environ(), "CRSP_STATE_DIR="+r.state, "CRSP_DEPS_DIR="+r.deps, "CRSP_SUPERVISOR_RUN="+r.run,
		"CRSP_APT_GET="+filepath.Join(r.fakes, "apt-get"), "CRSP_DPKG_DEB="+filepath.Join(r.fakes, "dpkg-deb"),
		"CRSP_LDD="+filepath.Join(r.fakes, "ldd"), "CRSP_TEST_LOG="+r.log)
	cmd.Env = append(cmd.Env, env...)
	cmd.Stdin = strings.NewReader(stdin)
	out, err := cmd.CombinedOutput()
	code := 0
	if err != nil {
		ee, ok := err.(*exec.ExitError)
		if !ok {
			r.t.Fatalf("%s: %v", script, err)
		}
		code = ee.ExitCode()
	}
	return string(out), code
}

// add runs add-layer.sh through the shim, which tells the fake apt-get whether
// the call is an update or an install.
func (r *layerRig) add(version, pkgs string) (string, int) {
	r.t.Helper()
	return r.sh(pkgs, []string{"CRSP_APT_GET=" + filepath.Join(r.fakes, "apt-shim")}, "add-layer.sh", "browsers", version)
}

func (r *layerRig) shim() {
	r.write(filepath.Join(r.fakes, "apt-shim"), `#!/bin/sh
last=
for a in "$@"; do case "$a" in update|install) last=$a ;; esac; done
CRSP_TEST_LAST=$last exec "$(dirname "$0")/apt-get" "$@"
`, 0o755)
}

func readFile(t *testing.T, p string) string {
	t.Helper()
	b, err := os.ReadFile(p)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func TestAddLayerUnpacksPackagesWithoutRootAndOnlyOnce(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.shim()
	out, code := r.add("1.65.1", "libnss3\nfonts-liberation\n")
	if code != 0 || !strings.Contains(out, "done 1.65.1") {
		t.Fatalf("add: %d %s", code, out)
	}
	log := readFile(t, r.log)
	lines := strings.Split(strings.TrimSpace(log), "\n")
	if len(lines) != 2 || !strings.HasSuffix(lines[0], "update") ||
		!strings.Contains(lines[1], "--download-only --no-install-recommends install libnss3 fonts-liberation") {
		t.Fatalf("apt calls:\n%s", log)
	}
	apt := filepath.Join(r.deps, "layers", ".apt")
	for _, w := range []string{"Debug::NoLocking=1", "Dir::State::Lists=" + apt + "/lists", "Dir::Cache=" + apt + "/cache"} {
		if !strings.Contains(lines[0], w) || !strings.Contains(lines[1], w) {
			t.Errorf("apt lacks %s: %s", w, lines[0])
		}
	}
	base := filepath.Join(r.deps, "layers", "browsers", "1.65.1")
	if _, err := os.Stat(filepath.Join(base, ".done")); err != nil {
		t.Fatal("no .done marker")
	}
	env := readFile(t, filepath.Join(base, "env"))
	if !strings.Contains(env, "LD_LIBRARY_PATH="+base+"/root/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}") ||
		!strings.Contains(env, "FONTCONFIG_FILE="+base+"/fonts.conf") {
		t.Fatalf("env:\n%s", env)
	}
	if fc := readFile(t, filepath.Join(base, "fonts.conf")); !strings.Contains(fc, "<dir>"+base+"/root/usr/share/fonts</dir>") {
		t.Fatalf("fonts.conf:\n%s", fc)
	}
	// a second add of the same version does nothing
	out, code = r.add("1.65.1", "libnss3\n")
	if code != 0 || !strings.Contains(out, "already 1.65.1") {
		t.Fatalf("second add: %d %s", code, out)
	}
	if got := readFile(t, r.log); got != log {
		t.Fatalf("apt ran again:\n%s", got)
	}
}

func TestAddLayerRefusesBadWords(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.shim()
	for _, c := range []struct{ layer, version, pkgs string }{
		{"llvm", "1.0", "x\n"}, {"browsers", "1.0;rm", "x\n"}, {"browsers", "../1", "x\n"},
		{"browsers", "1.65.1", "libnss3 -o\n"}, {"browsers", "1.65.1", "-oDir=x\n"}, {"browsers", "1.65.1", ""},
	} {
		if out, code := r.sh(c.pkgs, []string{"CRSP_APT_GET=" + filepath.Join(r.fakes, "apt-shim")}, "add-layer.sh", c.layer, c.version); code != 2 {
			t.Errorf("%+v: %d %s", c, code, out)
		}
	}
	if _, err := os.Stat(r.log); err == nil {
		t.Fatal("apt ran for a refused add")
	}
}

func TestCheckLayerFailsOnAMissingLibraryAndSkipsARunnerWithoutBrowser(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.shim()
	if _, code := r.add("1.65.1", "libnss3\n"); code != 0 {
		t.Fatal("add")
	}
	for _, n := range []string{"r1", "r2"} {
		r.write(filepath.Join(r.state, "runners.d", n+".env"), "", 0o644)
	}
	r.write(filepath.Join(r.deps, "r1", "playwright", "chromium_headless_shell-1200", "chrome-headless-shell-linux64", "chrome-headless-shell"), "", 0o755)
	out, code := r.sh("", nil, "check-layer.sh", "browsers", "1.65.1")
	if code != 0 || !strings.Contains(out, "r1|ok|") || !strings.Contains(out, "r2|skip|no browser downloaded yet") {
		t.Fatalf("check: %d %s", code, out)
	}
	// without the layer's env the library is missing: the env file is what makes it work
	r.write(filepath.Join(r.deps, "layers", "browsers", "1.65.1", "env"), "", 0o644)
	out, code = r.sh("", nil, "check-layer.sh", "browsers", "1.65.1")
	if code != 1 || !strings.Contains(out, "r1|fail|libnss3.so") {
		t.Fatalf("check without env: %d %s", code, out)
	}
	if got := readFile(t, filepath.Join(r.deps, "layers", "browsers", "1.65.1", "check")); !strings.Contains(got, "r1|fail|libnss3.so") {
		t.Fatalf("check file: %s", got)
	}
}

func TestLayerRunnerWritesTheLineOnceAndAsksForARestart(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.shim()
	if _, code := r.add("1.66.0", "libnss3\n"); code != 0 {
		t.Fatal("add")
	}
	envFile := filepath.Join(r.state, "runners.d", "r1.env")
	old := ". " + r.deps + "/layers/browsers/1.65.1/env"
	r.write(envFile, "FOO=1\n"+old+"\n", 0o644)
	out, code := r.sh("", nil, "layer-runner.sh", "browsers", "1.66.0", "r1")
	if code != 0 || strings.TrimSpace(out) != "restart" {
		t.Fatalf("runner: %d %s", code, out)
	}
	want := "FOO=1\n. " + r.deps + "/layers/browsers/1.66.0/env\n"
	if got := readFile(t, envFile); got != want {
		t.Fatalf("env file:\n%s", got)
	}
	if _, err := os.Stat(filepath.Join(r.state, "runners.d", "r1.restart")); err != nil {
		t.Fatal("no restart marker")
	}
	_ = os.Remove(filepath.Join(r.state, "runners.d", "r1.restart"))
	if out, _ := r.sh("", nil, "layer-runner.sh", "browsers", "1.66.0", "r1"); strings.TrimSpace(out) != "already" {
		t.Fatalf("second: %s", out)
	}
	if _, err := os.Stat(filepath.Join(r.state, "runners.d", "r1.restart")); err == nil {
		t.Fatal("a runner with the line was asked to restart again")
	}
	if got := readFile(t, envFile); got != want {
		t.Fatalf("env file changed:\n%s", got)
	}
	out, _ = r.sh("", nil, "layer-state.sh", "browsers")
	if !strings.Contains(out, "version|1.66.0|done") || !strings.Contains(out, "runner|r1|0|0|0|1.66.0|0") {
		t.Fatalf("state:\n%s", out)
	}
	r.write(filepath.Join(r.state, "busy", "r1"), "", 0o644)
	if out, _ = r.sh("", nil, "layer-state.sh", "browsers"); !strings.Contains(out, "runner|r1|0|1|0|1.66.0|0") {
		t.Fatalf("busy state:\n%s", out)
	}
}

// The supervisor ends a runner with a `.restart` marker only while it has no
// job, then starts it again with its env file as it is now.
func TestSupervisorRestartsARunnerOnlyWhenIdle(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	rd := filepath.Join(r.state, "r1")
	r.write(filepath.Join(rd, "run.sh"), "#!/bin/sh\necho \"$CRSP_LAYER_TEST\" >>\"$CRSP_RUNNER_DIR/started\"\nexec tail -f /dev/null\n", 0o755)
	envFile := filepath.Join(r.state, "runners.d", "r1.env")
	r.write(envFile, "", 0o644)
	once := []string{"CRSP_SUPERVISOR_ONCE=1"}
	pid := func() int {
		b, err := os.ReadFile(filepath.Join(r.run, "r1.pid"))
		if err != nil {
			return 0
		}
		p, _ := strconv.Atoi(strings.TrimSpace(string(b)))
		return p
	}
	t.Cleanup(func() {
		if p := pid(); p > 0 {
			_ = exec.CommandContext(context.Background(), "kill", "-KILL", "--", "-"+strconv.Itoa(p)).Run()
		}
	})
	r.sh("", once, "pool-supervisor.sh")
	first := pid()
	if first == 0 {
		t.Fatal("runner not started")
	}
	// the first start has read its env file once it wrote its line (bounded)
	for end := time.Now().Add(5 * time.Second); time.Now().Before(end); {
		if b, err := os.ReadFile(filepath.Join(rd, "started")); err == nil && string(b) == "\n" {
			break
		}
		time.Sleep(10 * time.Millisecond) // test-cost: allow the runner writes from another process; the loop ends on its line
	}
	r.write(envFile, "CRSP_LAYER_TEST=new; export CRSP_LAYER_TEST\n", 0o644)
	r.write(filepath.Join(r.state, "runners.d", "r1.restart"), "", 0o644)
	r.write(filepath.Join(r.state, "busy", "r1"), "", 0o644)
	r.sh("", once, "pool-supervisor.sh")
	if pid() != first || syscallAlive(first) != nil {
		t.Fatal("a busy runner was ended")
	}
	if _, err := os.Stat(filepath.Join(r.state, "runners.d", "r1.restart")); err != nil {
		t.Fatal("the restart marker went while the runner was busy")
	}
	_ = os.Remove(filepath.Join(r.state, "busy", "r1"))
	r.sh("", once, "pool-supervisor.sh")
	if pid() != 0 {
		t.Fatal("an idle runner with a restart marker was not ended")
	}
	// the next tick starts it once the old session is gone (bounded, no sleep)
	for i := 0; i < 200 && pid() == 0; i++ {
		r.sh("", once, "pool-supervisor.sh")
	}
	if pid() == 0 || pid() == first {
		t.Fatal("runner not started again")
	}
	if _, err := os.Stat(filepath.Join(r.state, "runners.d", "r1.restart")); err == nil {
		t.Fatal("the restart marker stayed after the start")
	}
	// the runner writes its line a moment after its pid exists (bounded)
	for end := time.Now().Add(5 * time.Second); time.Now().Before(end) && readFile(t, filepath.Join(rd, "started")) != "\nnew\n"; {
		time.Sleep(10 * time.Millisecond)
	}
	if got := readFile(t, filepath.Join(rd, "started")); got != "\nnew\n" {
		t.Fatalf("starts saw %q", got)
	}
}

// A runner that is not running when it is marked drops its marker at once: its
// next start reads the env file, so nothing waits for it.
func TestSupervisorDropsTheRestartMarkerOfARunnerThatIsNotRunning(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.write(filepath.Join(r.state, "r1", "run.sh"), "#!/bin/sh\nexit 0\n", 0o755)
	r.write(filepath.Join(r.state, "r2", "run.sh"), "#!/bin/sh\nexit 0\n", 0o755)
	for _, n := range []string{"r1", "r2"} {
		r.write(filepath.Join(r.state, "runners.d", n+".env"), "", 0o644)
		r.write(filepath.Join(r.state, "runners.d", n+".restart"), "", 0o644)
	}
	r.write(filepath.Join(r.state, "runners.d", "r2.stopped"), "", 0o644)
	r.sh("", []string{"CRSP_SUPERVISOR_ONCE=1"}, "pool-supervisor.sh")
	for _, n := range []string{"r1", "r2"} {
		if _, err := os.Stat(filepath.Join(r.state, "runners.d", n+".restart")); err == nil {
			t.Fatalf("the restart marker of %s stayed", n)
		}
	}
	out, _ := r.sh("", nil, "layer-state.sh", "browsers")
	if !strings.Contains(out, "runner|r2|0|0|0||1") {
		t.Fatalf("a stopped runner is not marked stopped:\n%s", out)
	}
}

// IMG10: a runner added or registered again after a layer was added starts
// with every layer on the machine, in any group.
func TestAddRunnerWithAnExistingLayerKeepsTheLayerLine(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.shim()
	if _, code := r.add("1.65.1", "libnss3\n"); code != 0 {
		t.Fatal("add")
	}
	src := filepath.Join(r.dir, "src")
	r.write(filepath.Join(src, "config.sh"), "#!/bin/sh\nexit 0\n", 0o755)
	line := ". " + r.deps + "/layers/browsers/1.65.1/env\n"
	addRunner := func(name string) {
		t.Helper()
		out, code := r.sh("tok\n", []string{"CRSP_RUNNER_SRC=" + src, "CRSP_ADD_WAIT=0"}, "add-runner.sh", name, "https://github.com/o/r", "self-hosted,linux", "pool-4", "1")
		if code != 0 {
			t.Fatalf("add-runner %s: %d %s", name, code, out)
		}
	}
	for _, n := range []string{"gameroompc-pool-2-r1", "gameroompc-pool-4-r2"} {
		addRunner(n)
		if got := readFile(t, filepath.Join(r.state, "runners.d", n+".env")); got != line {
			t.Fatalf("%s: new runner env file %q", n, got)
		}
	}
	// registered again (the add truncated the file before): the line is back
	r.write(filepath.Join(r.state, "runners.d", "gameroompc-pool-4-r2.env"), "FOO=1\n", 0o644)
	addRunner("gameroompc-pool-4-r2")
	if got := readFile(t, filepath.Join(r.state, "runners.d", "gameroompc-pool-4-r2.env")); got != line {
		t.Fatalf("re-added runner env file %q", got)
	}
}

// A runner with no layer line gets one, the newest finished version replaces an
// older one, and a runner that has it is left alone. Restart markers only on request.
func TestLayersSyncRepairsEveryRunnerOfEveryGroup(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.shim()
	for _, v := range []string{"1.65.1", "1.66.0"} {
		if _, code := r.add(v, "libnss3\n"); code != 0 {
			t.Fatal("add")
		}
	}
	// a version still being added is never used
	if err := os.MkdirAll(filepath.Join(r.deps, "layers", "browsers", "1.70.0"), 0o755); err != nil {
		t.Fatal(err)
	}
	l := func(v string) string { return ". " + r.deps + "/layers/browsers/" + v + "/env\n" }
	envs := map[string]string{"pool-1-r1": "FOO=1\n" + l("1.65.1"), "pool-2-r1": "", "pool-4-r1": "", "pool-4-r2": l("1.66.0")}
	for n, body := range envs {
		r.write(filepath.Join(r.state, "runners.d", n+".env"), body, 0o644)
	}
	out, code := r.sh("", []string{"CRSP_LAYERS_RESTART=1"}, "layers-sync.sh")
	if code != 0 || strings.Contains(out, "pool-4-r2") || strings.Count(out, "changed ") != 3 {
		t.Fatalf("sync: %d %s", code, out)
	}
	want := map[string]string{"pool-1-r1": "FOO=1\n" + l("1.66.0"), "pool-2-r1": l("1.66.0"), "pool-4-r1": l("1.66.0"), "pool-4-r2": l("1.66.0")}
	for n, w := range want {
		if got := readFile(t, filepath.Join(r.state, "runners.d", n+".env")); got != w {
			t.Fatalf("%s: %q want %q", n, got, w)
		}
	}
	if _, err := os.Stat(filepath.Join(r.state, "runners.d", "pool-2-r1.restart")); err != nil {
		t.Fatal("no restart marker for a repaired runner")
	}
	if _, err := os.Stat(filepath.Join(r.state, "runners.d", "pool-4-r2.restart")); err == nil {
		t.Fatal("a runner that had the line was asked to restart")
	}
	if out, _ := r.sh("", nil, "layers-sync.sh"); strings.TrimSpace(out) != "" {
		t.Fatalf("second sync changed %s", out)
	}
}
