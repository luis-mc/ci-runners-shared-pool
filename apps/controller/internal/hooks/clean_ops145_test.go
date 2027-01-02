package hooks_test

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerprocs"
)

// holdFake is a machine with programs that hold one folder of the job: the
// folder can be removed only when every holder in holding has ended.
type holdFake struct {
	procs   []hooks.ProcInfo
	ended   map[int64]bool
	holding map[int64]bool
}

func (f *holdFake) list() ([]hooks.ProcInfo, error) {
	var live []hooks.ProcInfo
	for _, p := range f.procs {
		if !f.ended[p.PID] {
			live = append(live, p)
		}
	}
	return live, nil
}

func (f *holdFake) end(pid int64) error { f.ended[pid] = true; return nil }

func (f *holdFake) locker(string) []runnerprocs.Holder {
	var out []runnerprocs.Holder
	for _, p := range f.procs {
		if f.holding[p.PID] && !f.ended[p.PID] {
			out = append(out, runnerprocs.Holder{PID: p.PID, Name: p.Name})
		}
	}
	return out
}

func (f *holdFake) busy() bool {
	for pid := range f.holding {
		if !f.ended[pid] {
			return true
		}
	}
	return false
}

func newHoldFake(procs []hooks.ProcInfo, holding ...int64) *holdFake {
	f := &holdFake{procs: procs, ended: map[int64]bool{}, holding: map[int64]bool{}}
	for _, pid := range holding {
		f.holding[pid] = true
	}
	return f
}

func (f *holdFake) wire(c *hooks.Cleaner, held string) {
	c.Procs, c.End, c.Locker = f.list, f.end, f.locker
	c.Remove = func(p string) error {
		if p == held && f.busy() {
			return &fs.PathError{Op: "remove", Path: p, Err: errors.New("The process cannot access the file because it is being used by another process.")}
		}
		return os.RemoveAll(p)
	}
}

// OPS145: a program the job started, whose account, program file and working
// folder all lie outside the job's folder, and whose parent has ended, held a
// file of _work open; the runner stayed not clean. The Restart Manager names it
// and the clean-up ends it between two tries, so the runner is clean again.
func TestCleanReleasesAnOrphanThatHoldsAFileOfTheJob(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	held := filepath.Join(r.tmp, "build-123")
	f := newHoldFake([]hooks.ProcInfo{
		{PID: 500, PPID: 400, Owner: "1001", Name: "crsp"},
		{PID: 400, PPID: 1, Owner: "1001", Name: "Runner.Worker"},
		{PID: 810, PPID: 9999, Owner: "S-1-5-21-77", Name: "node.exe", Path: `C:\Program Files\nodejs\node.exe`}, // parent gone
	}, 810)
	f.wire(c, held)
	res := c.Clean()
	if why := res.Unclean(); why != "" {
		t.Fatalf("still unclean: %s", why)
	}
	if !f.ended[810] || f.ended[400] || f.ended[500] {
		t.Errorf("ended = %v: only the orphan that held the file must end", f.ended)
	}
}

// OPS145: a program the job did not start (the container engine, with its
// parent alive) holds the folder: it is never ended, and the reason says so in
// plain words and says how many times crsp tried.
func TestCleanLeavesAProgramTheJobDidNotStartAndSaysSo(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	held := filepath.Join(r.tmp, "build-123")
	f := newHoldFake([]hooks.ProcInfo{
		{PID: 500, PPID: 400, Owner: "1001", Name: "crsp"},
		{PID: 700, PPID: 1, Owner: "S-1-5-21-77", Name: "Docker Desktop.exe", Path: `C:\Program Files\Docker\Docker Desktop.exe`},
		{PID: 1, PPID: 0, Owner: "S-1-5-18", Name: "System"},
		{PID: 26100, PPID: 700, Owner: "S-1-5-21-77", Name: "com.docker.backend.exe", Path: `C:\Program Files\Docker\resources\com.docker.backend.exe`},
		{PID: 900, PPID: 700, Owner: "S-1-5-21-77", Name: "helper.exe", Path: `C:\tools\helper.exe`}, // parent alive
	}, 26100, 900)
	f.wire(c, held)
	why := c.Clean().Unclean()
	if len(f.ended) != 0 {
		t.Errorf("ended %v: nothing the job did not start may end", f.ended)
	}
	for _, want := range []string{"build-123", "after 6 tries", "crsp left com.docker.backend.exe (pid 26100)", "helper.exe (pid 900)", "running because the job did not start it"} {
		if !strings.Contains(why, want) {
			t.Errorf("reason %q lacks %q", why, want)
		}
	}
}

// OPS145: the leftovers of the agent's Clean up now that hold a file, found by
// the Restart Manager, end the same way when they descend from this runner's
// Runner.Worker.
func TestCleanByAgentReleasesADescendantOfTheWorker(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	c.ByAgent = true
	c.RunnerAccount = "S-1-5-21-1001"
	held := filepath.Join(r.tmp, "build-123")
	worker := filepath.Join(r.folder, "bin", "Runner.Worker.exe")
	f := newHoldFake([]hooks.ProcInfo{
		{PID: 300, PPID: 1, Owner: "S-1-5-21-1001", Name: "Runner.Worker.exe", Path: worker},
		{PID: 310, PPID: 300, Owner: "S-1-5-21-5", Name: "cmd.exe", Path: `C:\Windows\System32\cmd.exe`},
		{PID: 320, PPID: 310, Owner: "S-1-5-21-5", Name: "node.exe", Path: `C:\Program Files\nodejs\node.exe`},
		{PID: 330, PPID: 1, Owner: "S-1-5-21-5", Name: "chrome.exe", Path: `C:\Program Files\Chrome\chrome.exe`}, // the owner's, parent alive
	}, 320)
	f.procs = append(f.procs, hooks.ProcInfo{PID: 1, PPID: 0, Owner: "S-1-5-18", Name: "System"})
	f.wire(c, held)
	if why := c.Clean().Unclean(); why != "" {
		t.Fatalf("still unclean: %s", why)
	}
	if !f.ended[320] || f.ended[330] {
		t.Errorf("ended = %v", f.ended)
	}
}
