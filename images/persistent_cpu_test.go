//go:build linux

package images

import (
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

// OPS111: an idle listener that keeps a CPU core busy is started again, and
// docker stop waits for every listener. These tests run the scripts the way
// the container runs them, in folders of the test, without Docker. They wait on
// conditions with a ticker, never on a fixed time.

// spinEnv makes the CPU bar short: a one-second window at half a core.
var spinEnv = []string{"CRSP_SPIN_WINDOW=1", "CRSP_SPIN_PCT=50", "CRSP_KILL_AFTER=0"}

// until polls cond every 100 ms until it holds or d is over.
func until(d time.Duration, cond func() bool) bool {
	tk := time.NewTicker(100 * time.Millisecond)
	defer tk.Stop()
	end := time.NewTimer(d)
	defer end.Stop()
	for {
		if cond() {
			return true
		}
		select {
		case <-tk.C:
		case <-end.C:
			return cond()
		}
	}
}

// runner adds runner name with a run.sh body and a connected listener log
// written after its start.
func (s *sup) runner(name, body string) {
	s.t.Helper()
	p := &pool{t: s.t}
	p.write(s.file("runners.d/"+name+".env"), "")
	p.write(s.file(name+"/run.sh"), "#!/bin/sh\n: >\"$CRSP_RUNNER_DIR/started\"\n"+body)
	if err := os.Chmod(s.file(name+"/run.sh"), 0o755); err != nil {
		s.t.Fatal(err)
	}
}

// connect writes a listener log of runner name that says it reached GitHub,
// newer than any start.
func (s *sup) connect(name string) {
	s.t.Helper()
	log := s.file(name + "/_diag/Runner_20261211-100000-utc.log")
	(&pool{t: s.t}).write(log, "Listening for Jobs\n")
	future := time.Now().Add(time.Hour)
	if err := os.Chtimes(log, future, future); err != nil {
		s.t.Fatal(err)
	}
}

func (s *sup) pidFile(name string) int {
	b, err := os.ReadFile(filepath.Join(s.rn, name+".pid"))
	if err != nil {
		return 0
	}
	n, _ := strconv.Atoi(strings.TrimSpace(string(b)))
	return n
}

func (s *sup) list() string {
	s.t.Helper()
	l := exec.CommandContext(s.t.Context(), "sh", script(s.t, "list.sh"))
	l.Env = s.env()
	l.WaitDelay = 3 * time.Second
	out, err := l.CombinedOutput()
	if err != nil {
		s.t.Fatalf("list.sh: %v %s", err, out)
	}
	return string(out)
}

// spinner is a listener that keeps a core busy.
const spinner = "while :; do :; done\n"

// quiet is a listener that waits for work.
const quiet = "while :; do sleep 1; done\n"

func TestSupervisorRestartsAnIdleListenerThatKeepsACoreBusy(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	s.runner("r1", spinner)
	s.tick()
	old := s.pidFile("r1")
	if old == 0 {
		t.Fatal("the listener should run")
	}
	s.connect("r1")
	var out string
	if !until(8*time.Second, func() bool {
		out += s.tickWith(spinEnv...)
		return strings.Contains(out, "keeps a CPU core busy")
	}) {
		t.Fatalf("an idle listener that keeps a core busy is started again: %s", out)
	}
	b, err := os.ReadFile(s.file("runners.d/r1.note"))
	if err != nil || !strings.Contains(string(b), "kept a CPU core busy") || !strings.Contains(string(b), "busiest threads: ") {
		t.Fatalf("the restart note says what the threads did: %q %v", b, err)
	}
	if !until(5*time.Second, func() bool { return gone(old) }) {
		t.Fatal("the spinning listener is still running")
	}
	// started again once the old session is gone
	if !until(5*time.Second, func() bool {
		s.tickWith(spinEnv...)
		p := s.pidFile("r1")
		return p != 0 && p != old && !gone(p)
	}) {
		t.Fatal("the runner was not started again")
	}
	if got := s.list(); !strings.HasPrefix(got, "r1|1|||its listener kept a CPU core busy") {
		t.Fatalf("list.sh reports the note: %q", got)
	}
}

func TestSupervisorLeavesABusyListenerThatRunsAJob(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	s.runner("r1", spinner)
	(&pool{t: t}).write(s.file("busy/r1"), "job")
	s.tick()
	pid := s.pidFile("r1")
	s.connect("r1")
	var out string
	// past the window with a job: never ended
	if until(2500*time.Millisecond, func() bool {
		out += s.tickWith(spinEnv...)
		return strings.Contains(out, "keeps a CPU core busy") || gone(pid)
	}) {
		t.Fatalf("a listener that runs a job is left alone: %s", out)
	}
	// the job ends and the core stays busy: now it is started again
	if err := os.Remove(s.file("busy/r1")); err != nil {
		t.Fatal(err)
	}
	if !until(8*time.Second, func() bool {
		out += s.tickWith(spinEnv...)
		return strings.Contains(out, "keeps a CPU core busy")
	}) {
		t.Fatalf("once idle, the spinning listener is started again: %s", out)
	}
}

func TestSupervisorLeavesAQuietListener(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	s.runner("r1", quiet)
	s.runner("r2", spinner)
	s.tick()
	quietPid := s.pidFile("r1")
	s.connect("r1")
	s.connect("r2")
	var out string
	if !until(8*time.Second, func() bool {
		out += s.tickWith(spinEnv...)
		return strings.Contains(out, "runner r2: its listener keeps a CPU core busy")
	}) {
		t.Fatalf("the spinning neighbour is started again: %s", out)
	}
	if strings.Contains(out, "runner r1: its listener keeps") || gone(quietPid) || exists(s.file("runners.d/r1.note")) {
		t.Fatalf("a quiet listener is left alone: %s", out)
	}
}

func TestListDropsARestartNoteAfterADay(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	note := s.file("runners.d/r1.note")
	p := &pool{t: t}
	p.write(note, strconv.FormatInt(time.Now().Unix(), 10)+"\nits listener kept a CPU core busy for 5 minutes with no job\n")
	if got := s.list(); !strings.HasPrefix(got, "r1|0|||its listener kept a CPU core busy for 5 minutes") {
		t.Fatalf("a fresh note is listed: %q", got)
	}
	p.write(note, strconv.FormatInt(time.Now().Add(-25*time.Hour).Unix(), 10)+"\nits listener kept a CPU core busy\n")
	if got := s.list(); got != "r1|0|\n" {
		t.Fatalf("a note older than a day is not listed: %q", got)
	}
	s.reap()
	s.tick()
	// the runner the tick started has written its marker: nothing writes during the clean-up
	until(5*time.Second, func() bool { return exists(s.file("r1/started")) })
	if exists(note) {
		t.Error("the supervisor drops a note older than a day")
	}
}

func TestSupervisorStopWaitsForEveryListener(t *testing.T) {
	t.Parallel()
	s := newSup(t)
	s.reap()
	// two listeners that ignore TERM, one of them spinning
	s.runner("r1", "trap '' TERM\n"+quiet)
	s.runner("r2", "trap '' TERM\n"+spinner)
	cmd := exec.CommandContext(t.Context(), "sh", script(t, "pool-supervisor.sh"))
	env := []string{}
	for _, e := range s.env() {
		if !strings.HasPrefix(e, "CRSP_SUPERVISOR_ONCE=") {
			env = append(env, e)
		}
	}
	cmd.Env = append(env, "CRSP_SUPERVISOR_TICK=1", "CRSP_STOP_KILL_AFTER=1")
	cmd.WaitDelay = 3 * time.Second
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	done := make(chan error, 1)
	go func() { done <- cmd.Wait() }()
	var pids []int
	if !until(5*time.Second, func() bool {
		pids = []int{s.pidFile("r1"), s.pidFile("r2")}
		return pids[0] != 0 && pids[1] != 0 && !gone(pids[0]) && !gone(pids[1]) &&
			exists(s.file("r1/started")) && exists(s.file("r2/started"))
	}) {
		t.Fatal("both listeners should run")
	}
	if err := cmd.Process.Signal(syscall.SIGTERM); err != nil {
		t.Fatal(err)
	}
	select {
	case err := <-done:
		if err != nil {
			t.Logf("the supervisor ended with %v", err)
		}
	case <-time.After(8 * time.Second):
		t.Fatal("the supervisor did not exit within the stop grace")
	}
	for _, p := range pids {
		if !gone(p) {
			t.Errorf("listener %d outlived the supervisor's stop", p)
		}
	}
}
