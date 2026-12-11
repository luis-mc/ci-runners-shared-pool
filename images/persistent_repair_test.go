package images

import (
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

// CRSP803: a runner folder that a VM crash left with empty files is set aside
// and registered again; add-runner.sh syncs the disk after the copy and after
// the registration.

// installCheck puts check-runner.sh where the supervisor looks for it.
func (s *sup) installCheck() {
	s.t.Helper()
	b, err := FS.ReadFile("persistent/check-runner.sh")
	if err != nil {
		s.t.Fatal(err)
	}
	(&pool{t: s.t}).write(filepath.Join(s.state, "bin", "check-runner.sh"), string(b))
}

// quickEnd makes the supervisor see a listener that started just now and died.
func (s *sup) quickEnd(since time.Time) {
	s.t.Helper()
	s.ended()
	(&pool{t: s.t}).write(filepath.Join(s.rn, "r1.since"), strconv.FormatInt(since.Unix(), 10))
}

func TestCheckRunnerSetsAsideEmptyEntryFiles(t *testing.T) {
	t.Parallel()
	for _, f := range []string{"run.sh", "config.sh", "safe_sleep.sh", "bin/Runner.Listener"} {
		t.Run(f, func(t *testing.T) {
			r := newLayerRig(t)
			r.mk(filepath.Join(r.state, "dead", "bin"), filepath.Join(r.deps, "dead", "npm"))
			for _, n := range []string{"run.sh", "config.sh", "safe_sleep.sh", "bin/Runner.Listener"} {
				body := "x"
				if n == f {
					body = ""
				}
				r.write(filepath.Join(r.state, "dead", n), body, 0o755)
			}
			r.write(filepath.Join(r.state, "runners.d", "dead.env"), "", 0o644)
			out, code := r.scopeSh("", nil, "check-runner.sh", "dead")
			p := strings.Split(strings.TrimSpace(out), "|")
			if code != 0 || len(p) != 4 || p[0] != "DAMAGED" || !strings.Contains(p[2], f) || p[3] == "" {
				t.Fatalf("%d %q", code, out)
			}
			if exists(filepath.Join(r.state, "dead")) || !exists(p[3]) {
				t.Error("the folder was not set aside")
			}
			if exists(filepath.Join(r.state, "runners.d", "dead.env")) || !exists(filepath.Join(r.state, "runners.d", "dead.lost")) {
				t.Error("the entry file stays or the .lost marker is missing")
			}
			if l, _ := r.scopeSh("", nil, "list.sh"); !strings.HasPrefix(l, "dead|0|its files were damaged") {
				t.Errorf("list.sh: %q", l)
			}
		})
	}
}

func TestCheckRunnerKeepsAFolderWithFilledFiles(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.mk(filepath.Join(r.state, "fine", "bin"))
	for _, n := range []string{"run.sh", "config.sh", "bin/Runner.Listener"} {
		r.write(filepath.Join(r.state, "fine", n), "x", 0o755)
	}
	if out, code := r.scopeSh("", nil, "check-runner.sh", "fine"); code != 0 || strings.TrimSpace(out) != "OK|fine" {
		t.Fatalf("%d %q", code, out)
	}
}

func TestCheckRunnerLeavesABusyRunnerWithEmptyFilesAlone(t *testing.T) {
	t.Parallel()
	r := newLayerRig(t)
	r.mk(filepath.Join(r.state, "busy1"))
	r.write(filepath.Join(r.state, "busy1", "run.sh"), "", 0o755)
	r.write(filepath.Join(r.state, "busy", "busy1"), "", 0o644)
	out, code := r.scopeSh("", nil, "check-runner.sh", "busy1")
	if code != 0 || !strings.HasPrefix(out, "DAMAGED|busy1|") || !strings.HasSuffix(strings.TrimSpace(out), "|") || !exists(filepath.Join(r.state, "busy1")) {
		t.Fatalf("%d %q", code, out)
	}
}

func TestSupervisorSetsAsideARunnerWhoseListenerEndsAtOnceAgainAndAgain(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.installCheck()
	for i := 1; i < 5; i++ {
		s.quickEnd(time.Now())
		out := s.tick()
		if strings.Contains(out, "setting its files aside") || exists(filepath.Join(s.state, "runners.d", "r1.lost")) {
			t.Fatalf("round %d is too early: %s", i, out)
		}
		(&pool{t: t}).write(filepath.Join(s.rn, "r1.next"), "0") // the back-off is over
	}
	s.quickEnd(time.Now())
	out := s.tick()
	if !strings.Contains(out, "setting its files aside") {
		t.Fatalf("5th quick end: %s", out)
	}
	b, err := os.ReadFile(filepath.Join(s.state, "runners.d", "r1.lost"))
	if err != nil || !strings.Contains(string(b), "were damaged") {
		t.Fatalf(".lost: %q %v", b, err)
	}
	if exists(filepath.Join(s.state, "runners.d", "r1.env")) || exists(filepath.Join(s.state, "r1")) {
		t.Error("the entry file or the folder stays")
	}
	if m, _ := filepath.Glob(filepath.Join(s.state, ".damaged", "r1.*")); len(m) != 1 {
		t.Errorf("set aside: %v", m)
	}
	for _, f := range []string{"r1.quick", "r1.next", "r1.fails"} {
		if exists(filepath.Join(s.rn, f)) {
			t.Errorf("%s stays", f)
		}
	}
}

func TestSupervisorCountsOnlyListenersThatEndInARow(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.installCheck()
	for i := 0; i < 4; i++ {
		s.quickEnd(time.Now())
		s.tick()
		(&pool{t: t}).write(filepath.Join(s.rn, "r1.next"), "0")
	}
	// one listener that stayed up: the count starts over
	s.quickEnd(time.Now().Add(-time.Hour))
	s.tick()
	if exists(filepath.Join(s.rn, "r1.quick")) {
		t.Error("a listener that stayed up must reset the count")
	}
	(&pool{t: t}).write(filepath.Join(s.rn, "r1.next"), "0")
	s.quickEnd(time.Now())
	s.tick()
	if exists(filepath.Join(s.state, "runners.d", "r1.lost")) || !exists(filepath.Join(s.state, "r1")) {
		t.Error("not set aside: the quick ends were not in a row")
	}
}

func TestAddRunnerSyncsAfterTheCopyAndAfterTheRegistration(t *testing.T) {
	t.Parallel()
	a := newAddRig(t, "exit 0")
	fakes := t.TempDir()
	log := filepath.Join(fakes, "sync.log")
	// at each sync, note what is on disk then
	body := "#!/bin/sh\nif [ -f \"" + a.state + "/r9/.runner\" ]; then echo after-config >>\"" + log + "\"; else echo after-copy >>\"" + log + "\"; fi\n"
	if err := os.WriteFile(filepath.Join(fakes, "sync"), []byte(body), 0o755); err != nil {
		t.Fatal(err)
	}
	cfg := "#!/bin/sh\n: >\"$CRSP_STATE_DIR/r9/.runner\"\n"
	if err := os.WriteFile(filepath.Join(a.src, "config.sh"), []byte(cfg), 0o755); err != nil {
		t.Fatal(err)
	}
	cmd := exec.CommandContext(t.Context(), "sh", a.add, "r9", "https://github.com/o/r", "linux", "", "1")
	cmd.Env = append(os.Environ(), "PATH="+fakes+string(os.PathListSeparator)+os.Getenv("PATH"), "CRSP_STATE_DIR="+a.state,
		"CRSP_SUPERVISOR_RUN="+a.run, "CRSP_RUNNER_SRC="+a.src, "CRSP_ADD_WAIT=0")
	cmd.Stdin = strings.NewReader("tok\n")
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatal(err, string(out))
	}
	if got := strings.Fields(readFile(t, log)); strings.Join(got, ",") != "after-copy,after-config" {
		t.Fatalf("sync calls: %v", got)
	}
}
