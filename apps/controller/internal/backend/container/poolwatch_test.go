package container

import (
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// OPS104: the pool watch reads real CPU and memory from the engine's counters,
// finds a container that spins with no job, and starts one that exited.

var watchStart = time.Date(2026, 12, 12, 10, 0, 0, 0, time.UTC)

// watchRig is a started persistent pool and a clock the test moves.
type watchRig struct {
	*rig
	c   *fakeC
	now *time.Time
}

func newWatchRig(t *testing.T) *watchRig {
	t.Helper()
	clk := watchStart
	r := newRig(t, func(c *Config) { c.IDs = fixedID(64000); c.Now = func() time.Time { return clk } })
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	return &watchRig{rig: r, c: r.f.containers[PersistentPool], now: &clk}
}

func (w *watchRig) pass(t *testing.T, after time.Duration) PoolUse {
	t.Helper()
	*w.now = w.now.Add(after)
	if err := w.b.WatchPools(ctx); err != nil {
		t.Fatal(err)
	}
	use, _, _, _ := w.b.PoolUseSnapshot(*w.now)
	if len(use) != 1 {
		t.Fatalf("one pool container: %+v", use)
	}
	return use[0]
}

func TestParseStatsReadsCPUAndMemory(t *testing.T) {
	got := ParseStats("crsp-pool-a\t12.50%\t340MiB / 7.6GiB\r\ncrsp-pool-b\t0.00%\t1.5GiB / 8GiB\nbad line\ncrsp-pool-c\tNaNx\t1MiB / 2MiB\n")
	if len(got) != 2 {
		t.Fatalf("%+v", got)
	}
	a := got["crsp-pool-a"]
	if a.cpu != 12.5 || a.mem != 340<<20 || a.limit != 8160437862 {
		t.Errorf("a: %+v", a)
	}
	if b := got["crsp-pool-b"]; b.cpu != 0 || b.mem != 3<<29 {
		t.Errorf("b: %+v", b)
	}
}

func TestParseBytesUnits(t *testing.T) {
	for in, want := range map[string]int64{"0B": 0, "12kB": 12000, "5MB": 5e6, "2GiB": 2 << 30, "1.5MiB": 3 << 19, " 7 KiB": 7 << 10} {
		if got, ok := parseBytes(in); !ok || got != want {
			t.Errorf("%q: %d %v, want %d", in, got, ok, want)
		}
	}
	if _, ok := parseBytes("lots"); ok {
		t.Error("a word is not a size")
	}
}

func TestWatchReadsRealCPUAndMemoryWithoutLogs(t *testing.T) {
	w := newWatchRig(t)
	w.c.cpuPct, w.c.memUsed = 42.5, 512<<20
	u := w.pass(t, time.Minute)
	if !u.Running || u.Name != PersistentPool || u.CPUPct != 42.5 || u.MemBytes != 512<<20 {
		t.Fatalf("%+v", u)
	}
	if u.CPULimit != 4 || u.MemLimit == 0 {
		t.Errorf("the caps and the memory limit are read too: %+v", u)
	}
	if !strings.Contains(w.f.text(), "docker stats --no-stream") || strings.Contains(w.f.text(), "docker logs") {
		t.Errorf("the reading comes from the engine's counters, never the logs:\n%s", w.f.text())
	}
}

func TestSpinIsReportedAfterTheTimeWithNoJob(t *testing.T) {
	w := newWatchRig(t)
	w.c.cpuPct = 98
	if u := w.pass(t, time.Minute); u.Spinning || u.SpinFor != 0 {
		t.Fatalf("the clock only starts: %+v", u)
	}
	if u := w.pass(t, 9*time.Minute); u.Spinning || u.SpinFor != 9*time.Minute {
		t.Fatalf("9 minutes is not enough: %+v", u)
	}
	u := w.pass(t, time.Minute)
	if !u.Spinning || u.SpinFor != 10*time.Minute {
		t.Fatalf("10 minutes at high CPU with no job is a spin: %+v", u)
	}
}

func TestSpinIsNotReportedWhenAJobRunsOrCPUDrops(t *testing.T) {
	w := newWatchRig(t)
	w.c.cpuPct, w.f.workers = 99, 1
	w.pass(t, time.Minute)
	if u := w.pass(t, 30*time.Minute); u.Spinning || !u.JobRunning || u.SpinFor != 0 {
		t.Errorf("a job is a reason to use the CPU: %+v", u)
	}
	w.f.workers = 0
	w.pass(t, time.Minute)
	w.c.cpuPct = 5
	if u := w.pass(t, 8*time.Minute); u.Spinning || u.SpinFor != 0 {
		t.Errorf("a quiet moment clears the clock: %+v", u)
	}
	w.c.cpuPct = 95
	if u := w.pass(t, 9*time.Minute); u.Spinning || u.SpinFor != 0 {
		t.Errorf("the clock started again at this pass: %+v", u)
	}
}

func TestSpinLimitsComeFromTheWatchConfig(t *testing.T) {
	w := newWatchRig(t)
	w.b.SetWatchConfig(WatchConfig{SpinCPUPct: 50, SpinAfter: 2 * time.Minute, RestartCap: 3, AutoStartOn: true})
	w.c.cpuPct = 60
	w.pass(t, time.Minute)
	if u := w.pass(t, 2*time.Minute); !u.Spinning {
		t.Errorf("60%% for 2 minutes against a 50%% / 2 minute limit: %+v", u)
	}
	c := WatchConfigFromEnv(func(k string) string {
		return map[string]string{"CRSP_POOL_SPIN_CPU_PCT": "150", "CRSP_POOL_SPIN_MINUTES": "7", "CRSP_POOL_RESTART_CAP": "2", "CRSP_POOL_AUTOSTART": "off"}[k]
	})
	if c.SpinCPUPct != 150 || c.SpinAfter != 7*time.Minute || c.RestartCap != 2 || c.AutoStartOn {
		t.Errorf("%+v", c)
	}
	if d := WatchConfigFromEnv(func(string) string { return "junk" }); d != DefaultWatchConfig() {
		t.Errorf("a value that is not a number keeps the default: %+v", d)
	}
}

func TestAnExitedPoolIsStartedAgainAndRecorded(t *testing.T) {
	w := newWatchRig(t)
	w.c.running, w.c.exitCode, w.c.finished = false, 255, watchStart.Add(-time.Minute)
	u := w.pass(t, time.Minute)
	if w.c.starts != 1 {
		t.Fatalf("started %d times: %+v", w.c.starts, u)
	}
	_, ev, _, _ := w.b.PoolUseSnapshot(*w.now)
	if len(ev) != 1 || ev[0].Container != PersistentPool || ev[0].Attempt != 1 || ev[0].Outcome != AutoStartStarted || ev[0].ExitCode != 255 || !ev[0].At.Equal(*w.now) {
		t.Fatalf("the try is recorded for the audit log: %+v", ev)
	}
}

func TestAnExitJustNowIsLeftAloneForASwap(t *testing.T) {
	w := newWatchRig(t)
	w.c.running, w.c.finished = false, watchStart.Add(time.Minute-5*time.Second)
	w.pass(t, time.Minute)
	if w.c.starts != 0 {
		t.Error("a swap stops a pool and removes it a moment later; that exit is not repaired")
	}
	w.pass(t, 30*time.Second)
	if w.c.starts != 1 {
		t.Errorf("after the settle time it is started: %d", w.c.starts)
	}
}

func TestAPoolTheSwapWorksOnIsNotStarted(t *testing.T) {
	w := newWatchRig(t)
	w.c.running = false
	w.b.rec.mu.Lock()
	w.b.rec.busy = map[string]bool{PersistentPool: true}
	w.b.rec.mu.Unlock()
	w.pass(t, time.Hour)
	if w.c.starts != 0 {
		t.Error("a reconcile is in flight for this pool")
	}
}

func TestRestartBacksOffAndStopsAtTheCap(t *testing.T) {
	w := newWatchRig(t)
	w.c.running, w.c.exitCode, w.c.startErr = false, 255, "Error: cannot start the container"
	w.b.SetWatchConfig(WatchConfig{SpinCPUPct: 80, SpinAfter: time.Hour, RestartCap: 3, AutoStartOn: true})
	tries := func() int { _, ev, _, _ := w.b.PoolUseSnapshot(*w.now); return len(ev) }

	w.pass(t, time.Minute) // try 1, at once
	if tries() != 1 {
		t.Fatalf("try 1: %d", tries())
	}
	w.pass(t, 30*time.Second) // the backoff after try 1 is a minute
	if tries() != 1 {
		t.Errorf("no second try inside the backoff: %d", tries())
	}
	w.pass(t, 31*time.Second) // a minute passed
	if tries() != 2 {
		t.Fatalf("try 2: %d", tries())
	}
	w.pass(t, 90*time.Second)
	if tries() != 2 {
		t.Errorf("the second wait is two minutes: %d", tries())
	}
	w.pass(t, 31*time.Second)
	if tries() != 3 {
		t.Fatalf("try 3: %d", tries())
	}
	u := w.pass(t, time.Hour)
	if tries() != 3 || !u.GaveUp || u.Running {
		t.Errorf("the cap is 3: no fourth try, and the report says crsp gave up: tries=%d %+v", tries(), u)
	}
	_, ev, _, _ := w.b.PoolUseSnapshot(*w.now)
	if ev[2].Outcome != AutoStartFailed || !strings.Contains(ev[2].Err, "cannot start") || ev[2].Attempt != 3 {
		t.Errorf("a failed try says why: %+v", ev[2])
	}
}

func TestTriesStartAgainOnlyAfterTheContainerStaysUp(t *testing.T) {
	w := newWatchRig(t)
	w.c.running, w.c.exitCode = false, 1
	w.b.SetWatchConfig(WatchConfig{SpinCPUPct: 80, SpinAfter: time.Hour, RestartCap: 2, AutoStartOn: true})
	w.pass(t, time.Minute) // try 1 works
	w.c.running = false    // it exits again
	w.pass(t, 2*time.Minute)
	_, ev, _, _ := w.b.PoolUseSnapshot(*w.now)
	if len(ev) != 2 || ev[1].Attempt != 2 {
		t.Fatalf("a quick second exit counts as try 2: %+v", ev)
	}
	w.pass(t, time.Hour) // it is running now and stays up past the healthy time
	w.pass(t, time.Minute)
	w.c.running = false
	w.pass(t, time.Minute)
	_, ev, _, _ = w.b.PoolUseSnapshot(*w.now)
	if last := ev[len(ev)-1]; last.Attempt != 1 {
		t.Errorf("after a healthy stretch the count starts from one: %+v", last)
	}
}

func TestAutoStartCanBeTurnedOff(t *testing.T) {
	w := newWatchRig(t)
	w.c.running = false
	w.b.SetWatchConfig(WatchConfig{SpinCPUPct: 80, SpinAfter: time.Hour, RestartCap: 3, AutoStartOn: false})
	w.pass(t, time.Hour)
	if w.c.starts != 0 {
		t.Error("CRSP_POOL_AUTOSTART=off leaves the container as it is")
	}
}

func TestAnEngineThatDoesNotAnswerIsNotReadAsZero(t *testing.T) {
	w := newWatchRig(t)
	w.pass(t, time.Minute)
	w.f.psFail = "Cannot connect to the Docker daemon"
	if err := w.b.WatchPools(ctx); err == nil {
		t.Fatal("a list that cannot be read is an error, not an empty pool")
	}
	use, _, _, failed := w.b.PoolUseSnapshot(*w.now)
	if len(use) != 0 || !strings.Contains(failed, "Docker daemon") {
		t.Errorf("the report says why it is not read: %+v %q", use, failed)
	}
}

func TestDefaultPoolCPUsIsSixtyPercentAndConfigurable(t *testing.T) {
	none := func(string) string { return "" }
	env := func(v string) func(string) string {
		return func(k string) string {
			if k == "CRSP_POOL_CPUS" {
				return v
			}
			return ""
		}
	}
	for _, c := range []struct {
		cores int
		get   func(string) string
		want  float64
	}{
		{16, none, 9}, {8, none, 4}, {2, none, 1}, {1, none, 1},
		{16, env("6"), 6}, {16, env("1.5"), 1.5}, {16, env("off"), 0}, {16, env("0"), 0},
		{16, env("lots"), 9}, {16, env("-3"), 9}, {16, env("99999"), 9},
	} {
		if got := DefaultPoolCPUs(c.cores, c.get); got != c.want {
			t.Errorf("%d cores: %v, want %v", c.cores, got, c.want)
		}
	}
}

func TestTheShippedConfigCapsAPoolContainerAndAPoolSizeReplacesIt(t *testing.T) {
	if DefaultConfig().Limits.CPUs < 1 {
		t.Fatalf("the shipped default has a CPU cap: %+v", DefaultConfig().Limits)
	}
	r := newRig(t, func(c *Config) { c.Limits = Limits{CPUs: 3} })
	got := r.b.limitsFor(backend.RunnerSpec{})
	if got.CPUs != 3 {
		t.Errorf("the default cap is used when the machine sets no pool size: %+v", got)
	}
	if got := r.b.limitsFor(backend.RunnerSpec{PoolCPUs: 5}); got.CPUs != 5 {
		t.Errorf("the pool size of the machine replaces it: %+v", got)
	}
	a, err := RunArgs(PoolSpec{Owner: "o", Repo: "r", ImageTag: "crsp-pool:abc123", ImageKey: "abc123", Limits: Limits{CPUs: 3}})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(strings.Join(a, " "), "--cpus 3") {
		t.Errorf("the cap reaches docker run: %v", a)
	}
}
