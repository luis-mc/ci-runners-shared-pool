//go:build linux

package images

import (
	"os"
	"os/exec"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

// OPS117: an idle listener must never burn CPU for hours. A `busy` file left
// behind by a job that never completed (a stop, a crash) switched the spin check
// off for ever; the supervisor now drops a busy file no job worker backs.

// stale makes the busy file of runner name look old, as one left by a dead job.
func (s *sup) stale(name string) {
	s.t.Helper()
	(&pool{t: s.t}).write(s.file("busy/"+name), "job")
	old := time.Now().Add(-10 * time.Minute)
	if err := os.Chtimes(s.file("busy/"+name), old, old); err != nil {
		s.t.Fatal(err)
	}
}

func TestSupervisorRestartsASpinningListenerWhoseBusyFileIsStale(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	s.runner("r1", spinner)
	s.tick()
	s.connect("r1")
	s.stale("r1") // no job worker runs for it
	var out string
	if !until(8*time.Second, func() bool {
		out += s.tickWith(spinEnv...)
		return strings.Contains(out, "keeps a CPU core busy")
	}) {
		t.Fatalf("a stale busy file must not hide a spinning idle listener: %s", out)
	}
	if _, err := os.Stat(s.file("busy/r1")); err == nil {
		t.Fatal("the stale busy file was not removed")
	}
}

func TestSupervisorKeepsAFreshBusyFileAndOneWithAWorker(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	s.runner("r1", quiet)
	(&pool{t: t}).write(s.file("busy/r1"), "job")
	s.tick()
	s.tick()
	if _, err := os.Stat(s.file("busy/r1")); err != nil {
		t.Fatal("a fresh busy file (the job just started) is kept")
	}
	// an old busy file with a worker process of that runner is a real job
	s.stale("r1")
	worker := s.file("r1/bin/Runner.Worker")
	(&pool{t: t}).write(worker, "#!/bin/sh\nsleep 30\n")
	if err := os.Chmod(worker, 0o755); err != nil {
		t.Fatal(err)
	}
	cmd := exec.CommandContext(t.Context(), worker)
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = cmd.Process.Kill(); _ = cmd.Wait() })
	s.tick()
	s.tick()
	if _, err := os.Stat(s.file("busy/r1")); err != nil {
		t.Fatal("a busy file backed by a worker is a running job and is kept")
	}
}

// cpuTicks is the CPU time of process pid in clock ticks.
func cpuTicks(t *testing.T, pid int) int {
	t.Helper()
	b, err := os.ReadFile("/proc/" + strconv.Itoa(pid) + "/stat")
	if err != nil {
		t.Fatal(err)
	}
	f := strings.Fields(string(b[strings.LastIndex(string(b), ") ")+2:]))
	u, _ := strconv.Atoi(f[11])
	k, _ := strconv.Atoi(f[12])
	return u + k
}

func TestSupervisorLoopBlocksBetweenTicks(t *testing.T) {
	t.Parallel()
	// static: the main loop waits on nap (a builtin read with a limit, CRSP965), never polls
	src := string(mustRead(t, "pool-supervisor.sh"))
	loop := src[strings.LastIndex(src, "while :; do"):]
	if !strings.Contains(loop, `nap "$TICK"`) || !strings.Contains(src, `read -r -t "$1"`) {
		t.Fatalf("the supervisor loop must block on nap between ticks:\n%s", loop)
	}
	// run: an idle supervisor with no runner uses almost no CPU over a few ticks
	s := newSup(t)
	s.reap()
	if err := os.Remove(s.file("runners.d/r1.env")); err != nil {
		t.Fatal(err)
	}
	cmd := exec.CommandContext(t.Context(), "sh", script(t, "pool-supervisor.sh"))
	cmd.Env = append(s.env(), "CRSP_SUPERVISOR_TICK=1")
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = cmd.Process.Signal(syscall.SIGTERM); _ = cmd.Wait() })
	// the first tick is done once its marker exists; then sample for 3 s
	if !until(5*time.Second, func() bool { _, err := os.Stat(s.rn + "/supervisor.sum"); return err == nil }) {
		t.Fatal("the supervisor did not start")
	}
	a := cpuTicks(t, cmd.Process.Pid)
	if until(3*time.Second, func() bool { return cpuTicks(t, cmd.Process.Pid)-a > 30 }) { // a busy loop uses ~300 ticks in 3 s
		t.Fatalf("an idle supervisor used %d ticks of CPU in under 3 s", cpuTicks(t, cmd.Process.Pid)-a)
	}
}
