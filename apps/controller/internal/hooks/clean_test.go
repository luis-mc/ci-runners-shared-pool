package hooks_test

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hygiene"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler/slots"
)

// runner is a fake runner folder with a job's leftovers (runners R5.91).
type runner struct {
	t              *testing.T
	folder, work   string
	workspace      string
	tmp, sharedTmp string
	env            map[string]string
}

func mk(t *testing.T, paths ...string) {
	t.Helper()
	for _, p := range paths {
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte("x"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
}

func exists(p string) bool { _, err := os.Lstat(p); return err == nil }

func newRunner(t *testing.T, keep bool) *runner {
	t.Helper()
	root := t.TempDir()
	r := &runner{t: t, folder: filepath.Join(root, "runner"), tmp: filepath.Join(root, "tmp-runner"), sharedTmp: filepath.Join(root, "shared-tmp")}
	r.work = filepath.Join(r.folder, "_work")
	r.workspace = filepath.Join(r.work, "repo", "repo")
	mk(t,
		filepath.Join(r.workspace, "src", "main.go"),
		filepath.Join(r.work, "_temp", "script.sh"),
		filepath.Join(r.work, "_temp", "_runner_file_commands", "save_state"),
		filepath.Join(r.work, "_actions", "actions", "checkout", "action.yml"),
		filepath.Join(r.work, "_tool", "node", "22", "bin"),
		filepath.Join(r.tmp, "build-123", "a.o"),
		filepath.Join(r.sharedTmp, "mine-1"),
		filepath.Join(r.sharedTmp, "other-1"),
		filepath.Join(r.folder, "cache", "tools", "node", "bin"),
		filepath.Join(r.folder, "cache", "npm", "_cacache", "x"),
		filepath.Join(r.folder, "cache", "go", "mod", "m"),
	)
	if err := hygiene.WriteKeep(osw{}, r.folder, keep); err != nil {
		t.Fatal(err)
	}
	r.env = map[string]string{
		hygiene.EnvRunnerDir: r.folder, "GITHUB_WORKSPACE": r.workspace, "TMPDIR": r.tmp, "RUNNER_TEMP": filepath.Join(r.work, "_temp"),
	}
	return r
}

type osw struct{}

func (osw) WriteFile(p string, d []byte, m fs.FileMode) error { return os.WriteFile(p, d, m) }

func (r *runner) cleaner(phase string) *hooks.Cleaner {
	return &hooks.Cleaner{
		Getenv: func(k string) string { return r.env[k] }, Phase: phase, Self: "1001", Pid: 500,
		Owner: func(fi fs.FileInfo) string {
			if strings.HasPrefix(fi.Name(), "other") {
				return "2002"
			}
			return "1001"
		},
		Shared: []string{r.sharedTmp},
		Sleep:  func(time.Duration) {},
	}
}

func TestCleanAlwaysRemovesTemporaryFilesWhateverTheDependencySetting(t *testing.T) {
	for _, keep := range []bool{true, false} {
		for _, phase := range []string{hooks.PhaseCompleted, hooks.PhaseStarted} {
			r := newRunner(t, keep)
			res := r.cleaner(phase).Clean()
			if why := res.Unclean(); why != "" {
				t.Fatalf("keep=%v %s: unclean: %s", keep, phase, why)
			}
			if exists(filepath.Join(r.workspace, "src")) {
				t.Errorf("keep=%v %s: the workspace was not emptied", keep, phase)
			}
			if exists(filepath.Join(r.work, "_temp", "script.sh")) {
				t.Errorf("keep=%v %s: RUNNER_TEMP kept a file", keep, phase)
			}
			if exists(filepath.Join(r.tmp, "build-123")) {
				t.Errorf("keep=%v %s: TMPDIR kept a folder", keep, phase)
			}
			if exists(filepath.Join(r.sharedTmp, "mine-1")) {
				t.Errorf("keep=%v %s: /tmp entry of the runner user stays", keep, phase)
			}
			if !exists(filepath.Join(r.sharedTmp, "other-1")) {
				t.Errorf("keep=%v %s: an entry of another user was removed", keep, phase)
			}
			if !exists(r.work) || !exists(filepath.Join(r.work, "_temp")) {
				t.Errorf("keep=%v %s: _work or _temp itself was removed", keep, phase)
			}
		}
	}
}

func TestCleanDependenciesAreKeptOnlyWhenTheSettingIsOn(t *testing.T) {
	on := newRunner(t, true)
	if why := on.cleaner(hooks.PhaseCompleted).Clean().Unclean(); why != "" {
		t.Fatal(why)
	}
	for _, p := range []string{"cache/tools/node/bin", "cache/npm/_cacache/x", "cache/go/mod/m", "_work/_actions/actions/checkout/action.yml", "_work/_tool/node/22/bin"} {
		if !exists(filepath.Join(on.folder, filepath.FromSlash(p))) {
			t.Errorf("keep on: %s was removed", p)
		}
	}
	off := newRunner(t, false)
	if why := off.cleaner(hooks.PhaseCompleted).Clean().Unclean(); why != "" {
		t.Fatal(why)
	}
	for _, p := range []string{"cache/tools/node", "cache/npm/_cacache", "cache/go/mod", "_work/_actions/actions", "_work/_tool/node"} {
		if exists(filepath.Join(off.folder, filepath.FromSlash(p))) {
			t.Errorf("keep off: %s stays", p)
		}
	}
	if !exists(filepath.Join(off.folder, "cache")) {
		t.Error("keep off: the dependency folder itself must stay")
	}
}

func TestCleanBeforeTheNextJobSpareTheFilesTheRunnerMadeForIt(t *testing.T) {
	r := newRunner(t, true)
	if why := r.cleaner(hooks.PhaseStarted).Clean().Unclean(); why != "" {
		t.Fatal(why)
	}
	if !exists(filepath.Join(r.work, "_temp", "_runner_file_commands", "save_state")) {
		t.Error("the file commands of the starting job were removed")
	}
	if !exists(r.workspace) {
		t.Error("the workspace folder of the starting job must stay (emptied)")
	}
	st, err := hygiene.ReadState(osr{}, r.folder)
	if err != nil || st.Phase != hooks.PhaseStarted || st.UncleanReason != "" || st.At.IsZero() {
		t.Fatalf("state %+v %v", st, err)
	}
}

type osr struct{}

func (osr) ReadFile(p string) ([]byte, error) { return os.ReadFile(p) }

func TestCleanEndsProcessesTheJobLeftAndNothingElse(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	c.Procs = func() ([]hooks.ProcInfo, error) {
		return []hooks.ProcInfo{
			{PID: 1, PPID: 0, Owner: "0", Name: "init"},
			{PID: 100, PPID: 1, Owner: "1001", Name: "runsvc.sh"},
			{PID: 200, PPID: 100, Owner: "1001", Name: "Runner.Listener"},
			{PID: 300, PPID: 200, Owner: "1001", Name: "Runner.Worker"},
			{PID: 400, PPID: 300, Owner: "1001", Name: "sh"},
			{PID: 500, PPID: 400, Owner: "1001", Name: "crsp"},
			{PID: 600, PPID: 1, Owner: "1001", Name: "node"},          // left by the job
			{PID: 601, PPID: 600, Owner: "1001", Name: "chromium"},    // its child
			{PID: 700, PPID: 1, Owner: "2002", Name: "node"},          // another user
			{PID: 800, PPID: 1, Owner: "1001", Name: "Runner.Worker"}, // runner chain by name
		}, nil
	}
	var killed []int64
	c.End = func(pid int64) error { killed = append(killed, pid); return nil }
	res := c.Clean()
	if res.Unclean() != "" {
		t.Fatal(res.Unclean())
	}
	if len(killed) != 2 || killed[0] != 601 || killed[1] != 600 {
		t.Fatalf("killed %v, want [601 600]", killed)
	}
}

func TestCleanDoesNotSweepSharedPlacesAsRoot(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	c.Self = "0"
	c.Procs = func() ([]hooks.ProcInfo, error) { t.Fatal("processes listed as root"); return nil, nil }
	c.Clean()
	if !exists(filepath.Join(r.sharedTmp, "mine-1")) {
		t.Error("a root cleaner swept a shared folder")
	}
}

func TestCleanThatFailsIsUncleanAndNamesWhatStays(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	locked := filepath.Join(r.tmp, "build-123")
	c.Remove = func(p string) error {
		if p == locked {
			return &fs.PathError{Op: "remove", Path: p, Err: errors.New("file in use")}
		}
		return os.RemoveAll(p)
	}
	res := c.Clean()
	why := res.Unclean()
	if why == "" || !strings.Contains(why, "build-123") || !strings.Contains(why, "file in use") {
		t.Fatalf("reason %q", why)
	}
	st, _ := hygiene.ReadState(osr{}, r.folder)
	if st.UncleanReason != why {
		t.Fatalf("state %q, want %q", st.UncleanReason, why)
	}
	// the next clean-up that passes makes the runner healthy again
	c.Remove = nil
	if again := c.Clean().Unclean(); again != "" {
		t.Fatal(again)
	}
	if st, _ = hygiene.ReadState(osr{}, r.folder); st.UncleanReason != "" {
		t.Fatalf("still unclean: %q", st.UncleanReason)
	}
}

func gateCfg(clean func() hooks.CleanResult, now *time.Time) hooks.GateConfig {
	return hooks.GateConfig{
		Machine: slots.Defaults(), Gate: slots.GateSettings{PollSec: 30, MaxWaitMin: 2, OnTimeout: "fail"},
		Measure: func() load.Reading {
			return load.Reading{MemoryPct: 1, MemoryKnown: true, CPUPct: 1, CPUKnown: true}
		},
		Clean: clean, Now: func() time.Time { return *now },
		Sleep: func(_ context.Context, d time.Duration) { *now = now.Add(d) },
	}
}

func TestUncleanRunnerTakesNoJobThenGoesWhenClean(t *testing.T) {
	now := time.Date(2026, 11, 18, 10, 0, 0, 0, time.UTC)
	calls := 0
	cfg := gateCfg(func() hooks.CleanResult {
		calls++
		if calls < 3 {
			return hooks.CleanResult{Failed: []string{"/tmp/x"}}
		}
		return hooks.CleanResult{}
	}, &now)
	if code := hooks.RunGate(context.Background(), cfg); code != hooks.ExitGo {
		t.Fatalf("exit %d after %d clean-ups", code, calls)
	}
	if calls != 3 {
		t.Fatalf("the clean-up was retried %d times, want 3", calls)
	}
	// never clean: the job fails after the maximum wait and can be re-run
	now = time.Date(2026, 11, 18, 10, 0, 0, 0, time.UTC)
	cfg = gateCfg(func() hooks.CleanResult { return hooks.CleanResult{Failed: []string{"/tmp/x"}} }, &now)
	if code := hooks.RunGate(context.Background(), cfg); code != hooks.ExitTimeout {
		t.Fatalf("an unclean runner took a job (exit %d)", code)
	}
}

func TestJobDoneCleansAndReportsUnclean(t *testing.T) {
	var reported string
	code := hooks.RunJobDone(context.Background(), hooks.DoneConfig{
		KeepWork: true, // never a way to keep the temporary files
		Clean: func() hooks.CleanResult {
			return hooks.CleanResult{Failed: []string{"the process node (9), which will not end"}}
		},
		Report: func(s string) { reported = s },
	})
	if code != 0 || !strings.Contains(reported, "not clean") || !strings.Contains(reported, "node (9)") {
		t.Fatalf("code %d reported %q", code, reported)
	}
}

func TestEnabledOnlyForARunnerOfTheProduct(t *testing.T) {
	if hooks.Enabled(func(string) string { return "" }) {
		t.Error("a hook run by hand must not clean")
	}
	if !hooks.Enabled(func(k string) string {
		if k == hygiene.EnvRunnerDir {
			return "/x"
		}
		return ""
	}) {
		t.Error("a runner with CRSP_RUNNER_DIR must clean")
	}
}

// CRSP676: a file held by a process the job left is freed by ending that
// process, also when another account owns it but its program lies in the
// runner's _work folder; the removal is tried again with a growing wait.
func TestCleanEndsHolderUnderWorkAndRetries(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	held := filepath.Join(r.tmp, "build-123")
	ended := map[int64]bool{}
	other := filepath.Join(r.folder, "..", "other-runner", "bin", "node.exe")
	inWork := filepath.Join(r.work, "app", "node_modules", "bin", "tool.exe")
	c.Procs = func() ([]hooks.ProcInfo, error) {
		all := []hooks.ProcInfo{
			{PID: 400, PPID: 1, Owner: "1001", Name: "sh"},
			{PID: 500, PPID: 400, Owner: "1001", Name: "crsp"},
			{PID: 610, PPID: 1, Owner: "9999", Name: "tool.exe", Path: inWork}, // other owner, program in _work
			{PID: 620, PPID: 1, Owner: "9999", Name: "node.exe", Path: other},  // another runner's, never touched
			{PID: 630, PPID: 1, Owner: "9999", Name: "chrome.exe"},             // the owner's, never touched
		}
		var live []hooks.ProcInfo
		for _, p := range all {
			if !ended[p.PID] {
				live = append(live, p)
			}
		}
		return live, nil
	}
	c.End = func(pid int64) error { ended[pid] = true; return nil }
	var waits []time.Duration
	c.Sleep = func(d time.Duration) { waits = append(waits, d) }
	fails := 3
	c.Remove = func(p string) error {
		if p == held && fails > 0 {
			fails--
			return &fs.PathError{Op: "remove", Path: p, Err: errors.New("The process cannot access the file because it is being used by another process.")}
		}
		return os.RemoveAll(p)
	}
	res := c.Clean()
	if why := res.Unclean(); why != "" {
		t.Fatalf("still unclean: %s", why)
	}
	if !ended[610] || ended[620] || ended[630] {
		t.Errorf("ended = %v: the _work process must end, nobody else's", ended)
	}
	var grew bool
	for i := 1; i < len(waits); i++ {
		if waits[i] > waits[i-1] {
			grew = true
		}
	}
	if !grew {
		t.Errorf("waits %v must grow", waits)
	}
}

// CRSP676: when a holder will not leave, the reason names it.
func TestCleanNamesTheProcessThatHoldsTheFiles(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	held := filepath.Join(r.tmp, "build-123")
	c.Procs = func() ([]hooks.ProcInfo, error) {
		return []hooks.ProcInfo{{PID: 500, PPID: 1, Owner: "1001", Name: "crsp"}, {PID: 777, PPID: 1, Owner: "1001", Name: "node.exe"}}, nil
	}
	c.End = func(int64) error { return nil }
	c.Remove = func(p string) error {
		if p == held {
			return &fs.PathError{Op: "remove", Path: p, Err: errors.New("being used by another process")}
		}
		return os.RemoveAll(p)
	}
	var waits int
	c.Sleep = func(time.Duration) { waits++ }
	why := c.Clean().Unclean()
	if !strings.Contains(why, "build-123") || !strings.Contains(why, "held by node.exe (777)") {
		t.Fatalf("reason %q", why)
	}
	if waits < 5 {
		t.Errorf("only %d waits: the removal must be tried several times first", waits)
	}
}

// CRSP717: the agent's clean-up (ByAgent) ends what descends from this runner's
// Runner.Worker, what runs from or in its _work folder, and nothing else: not
// the agent's own account, not another runner, not the owner's processes.
func TestCleanByAgentEndsOnlyThisRunnersLeftovers(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	c.ByAgent, c.Self, c.Pid = true, "S-SYSTEM", 50
	worker := filepath.Join(r.folder, "bin", "Runner.Worker.exe")
	listener := filepath.Join(r.folder, "bin", "Runner.Listener.exe")
	otherWorker := filepath.Join(r.folder, "..", "other", "bin", "Runner.Worker.exe")
	inWork := filepath.Join(r.work, "comics-organizer", "node.exe")
	ended := map[int64]bool{}
	c.Procs = func() ([]hooks.ProcInfo, error) {
		all := []hooks.ProcInfo{
			{PID: 50, PPID: 4, Owner: "S-SYSTEM", Name: "crsp.exe"},
			{PID: 100, PPID: 4, Owner: "S-RUNNER", Name: "Runner.Listener.exe", Path: listener},
			{PID: 110, PPID: 100, Owner: "S-RUNNER", Name: "Runner.Worker.exe", Path: worker},
			{PID: 120, PPID: 110, Owner: "S-RUNNER", Name: "cmd.exe"},              // job child
			{PID: 121, PPID: 120, Owner: "S-RUNNER", Name: "npm.exe"},              // grandchild
			{PID: 130, PPID: 99, Owner: "S-RUNNER", Name: "orphan.exe"},            // runner account, parent gone
			{PID: 140, PPID: 99, Owner: "S-OTHER", Name: "tool.exe", Path: inWork}, // program in _work
			{PID: 200, PPID: 4, Owner: "S-OTHER2", Name: "Runner.Worker.exe", Path: otherWorker},
			{PID: 210, PPID: 200, Owner: "S-OTHER2", Name: "node.exe"},  // another runner's job
			{PID: 300, PPID: 4, Owner: "S-OWNER", Name: "chrome.exe"},   // the owner's
			{PID: 310, PPID: 4, Owner: "S-SYSTEM", Name: "svchost.exe"}, // the agent's account
		}
		var live []hooks.ProcInfo
		for _, p := range all {
			if !ended[p.PID] {
				live = append(live, p)
			}
		}
		return live, nil
	}
	c.End = func(pid int64) error { ended[pid] = true; return nil }
	c.Clean()
	for _, pid := range []int64{120, 121, 130, 140} {
		if !ended[pid] {
			t.Errorf("process %d must end", pid)
		}
	}
	for _, pid := range []int64{50, 100, 110, 200, 210, 300, 310} {
		if ended[pid] {
			t.Errorf("process %d must not end", pid)
		}
	}
}

// CRSP717: a leftover whose working folder is under _work is found too.
func TestCleanByAgentFindsLeftoverByWorkingFolder(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	c.ByAgent, c.Self, c.Pid = true, "0", 50
	ended := map[int64]bool{}
	c.Procs = func() ([]hooks.ProcInfo, error) {
		all := []hooks.ProcInfo{
			{PID: 50, PPID: 1, Owner: "0", Name: "crsp"},
			{PID: 700, PPID: 1, Owner: "5", Name: "node", Cwd: filepath.Join(r.work, "app")},
			{PID: 710, PPID: 1, Owner: "5", Name: "node", Cwd: "/home/owner"},
		}
		var live []hooks.ProcInfo
		for _, p := range all {
			if !ended[p.PID] {
				live = append(live, p)
			}
		}
		return live, nil
	}
	c.End = func(pid int64) error { ended[pid] = true; return nil }
	c.Clean()
	if !ended[700] || ended[710] || ended[50] {
		t.Errorf("ended = %v", ended)
	}
}
