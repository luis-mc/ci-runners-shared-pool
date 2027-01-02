//go:build linux

package images

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

// CRSP802: the pool supervisor never lets a listener spin. These tests run the
// scripts the way the container runs them, in folders of the test, without Docker.

func (s *sup) tickWith(extra ...string) string {
	s.t.Helper()
	cmd := exec.CommandContext(s.t.Context(), "sh", script(s.t, "pool-supervisor.sh"))
	cmd.Env = append(s.env(), extra...)
	cmd.WaitDelay = 3 * time.Second // an orphan that holds the pipe never blocks the test
	out, err := cmd.CombinedOutput()
	if err != nil {
		s.t.Fatalf("%v\n%s", err, out)
	}
	return string(out)
}

func (s *sup) file(rel string) string { return filepath.Join(s.state, rel) }

func (s *sup) pidOf(name string) int {
	for _, f := range []string{name + ".pid", name + ".dying"} {
		b, err := os.ReadFile(filepath.Join(s.rn, f))
		if err != nil || len(strings.Fields(string(b))) == 0 {
			continue
		}
		if n, err := strconv.Atoi(strings.Fields(string(b))[0]); err == nil {
			return n
		}
	}
	return 0
}

// gone is true when process p has ended (a zombie counts as ended).
func gone(p int) bool {
	if p == 0 || syscall.Kill(p, 0) != nil {
		return true
	}
	b, err := os.ReadFile("/proc/" + strconv.Itoa(p) + "/stat")
	if err != nil {
		return true
	}
	st := string(b)
	return strings.HasPrefix(strings.TrimSpace(st[strings.LastIndex(st, ")")+1:]), "Z")
}

// reap ends every session the test started, so no sleep outlives it.
func (s *sup) reap() {
	s.t.Cleanup(func() {
		for _, g := range []string{"*.pid", "*.dying"} {
			m, _ := filepath.Glob(filepath.Join(s.rn, g))
			for _, f := range m {
				if b, err := os.ReadFile(f); err == nil && len(strings.Fields(string(b))) > 0 {
					if p, err := strconv.Atoi(strings.Fields(string(b))[0]); err == nil && p > 1 {
						_ = syscall.Kill(-p, syscall.SIGKILL)
					}
				}
			}
		}
		// A tick leaves the listener starting in the background, so it can still
		// write under the state folder while the test's folder is removed.
		until(10*time.Second, func() bool { return os.RemoveAll(s.state) == nil })
	})
}

func (s *sup) manifest(names ...string) {
	s.t.Helper()
	(&pool{t: s.t}).write(s.file("runners.manifest"), strings.Join(names, "\n")+"\n")
}

func mustRead(t *testing.T, name string) []byte {
	t.Helper()
	b, err := FS.ReadFile("persistent/" + name)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestSupervisorStartsOnlyTheRunnersCrspLists(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	// an orphan of an older install: an entry and a folder crsp no longer knows
	p := &pool{t: t}
	p.write(s.file("runners.d/orphan.env"), "")
	p.write(s.file("orphan/run.sh"), "#!/bin/sh\n: >\"$CRSP_RUNNER_DIR/started\"\nsleep 30\n")
	if err := os.Chmod(s.file("orphan/run.sh"), 0o755); err != nil {
		t.Fatal(err)
	}
	s.manifest("r1")
	out := s.tick()
	if !strings.Contains(out, "starting runner r1") || strings.Contains(out, "starting runner orphan") {
		t.Fatalf("only the listed runner starts: %s", out)
	}
	time.Sleep(300 * time.Millisecond)
	if exists(s.file("orphan/started")) || exists(filepath.Join(s.rn, "orphan.pid")) {
		t.Fatal("an entry crsp does not list was started")
	}
}

func TestSupervisorWithNoManifestStartsEveryEntryAsBefore(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	if out := s.tick(); !strings.Contains(out, "starting runner r1") {
		t.Fatalf("no manifest, no filter: %s", out)
	}
}

func TestSupervisorEndsARunningListenerWhenCrspStopsListingIt(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	s.tick()
	pid := s.pidOf("r1")
	if pid == 0 || gone(pid) {
		t.Fatalf("the listener should run: %d", pid)
	}
	s.manifest("someone-else")
	out := s.tickWith("CRSP_KILL_AFTER=0")
	if !strings.Contains(out, "not in the list crsp wrote") {
		t.Fatalf("it says why: %s", out)
	}
	for i := 0; i < 40 && !gone(pid); i++ {
		time.Sleep(100 * time.Millisecond)
		s.tickWith("CRSP_KILL_AFTER=0")
	}
	if !gone(pid) {
		t.Fatal("the unlisted listener is still running")
	}
	if exists(filepath.Join(s.rn, "r1.pid")) {
		t.Error("an ended runner keeps no pid file")
	}
}

func TestSupervisorKillsAListenerThatIgnoresTermAndNeverLeavesItUntracked(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	(&pool{t: t}).write(s.file("r1/run.sh"), "#!/bin/sh\ntrap '' TERM\nwhile :; do sleep 1; done\n")
	if err := os.Chmod(s.file("r1/run.sh"), 0o755); err != nil {
		t.Fatal(err)
	}
	s.tick()
	pid := s.pidOf("r1")
	time.Sleep(200 * time.Millisecond)
	if err := os.Remove(s.file("runners.d/r1.env")); err != nil { // crsp removed the runner
		t.Fatal(err)
	}
	s.tickWith("CRSP_KILL_AFTER=30")
	time.Sleep(300 * time.Millisecond)
	if gone(pid) {
		t.Fatal("the test listener should ignore TERM")
	}
	if !exists(filepath.Join(s.rn, "r1.dying")) || exists(filepath.Join(s.rn, "r1.pid")) {
		t.Fatal("a listener that is still there is tracked in .dying, not forgotten")
	}
	// a later start of the same name waits for the old session
	(&pool{t: t}).write(s.file("runners.d/r1.env"), "")
	if out := s.tickWith("CRSP_KILL_AFTER=30"); strings.Contains(out, "starting runner") {
		t.Fatalf("two listeners never hold one name: %s", out)
	}
	if err := os.Remove(s.file("runners.d/r1.env")); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 40 && !gone(pid); i++ {
		time.Sleep(200 * time.Millisecond)
		s.tickWith("CRSP_KILL_AFTER=0")
	}
	if !gone(pid) {
		t.Fatal("a listener that ignores TERM was never killed")
	}
	s.tickWith("CRSP_KILL_AFTER=0")
	if exists(filepath.Join(s.rn, "r1.dying")) {
		t.Error("the tracking ends with the listener")
	}
}

func TestSupervisorEndsAListenerThatStaysAliveButNeverConnects(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	s.tick()
	pid := s.pidOf("r1")
	s.diag("Runner_20261210-071500-utc.log", "Runner connect error: 401 Unauthorized, retrying\n")
	out := s.tickWith("CRSP_CONNECT_TIMEOUT=0", "CRSP_PROBLEM_RETRY=3600", "CRSP_KILL_AFTER=0")
	if !strings.Contains(out, "no connection to GitHub") {
		t.Fatalf("the supervisor says it ended the listener: %s", out)
	}
	b, err := os.ReadFile(s.file("runners.d/r1.problem"))
	if err != nil || !strings.Contains(string(b), "could not connect to GitHub") || !strings.Contains(string(b), "Unauthorized") {
		t.Fatalf("the reason is kept for the console: %q %v", b, err)
	}
	for i := 0; i < 40 && !gone(pid); i++ {
		time.Sleep(100 * time.Millisecond)
		s.tickWith("CRSP_KILL_AFTER=0", "CRSP_PROBLEM_RETRY=3600")
	}
	if !gone(pid) {
		t.Fatal("the listener still runs")
	}
	_ = os.Remove(s.file("r1/started"))
	for i := 0; i < 3; i++ {
		s.tickWith("CRSP_KILL_AFTER=0", "CRSP_PROBLEM_RETRY=3600")
	}
	time.Sleep(200 * time.Millisecond)
	if exists(s.file("r1/started")) {
		t.Fatal("a runner with a problem is not started again before the retry time")
	}
	// the console sees it through list.sh
	l := exec.CommandContext(t.Context(), "sh", script(t, "list.sh"))
	l.Env = s.env()
	l.WaitDelay = 3 * time.Second
	got, err := l.CombinedOutput()
	if err != nil || !strings.HasPrefix(string(got), "r1|0||its listener could not connect to GitHub") {
		t.Fatalf("list.sh: %q %v", got, err)
	}
}

func TestSupervisorRetriesAfterTheProblemWaitAndClearsItOnceConnected(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	s.tick()
	s.diag("Runner_20261210-071500-utc.log", "error: no route\n")
	s.tickWith("CRSP_CONNECT_TIMEOUT=0", "CRSP_PROBLEM_RETRY=0", "CRSP_KILL_AFTER=0")
	pid := s.pidOf("r1")
	for i := 0; i < 40 && !gone(pid); i++ {
		time.Sleep(100 * time.Millisecond)
		s.tickWith("CRSP_KILL_AFTER=0", "CRSP_PROBLEM_RETRY=0")
	}
	_ = os.Remove(s.file("r1/started"))
	var started bool
	for i := 0; i < 20 && !started; i++ {
		s.tickWith("CRSP_KILL_AFTER=0", "CRSP_PROBLEM_RETRY=0")
		time.Sleep(100 * time.Millisecond)
		started = exists(s.file("r1/started"))
	}
	if !started {
		t.Fatal("after the retry wait the runner starts again")
	}
	// now it connects: a log newer than the start that says so
	log := s.file("r1/_diag/Runner_20261210-072000-utc.log")
	(&pool{t: t}).write(log, "Listening for Jobs\n")
	future := time.Now().Add(time.Hour)
	if err := os.Chtimes(log, future, future); err != nil {
		t.Fatal(err)
	}
	s.tickWith("CRSP_CONNECT_TIMEOUT=0", "CRSP_KILL_AFTER=0")
	if exists(s.file("runners.d/r1.problem")) {
		t.Error("a listener that connected has no problem")
	}
}

func TestSupervisorEndsALiveListenerWhoseRegistrationWasDeleted(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	s.tick()
	pid := s.pidOf("r1")
	s.diag("Runner_20261210-071500-utc.log", lostLog)
	out := s.tickWith("CRSP_KILL_AFTER=0")
	if !strings.Contains(out, "registration was deleted at GitHub; ending it") {
		t.Fatalf("a spinning listener with dead credentials is ended: %s", out)
	}
	if !exists(s.file("runners.d/r1.lost")) {
		t.Error("the reason is kept")
	}
	for i := 0; i < 40 && !gone(pid); i++ {
		time.Sleep(100 * time.Millisecond)
		s.tickWith("CRSP_KILL_AFTER=0")
	}
	if !gone(pid) {
		t.Fatal("the listener still runs")
	}
}

func TestRemoveRunnerEndsTheListenerThenDeletesTheFolderAndEveryMarker(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	(&pool{t: t}).write(s.file("r1/run.sh"), "#!/bin/sh\ntrap '' TERM\nwhile :; do sleep 1; done\n")
	if err := os.Chmod(s.file("r1/run.sh"), 0o755); err != nil {
		t.Fatal(err)
	}
	s.manifest("r1", "r2")
	s.tick()
	pid := s.pidOf("r1")
	time.Sleep(200 * time.Millisecond)
	for _, m := range []string{"lost", "problem", "restart", "stopped"} {
		(&pool{t: t}).write(s.file("runners.d/r1."+m), "x")
	}
	(&pool{t: t}).write(filepath.Join(s.deps, "r1", "npm", "pkg"), "x")
	rm := script(t, "remove-runner.sh")
	if err := os.WriteFile(filepath.Join(filepath.Dir(rm), "manifest.sh"), mustRead(t, "manifest.sh"), 0o755); err != nil {
		t.Fatal(err)
	}
	cmd := exec.CommandContext(t.Context(), "sh", rm, "r1")
	cmd.Env = append(s.env(), "CRSP_KILL_AFTER=1", "CRSP_REMOVE_WAIT=20")
	cmd.WaitDelay = 3 * time.Second
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("%v\n%s", err, out)
	}
	if !gone(pid) {
		t.Fatal("the listener outlived its removal")
	}
	for _, f := range []string{"r1", "runners.d/r1.env", "runners.d/r1.lost", "runners.d/r1.problem", "runners.d/r1.restart", "runners.d/r1.stopped"} {
		if exists(s.file(f)) {
			t.Errorf("%s is still there", f)
		}
	}
	if exists(filepath.Join(s.deps, "r1")) || exists(filepath.Join(s.rn, "r1.pid")) {
		t.Error("the dependency folder and the pid file go too")
	}
	if b, _ := os.ReadFile(s.file("runners.manifest")); strings.TrimSpace(string(b)) != "r2" {
		t.Errorf("only the removed name leaves the manifest: %q", b)
	}
	// removing twice is fine
	cmd2 := exec.CommandContext(t.Context(), "sh", rm, "r1")
	cmd2.Env = cmd.Env
	cmd2.WaitDelay = 3 * time.Second
	if out, err := cmd2.CombinedOutput(); err != nil {
		t.Fatalf("second remove: %v\n%s", err, out)
	}
}

func TestManifestScriptReplacesAddsDropsAndRefusesAnEmptyList(t *testing.T) {
	t.Parallel()
	if runtime.GOOS != "linux" {
		t.Skip("Linux scripts")
	}
	state := t.TempDir()
	m := script(t, "manifest.sh")
	run := func(in string, args ...string) (string, error) {
		cmd := exec.CommandContext(t.Context(), "sh", append([]string{m}, args...)...)
		cmd.Env = append(os.Environ(), "CRSP_STATE_DIR="+state)
		cmd.Stdin = strings.NewReader(in)
		out, err := cmd.CombinedOutput()
		return string(out), err
	}
	read := func() string { b, _ := os.ReadFile(filepath.Join(state, "runners.manifest")); return string(b) }
	if out, err := run("", "add", "a"); err != nil || exists(filepath.Join(state, "runners.manifest")) {
		t.Fatalf("no manifest yet: nothing to add to: %v %s", err, out)
	}
	if out, err := run("b\na\n../x\n.hidden\nb\n"); err != nil || read() != "a\nb\n" {
		t.Fatalf("replace keeps safe names once: %q %v %s", read(), err, out)
	}
	if _, err := run("", "add", "c"); err != nil || read() != "a\nb\nc\n" {
		t.Fatalf("add: %q %v", read(), err)
	}
	if _, err := run("", "drop", "b"); err != nil || read() != "a\nc\n" {
		t.Fatalf("drop: %q %v", read(), err)
	}
	if _, err := run("\n\n"); err == nil || read() != "a\nc\n" {
		t.Fatalf("an empty list is refused and the old one stays: %q %v", read(), err)
	}
	if _, err := run("", "add", "../etc"); err == nil {
		t.Fatal("an unsafe name is refused")
	}
}

func TestHelpersRunOneAtATimeAndAreBounded(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	l := script(t, "list.sh")
	call := func(extra ...string) (string, time.Duration, error) {
		start := time.Now()
		cmd := exec.CommandContext(t.Context(), "sh", l)
		cmd.Env = append(s.env(), extra...)
		cmd.WaitDelay = 3 * time.Second // the killed helper's child may still hold the pipe
		out, err := cmd.CombinedOutput()
		return string(out), time.Since(start), err
	}
	// another copy holds the lock: this one answers busy at once, it never queues
	holder := exec.CommandContext(t.Context(), "sleep", "30")
	if err := holder.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = holder.Process.Kill(); _ = holder.Wait() }()
	lock := filepath.Join(s.rn, "lock.list")
	(&pool{t: t}).write(filepath.Join(lock, "pid"), strconv.Itoa(holder.Process.Pid))
	out, d, err := call()
	var ee *exec.ExitError
	if err == nil || !errors.As(err, &ee) || ee.ExitCode() != 75 || d > 5*time.Second {
		t.Fatalf("a second copy answers busy: %v %q after %v", err, out, d)
	}
	// a lock whose holder is gone is taken over
	_ = holder.Process.Kill()
	_ = holder.Wait()
	if out, _, err := call(); err != nil {
		t.Fatalf("a stale lock is taken over: %v %q", err, out)
	}
	if exists(lock) {
		t.Error("the lock is released when the helper ends")
	}
	// a helper that hangs is killed at its bound
	fake := t.TempDir()
	(&pool{t: t}).write(filepath.Join(fake, "head"), "#!/bin/sh\nexec sleep 15\n")
	if err := os.Chmod(filepath.Join(fake, "head"), 0o755); err != nil {
		t.Fatal(err)
	}
	(&pool{t: t}).write(s.file("runners.d/r1.lost"), "gone\n")
	_ = os.Remove(s.file("runners.d/r1.env"))
	_, d, err = call("PATH="+fake+string(os.PathListSeparator)+os.Getenv("PATH"), "CRSP_HELPER_BOUND=1")
	if err == nil || d > 10*time.Second {
		t.Fatalf("a hung helper is killed at its bound: %v after %v", err, d)
	}
	if out, _, err := call(); err != nil {
		t.Fatalf("a killed helper does not block the next one: %v %q", err, out)
	}
}

func TestEveryHelperHasTheGuardAndNoPerProcessProcScan(t *testing.T) {
	t.Parallel()
	for _, n := range []string{"list.sh", "report.sh", "layer-state.sh"} {
		b := string(mustRead(t, n))
		if !strings.Contains(b, "CRSP_HELPER_GUARDED") || !strings.Contains(b, `mkdir "$GUARD_DIR"`) {
			t.Errorf("%s runs one at a time and bounded", n)
		}
	}
	for _, n := range []string{"layer-state.sh", "check-runner.sh", "pool-supervisor.sh"} {
		if strings.Contains(string(mustRead(t, n)), `for c in /proc/[0-9]*/cmdline`) {
			t.Errorf("%s reads /proc one process at a time", n)
		}
	}
}
