package container

import (
	"context"
	"errors"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobneed"
	"github.com/luis-mc/ci-runners-shared-pool/images"
)

// budgetRig is a rig with a clock the test moves, a CPU budget and an 8 GB, 4 CPU share.
func budgetRig(t *testing.T, free *int64) (*rig, *time.Time) {
	t.Helper()
	clock := time.Date(2026, 12, 30, 10, 0, 0, 0, time.UTC)
	r := newRig(t, func(c *Config) {
		c.Assets, c.BuildRoot, c.CPUBudget = images.FS, t.TempDir(), 8
		c.Now = func() time.Time { return clock }
		c.DiskFree = func(context.Context) (int64, error) { return *free, nil }
	})
	r.f.infoOut = "[name=apparmor]"
	return r, &clock
}

func memOf(c *fakeC) int {
	for i, x := range c.args {
		if x == "--memory" {
			n, _ := strconv.Atoi(strings.TrimSuffix(c.args[i+1], "m"))
			return n
		}
	}
	return 0
}

func totalMem(f *fakeDocker) int {
	sum := 0
	for _, c := range f.containers {
		sum += memOf(c)
	}
	return sum
}

func startPair(r *rig, name string) error {
	_, err := r.b.Start(context.Background(), dockerSpec(r, name), backend.StartConfig{JITConfig: jitSecret})
	return err
}

// R5.234: the pair is one holder of the share. The sum of the limits of the pools and the pairs never
// passes the share, and the pool that existed is lowered to make room.
func TestPairAndPoolShareStayInsideTheShare(t *testing.T) {
	free := int64(100 * 1024)
	r, _ := budgetRig(t, &free)
	r.start("plain-1", "demo", r.image())
	if got := totalMem(r.f); got != 8192 {
		t.Fatalf("pool alone = %d", got)
	}
	if err := startPair(r, "crsp-job-6-1"); err != nil {
		t.Fatal(err)
	}
	if got := totalMem(r.f); got > 8192 {
		t.Fatalf("the sum of limits is %d MB, over the share of 8192", got)
	}
	job, daemon := r.f.containers[DockerJobName("crsp-job-6-1")], r.f.containers[DockerDaemonName("crsp-job-6-1")]
	if memOf(job) < JobMinMB || memOf(daemon) < DaemonMinMB || memOf(job)+memOf(daemon) != 4096 {
		t.Errorf("job %d MB, daemon %d MB: want a 4096 MB part, job >= 2048, daemon >= 1024", memOf(job), memOf(daemon))
	}
	// Both containers carry the same CPU set, and the pool has another.
	cs := func(c *fakeC) string {
		for i, x := range c.args {
			if x == "--cpuset-cpus" {
				return c.args[i+1]
			}
		}
		return ""
	}
	if cs(job) == "" || cs(job) != cs(daemon) || cs(job) == cs(r.pool("demo")) {
		t.Errorf("cpusets: job %q daemon %q pool %q", cs(job), cs(daemon), cs(r.pool("demo")))
	}
}

// An idle pool that cannot be lowered is removed to make room; a pool with a job waits, and after 5
// minutes it takes no new runner until the pair has started.
func TestIdlePoolIsRemovedBusyPoolWaitsThenDrains(t *testing.T) {
	free := int64(100 * 1024)
	r, clock := budgetRig(t, &free)
	h := r.start("plain-1", "demo", r.image())
	_ = r.b.CleanUp(context.Background(), h) // the job ended: the pool is idle
	r.f.noUpdate = true
	if err := startPair(r, "crsp-job-7-1"); err != nil {
		t.Fatalf("an idle pool should give way: %v", err)
	}
	if r.pool("demo") != nil {
		t.Error("the idle pool container was not removed")
	}

	r2, clock2 := budgetRig(t, &free)
	h2 := r2.start("plain-1", "demo", r2.image())
	r2.f.noUpdate, r2.f.workers = true, 1 // a job runs in the pool
	err := startPair(r2, "crsp-job-7-2")
	if reason, ok := backend.WaitReason(errString(err)); !ok || !strings.Contains(reason, "pool share") {
		t.Fatalf("err = %v, want a wait", err)
	}
	if r2.pool("demo") == nil {
		t.Fatal("a pool with a job was removed")
	}
	if r2.b.draining[PoolName("luis-mc", "demo")] {
		t.Fatal("drained too early")
	}
	*clock2 = clock2.Add(PairDrainAfter + time.Second)
	if err := startPair(r2, "crsp-job-7-2"); err == nil || !strings.Contains(err.Error(), "take no new runner") {
		t.Fatalf("err = %v, want the drain note", err)
	}
	if _, err := r2.b.Start(context.Background(), r2.spec("plain-3", "demo", r2.image()), backend.StartConfig{JITConfig: jitSecret}); !errors.Is(err, ErrDraining) {
		t.Fatalf("the blocking pool still takes runners: %v", err)
	}
	// The job ends: the pool works, the pair starts, and the pool takes runners again.
	r2.f.workers = 0
	if err := r2.b.CleanUp(context.Background(), h2); err != nil {
		t.Fatal(err)
	}
	if err := startPair(r2, "crsp-job-7-2"); err != nil {
		t.Fatalf("pair did not start once the pool was idle: %v", err)
	}
	_ = clock
}

func errString(err error) string {
	if err == nil {
		return ""
	}
	return err.Error()
}

// A waiting pair that goes away (the job was cancelled) does not drain the pool for ever.
func TestStaleDrainIsReleased(t *testing.T) {
	free := int64(100 * 1024)
	r, clock := budgetRig(t, &free)
	r.start("plain-1", "demo", r.image())
	r.f.noUpdate, r.f.workers = true, 1
	_ = startPair(r, "crsp-job-8-1")
	*clock = clock.Add(PairDrainAfter + time.Second)
	_ = startPair(r, "crsp-job-8-1")
	*clock = clock.Add(pairWaitStale + time.Second)
	if err := r.b.WatchPools(context.Background()); err != nil {
		t.Fatal(err)
	}
	r.f.workers = 0
	if _, err := r.b.Start(context.Background(), r.spec("plain-2", "demo", r.image()), backend.StartConfig{JITConfig: jitSecret}); err != nil {
		t.Fatalf("the pool is still drained: %v", err)
	}
}

// A pool share under 3 GB gives no pair.
func TestSmallShareGivesNoPair(t *testing.T) {
	free := int64(100 * 1024)
	r, _ := budgetRig(t, &free)
	r.b.cfg.Limits = Limits{MemoryMB: 2900, CPUs: 2}
	err := startPair(r, "crsp-job-9-1")
	if !errors.Is(err, ErrPairTooSmall) {
		t.Fatalf("err = %v", err)
	}
	if len(r.f.containers) != 0 {
		t.Error("containers were made")
	}
}

// Disk: no start under 10 GB free; under 5 GB free the pair whose job is stopped is removed, and the
// watch alone removes no pair for the disk (CRSP967).
func TestDiskRulesOfAPair(t *testing.T) {
	free := int64(9 * 1024)
	r, _ := budgetRig(t, &free)
	err := startPair(r, "crsp-job-10-1")
	if !IsDiskLow(err) {
		t.Fatalf("err = %v, want a low disk refusal", err)
	}
	free = 50 * 1024
	if err := startPair(r, "crsp-job-10-1"); err != nil {
		t.Fatal(err)
	}
	r.f.workers = 1
	free = 4 * 1024
	if removed, err := r.b.WatchPairs(context.Background()); err != nil || len(removed) != 0 {
		t.Fatalf("removed = %v, %v", removed, err)
	}
	r.b.GuardDisk(context.Background())
	if len(r.f.stops) != 1 || !strings.Contains(r.f.stops[0], "was almost full") {
		t.Fatalf("stops = %v", r.f.stops)
	}
	if len(r.f.containers) != 0 || len(r.f.liveVolumes) != 0 {
		t.Errorf("left behind: %v %v", r.f.containers, r.f.liveVolumes)
	}
}

// The watch removes a pair with no runner after 5 minutes, a stopped pair and a half-made one at once,
// never starts a pair again, and leaves a pair whose start has not ended.
func TestWatchSweepsPairs(t *testing.T) {
	free := int64(100 * 1024)
	r, clock := budgetRig(t, &free)
	ctx := context.Background()
	if err := startPair(r, "crsp-job-11-1"); err != nil {
		t.Fatal(err)
	}
	k := "crsp-job-11-1"
	r.f.noListener = map[string]bool{DockerJobName(k): true}
	if removed, _ := r.b.WatchPairs(ctx); len(removed) != 0 {
		t.Fatalf("removed too early: %v", removed)
	}
	*clock = clock.Add(PairIdleGrace - time.Second)
	if removed, _ := r.b.WatchPairs(ctx); len(removed) != 0 {
		t.Fatalf("removed before 5 minutes: %v", removed)
	}
	*clock = clock.Add(2 * time.Second)
	if removed, _ := r.b.WatchPairs(ctx); len(removed) != 1 {
		t.Fatalf("not removed after 5 minutes")
	}
	if len(r.f.containers) != 0 {
		t.Fatalf("left behind: %v", r.f.containers)
	}

	// A pair stopped by a restart, and a half-made one.
	if err := startPair(r, "crsp-job-11-2"); err != nil {
		t.Fatal(err)
	}
	r.f.containers[DockerJobName("crsp-job-11-2")].running = false
	delete(r.f.containers, DockerDaemonName("crsp-job-11-2"))
	r.f.containers["crsp-job-half"] = &fakeC{running: true, pair: "half", files: map[string]string{}}
	r.b.pairs.markStarting("starting", true)
	r.f.containers["crsp-job-starting"] = &fakeC{running: true, pair: "starting", files: map[string]string{}}
	removed, _ := r.b.WatchPairs(ctx)
	if len(removed) != 2 || removed["crsp-job-11-2"] == "" || removed["half"] == "" {
		t.Fatalf("removed = %v", removed)
	}
	if r.f.containers["crsp-job-starting"] == nil {
		t.Fatal("a pair that is starting was removed")
	}
	// The pool watch never starts a pair container that exited.
	r.f.containers["crsp-job-starting"].running = false
	if err := r.b.WatchPools(ctx); err != nil {
		t.Fatal(err)
	}
	if r.f.containers["crsp-job-starting"].starts != 0 {
		t.Fatal("the pool watch started a pair container")
	}
}

// After the agent restarts, the first watch pass adopts the CPUs of the pairs that live, so the next
// pair never gets a CPU a live one holds.
func TestPairsAreAdoptedAfterARestart(t *testing.T) {
	free := int64(100 * 1024)
	r, _ := budgetRig(t, &free)
	r.b.cfg.Limits = Limits{MemoryMB: 16384, CPUs: 2}
	if err := startPair(r, "crsp-job-12-1"); err != nil {
		t.Fatal(err)
	}
	first := r.f.containers[DockerJobName("crsp-job-12-1")]
	before := r.b.cpus.Held(DockerJobName("crsp-job-12-1"))
	if before == "" {
		t.Fatal("no cpuset held")
	}
	// A new backend on the same engine: it knows nothing.
	b2 := New(r.b.d, r.f, r.b.cfg)
	if b2.cpus.Held(DockerJobName("crsp-job-12-1")) != "" {
		t.Fatal("a new backend holds CPUs")
	}
	// The fake keeps the run arguments; give inspect the set the way the engine does.
	_ = first
	if err := b2.WatchPools(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got := b2.cpus.Held(DockerJobName("crsp-job-12-1")); got != before {
		t.Fatalf("adopted %q, want %q", got, before)
	}
	r.b = b2
	if err := startPair(r, "crsp-job-12-2"); err != nil {
		t.Fatal(err)
	}
	if b2.cpus.Held(DockerJobName("crsp-job-12-2")) == before {
		t.Error("two pairs hold the same CPUs")
	}
}

func TestDockerJobNeedStaysUnusedForPlainJobs(t *testing.T) {
	if WantsDockerPair(backend.RunnerSpec{}) || WantsDockerPair(backend.RunnerSpec{Need: &jobneed.Need{}}) {
		t.Fatal("a job without a Docker need wants a pair")
	}
}
