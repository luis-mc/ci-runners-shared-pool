package hypervvm_test

import (
	"context"
	"errors"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/fakedriver"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/vmguest"
)

func newBackend(d *fakedriver.Driver) *hypervvm.Backend {
	return &hypervvm.Backend{
		Core:  newCore(d),
		Pool:  func(context.Context) hypervvm.Pool { return pool },
		Image: func(context.Context) (string, error) { return "D:/crsp/image/win.vhdx", nil },
		Fence: func(context.Context) hypervvm.FenceSpec { return launch("x").Fence },
	}
}

func spec(id string) backend.RunnerSpec {
	return backend.RunnerSpec{ID: id, Name: "r-" + id, OS: "windows", WindowsVM: true, JobCPUs: 4, JobMemoryMB: 8192}
}

func waitGone(t *testing.T, d *fakedriver.Driver) {
	t.Helper()
	for i := 0; i < 200; i++ {
		if len(d.VMs()) == 0 && len(d.Disks()) == 0 {
			return
		}
		time.Sleep(5 * time.Millisecond) // test-cost: allow polls a goroutine that ends the VM; no event to wait on
	}
	t.Fatalf("left behind: %v %v", d.VMs(), d.Disks())
}

// CRSP894: one job, one VM; the VM and disk are gone when the job ends.
func TestBackendRunsOneJobAndCleansUp(t *testing.T) {
	d := fakedriver.New()
	release := make(chan struct{})
	var got vmguest.Job
	d.Handler = func(_ context.Context, j vmguest.Job, log func(string, string)) vmguest.Result {
		got = j
		log("info", "job started")
		<-release
		return vmguest.Result{}
	}
	b := newBackend(d)
	var mu sync.Mutex
	var logs []string
	b.Log = func(_, _, m string) { mu.Lock(); logs = append(logs, m); mu.Unlock() }
	var stages []hypervvm.Stage
	var stageRepo string
	b.Stages = func(_, repo string, s []hypervvm.Stage) { stages, stageRepo = s, repo }
	sp := spec("j1")
	sp.Pool.RepoID = "luis-mc/padevia"
	h, err := b.Start(context.Background(), sp, backend.StartConfig{JITConfig: jit})
	if err != nil {
		t.Fatal(err)
	}
	if h.Ref != "hyperv:crsp-job-j1" || len(stages) != len(hypervvm.StageOrder) {
		t.Fatalf("%+v %v", h, stages)
	}
	if stageRepo != "luis-mc/padevia" {
		t.Fatalf("the start names the repository of the job: %q", stageRepo)
	}
	if len(d.VMs()) != 1 {
		t.Fatalf("VMs %v", d.VMs())
	}
	close(release)
	waitGone(t, d)
	if got.CPUs != 4 || got.MemoryMB != 8192 || got.JITConfig != jit {
		t.Fatalf("guest job %+v", got)
	}
	if err := b.CleanUp(context.Background(), h); err != nil {
		t.Fatalf("clean up twice: %v", err)
	}
	mu.Lock()
	defer mu.Unlock()
	for _, l := range logs {
		if strings.Contains(l, jit) {
			t.Fatalf("secret in a log line: %q", l)
		}
	}
}

// R6.4: Stop ends a running job; the VM is deleted.
func TestBackendStopKillsTheJob(t *testing.T) {
	d := fakedriver.New()
	d.Handler = func(ctx context.Context, _ vmguest.Job, _ func(string, string)) vmguest.Result {
		<-ctx.Done()
		return vmguest.Result{ExitCode: 1}
	}
	b := newBackend(d)
	h, err := b.Start(context.Background(), spec("j2"), backend.StartConfig{JITConfig: jit})
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if err := b.Stop(ctx, h); err != nil {
		t.Fatal(err)
	}
	waitGone(t, d)
}

// CRSP893: a start with no admitted size, or for a runner that did not ask for a VM, is refused.
func TestBackendRefusesWithoutSizeOrAsk(t *testing.T) {
	d := fakedriver.New()
	b := newBackend(d)
	s := spec("j3")
	s.JobCPUs = 0
	if _, err := b.Start(context.Background(), s, backend.StartConfig{JITConfig: jit}); err == nil {
		t.Fatal("no size must refuse")
	}
	s = spec("j3")
	s.WindowsVM = false
	if _, err := b.Start(context.Background(), s, backend.StartConfig{JITConfig: jit}); err == nil {
		t.Fatal("no ask must refuse")
	}
	if _, err := b.Start(context.Background(), spec("j3"), backend.StartConfig{Registration: "reg"}); err == nil {
		t.Fatal("a registration token must refuse")
	}
	if len(d.VMs()) != 0 {
		t.Fatal("a VM was made")
	}
}

// CRSP894: no room yet is a wait (the job stays queued), not a failure.
func TestBackendWaitsForRoom(t *testing.T) {
	d := fakedriver.New()
	d.Free = 12 << 30
	_, err := newBackend(d).Start(context.Background(), spec("j4"), backend.StartConfig{JITConfig: jit})
	if !backend.IsWait(err) {
		t.Fatalf("want a wait, got %v", err)
	}
	if len(d.VMs()) != 0 || len(d.Disks()) != 0 {
		t.Fatal("something was made")
	}
}

type leaser struct {
	disk     *hypervvm.CacheAttach
	err      error
	released atomic.Int32
	mu       sync.Mutex
	trust    string
}

func (l *leaser) Lease(_ context.Context, _, _, trust string) (*hypervvm.CacheAttach, func(), error) {
	l.mu.Lock()
	l.trust = trust
	l.mu.Unlock()
	return l.disk, func() { l.released.Add(1) }, l.err
}

// CRSP895: the cache disk is attached, and given back when the job ends.
func TestBackendLeasesAndReleasesTheCacheDisk(t *testing.T) {
	d := fakedriver.New()
	ls := &leaser{disk: &hypervvm.CacheAttach{Path: "D:/crsp/cache/r1/lane-1/cache.vhdx"}}
	b := newBackend(d)
	b.Cache = ls
	s := spec("j5")
	s.Pool.RepoID, s.CacheTrust = "r1", "trusted"
	if _, err := b.Start(context.Background(), s, backend.StartConfig{JITConfig: jit}); err != nil {
		t.Fatal(err)
	}
	waitGone(t, d)
	for i := 0; i < 100 && ls.released.Load() == 0; i++ {
		time.Sleep(5 * time.Millisecond) // test-cost: allow polls a goroutine that ends the VM; no event to wait on
	}
	ls.mu.Lock()
	defer ls.mu.Unlock()
	if ls.released.Load() != 1 || ls.trust != "trusted" {
		t.Fatalf("released %d trust %q", ls.released.Load(), ls.trust)
	}
	var attached bool
	for _, e := range d.Events {
		if strings.HasPrefix(e, "Attach ") {
			attached = true
		}
	}
	if !attached {
		t.Fatal("cache disk not attached")
	}
}

// CRSP895: a cache problem is a cache miss, never a failed job.
func TestBackendCacheErrorIsACacheMiss(t *testing.T) {
	d := fakedriver.New()
	b := newBackend(d)
	b.Cache = &leaser{err: errors.New("lane damaged")}
	s := spec("j6")
	s.Pool.RepoID = "r1"
	if _, err := b.Start(context.Background(), s, backend.StartConfig{JITConfig: jit}); err != nil {
		t.Fatalf("a cache error failed the job: %v", err)
	}
	waitGone(t, d)
}

func TestBackendDetect(t *testing.T) {
	d := fakedriver.New()
	s, err := newBackend(d).Detect(context.Background())
	if err != nil || !s.Usable || s.Isolation != backend.IsolationVM {
		t.Fatalf("%v %+v", err, s)
	}
	d.HostInfo = &hypervvm.HostInfo{Reason: "the Hyper-V feature is off"}
	s, _ = newBackend(d).Detect(context.Background())
	if s.Usable || s.Reason == "" {
		t.Fatalf("%+v", s)
	}
}

// R5.162: the sweep at start deletes what an earlier agent left and nothing else.
func TestBackendSweepAtStart(t *testing.T) {
	d := fakedriver.New()
	old := newBackend(d)
	if _, err := old.Core.Start(context.Background(), launch("left-over")); err != nil {
		t.Fatal(err)
	}
	d.AddVM(hypervvm.VMInfo{Ref: hypervvm.VMRef{ID: "f", Name: "someone-elses"}})
	gone, err := newBackend(d).SweepAtStart(context.Background())
	if err != nil || len(gone) != 2 {
		t.Fatalf("%v %v", gone, err)
	}
	if v := d.VMs(); len(v) != 1 || v[0].Ref.Name != "someone-elses" {
		t.Fatalf("%v", v)
	}
}

func TestFenceFromAddrs(t *testing.T) {
	s, err := hypervvm.FenceFromAddrs("172.30.0.1", []uint16{8443}, []string{"192.168.1.10:8443"})
	if err != nil || len(s.Allowed) != 1 || !s.HostAddr.IsValid() {
		t.Fatalf("%v %+v", err, s)
	}
	if _, err := hypervvm.FenceFromAddrs("", nil, []string{"not-an-address"}); err == nil {
		t.Fatal("bad address accepted")
	}
}
