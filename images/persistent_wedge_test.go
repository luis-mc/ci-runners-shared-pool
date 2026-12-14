//go:build linux

package images

import (
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

// OPS120: a git process left in the D state (uninterruptible disk sleep) after a
// job made `cat /proc/<pid>/...` hang, then the clean-up, the supervisor and
// every helper with it. SIGKILL does not end a D-state process and `timeout`
// waits for its child, so `timeout -s KILL` is no bound. These tests put a
// `cat` first on PATH that hangs for ever on any /proc path and ignores TERM,
// and check that the scripts answer within their own bound anyway.

// hangingProc puts a fake `cat` first on PATH: it never ends on a /proc path
// and ignores TERM and HUP. It returns the PATH entry and the file that lists
// its pids so the test can end them.
func hangingProc(t *testing.T) (pathEntry, pids string) {
	t.Helper()
	dir := t.TempDir()
	pids = filepath.Join(dir, "hung.pids")
	fake := "#!/bin/sh\ncase \"$*\" in */proc/*)\n echo $$ >>'" + pids + "'\n trap '' TERM HUP INT\n while :; do sleep 1; done ;;\nesac\nexec /bin/cat \"$@\"\n"
	if err := os.WriteFile(filepath.Join(dir, "cat"), []byte(fake), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		b, _ := os.ReadFile(pids)
		for _, f := range strings.Fields(string(b)) {
			if p, err := strconv.Atoi(f); err == nil && p > 1 {
				_ = syscall.Kill(p, syscall.SIGKILL)
			}
		}
	})
	return dir, pids
}

func TestCleanDoesNotBlockOnAHungProcRead(t *testing.T) {
	t.Parallel()
	p := newPool(t, "1")
	bin, _ := hangingProc(t)
	start := time.Now()
	out, err := p.run("job-completed", "PATH="+bin+":"+os.Getenv("PATH"), "CRSP_PROC_TIMEOUT=2")
	if took := time.Since(start); took > 20*time.Second {
		t.Fatalf("the clean-up took %s", took)
	}
	if err == nil || !strings.Contains(out, "did not answer") {
		t.Fatalf("a hung /proc read must make the runner unclean, with the reason: err %v\n%s", err, out)
	}
	st, _ := os.ReadFile(filepath.Join(p.dir, "crsp-clean.json"))
	if !strings.Contains(string(st), "did not answer") {
		t.Fatalf("state %s", st)
	}
	// the rest of the clean-up still ran: the files of the job are gone
	if exists(filepath.Join(p.work, "repo", "repo", "src")) || exists(filepath.Join(p.tm, "build")) {
		t.Error("the clean-up stopped at the hung read and left the job's files")
	}
}

func TestCleanStartHoldsOnAHungProcReadAndEnds(t *testing.T) {
	t.Parallel()
	p := newPool(t, "1")
	bin, _ := hangingProc(t)
	start := time.Now()
	_, err := p.run("job-started", "PATH="+bin+":"+os.Getenv("PATH"), "CRSP_PROC_TIMEOUT=1", "CRSP_CLEAN_MAX_WAIT=0")
	if took := time.Since(start); took > 20*time.Second {
		t.Fatalf("job-started took %s", took)
	}
	if err == nil {
		t.Fatal("a runner that cannot read /proc took a job")
	}
}

func TestSupervisorTickEndsWhenProcReadsHang(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	bin, _ := hangingProc(t)
	s.path = bin
	s.manifest("r1")
	s.reap()
	done := make(chan struct{})
	go func() {
		defer close(done)
		cmd := exec.CommandContext(t.Context(), "sh", script(t, "pool-supervisor.sh"))
		cmd.Env = append(s.env(), "CRSP_PROC_TIMEOUT=2")
		cmd.WaitDelay = 3 * time.Second
		_, _ = cmd.CombinedOutput()
	}()
	select {
	case <-done:
	case <-time.After(45 * time.Second):
		t.Fatal("the supervisor blocked on a hung /proc read")
	}
}

// No script waits on a /proc read without a bound that gives up: a plain
// `cat /proc/[0-9]*/...` and a `timeout -s KILL` around it (timeout waits for a
// child that SIGKILL cannot end) are both refused.
func TestScriptsReadProcOnlyThroughTheBound(t *testing.T) {
	t.Parallel()
	err := fs.WalkDir(FS, "persistent", func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.HasSuffix(path, ".sh") {
			return err
		}
		b, _ := FS.ReadFile(path)
		for i, line := range strings.Split(string(b), "\n") {
			l := strings.TrimSpace(line)
			if strings.HasPrefix(l, "#") {
				continue
			}
			if strings.Contains(l, "timeout -s KILL") && strings.Contains(l, "/proc") {
				t.Errorf("%s:%d waits on timeout for a /proc read: %s", path, i+1, l)
			}
			if strings.Contains(l, "cat /proc/[0-9]*") && !strings.Contains(l, "bounded") {
				t.Errorf("%s:%d reads every /proc entry without the bound: %s", path, i+1, l)
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}

// The runner starts with no background git maintenance, which would write packs
// in the workspace that the clean-up removes right after the job.
func TestSupervisorStartsRunnersWithNoBackgroundGitMaintenance(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.manifest("r1")
	s.reap()
	(&pool{t: t}).write(filepath.Join(s.state, "r1", "run.sh"), "#!/bin/sh\nenv >\"$CRSP_RUNNER_DIR/env.out\"\nsleep 30\n")
	if err := os.Chmod(filepath.Join(s.state, "r1", "run.sh"), 0o755); err != nil {
		t.Fatal(err)
	}
	s.tick()
	var env string
	tick := time.NewTicker(50 * time.Millisecond)
	defer tick.Stop()
	limit := time.NewTimer(5 * time.Second)
	defer limit.Stop()
	for env == "" {
		b, _ := os.ReadFile(filepath.Join(s.state, "r1", "env.out"))
		if env = string(b); env != "" {
			break
		}
		select {
		case <-tick.C:
		case <-limit.C:
			t.Fatal("the runner never started")
		}
	}
	for _, want := range []string{"GIT_CONFIG_KEY_0=gc.auto", "GIT_CONFIG_VALUE_0=0", "GIT_CONFIG_KEY_1=maintenance.auto", "GIT_CONFIG_KEY_2=gc.autoDetach", "GIT_CONFIG_COUNT=3"} {
		if !strings.Contains(env, want) {
			t.Errorf("the runner env lacks %s", want)
		}
	}
}
