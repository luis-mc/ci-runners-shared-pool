package container

import (
	"context"
	"slices"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// CRSP922, owner decision D286 (runners R5.63): the runner home of a pool container is a named
// volume on disk, so a big checkout is not counted in the container's memory cap.
func TestPoolHomeIsAVolumeOutsideTheMemoryCap(t *testing.T) {
	a, err := RunArgs(PoolSpec{Owner: "luis-mc", Repo: "comics-organizer", ImageTag: "img", ImageKey: "k",
		Limits: Limits{MemoryMB: 4096, CPUs: 2}})
	if err != nil {
		t.Fatal(err)
	}
	j := strings.Join(a, " ")
	vol := PoolHomeVolume(PoolName("luis-mc", "comics-organizer"))
	if !strings.Contains(j, "--mount type=volume,src="+vol+",dst=/home/runner,volume-nocopy") {
		t.Fatalf("the home is not the volume: %s", j)
	}
	if strings.Contains(j, "--tmpfs /home/runner") {
		t.Fatalf("the home is still a tmpfs: %s", j)
	}
	if !strings.Contains(j, "--tmpfs /tmp:") { // /tmp stays in RAM
		t.Fatalf("/tmp is not a tmpfs: %s", j)
	}
	if !strings.Contains(j, "--memory 4096m --memory-swap 4096m") || !strings.Contains(j, "--read-only") {
		t.Fatalf("the memory cap or the read-only root changed: %s", j)
	}
	if n := tmpfsSumMB(a); n > 4096 {
		t.Fatalf("tmpfs sum %d MB passes the memory cap", n)
	}
	if strings.Contains(j, "type=bind") {
		t.Fatalf("a host folder is mounted: %s", j)
	}
}

func TestPersistentPoolKeepsATmpfsHome(t *testing.T) {
	a := workTmpfsArgs(false, 64010, "")
	if !slices.Contains(a, "--tmpfs") || !strings.HasPrefix(a[1], "/home/runner:") {
		t.Fatalf("%v", a)
	}
}

func TestHomeOwnerRunIsRootlessOfPowerAndNamesTheVolume(t *testing.T) {
	a := strings.Join(HomeOwnArgs("crsp-pool-o-r-123456", 64010, "img"), " ")
	for _, want := range []string{"--cap-drop ALL --cap-add CHOWN", "--network none", "--read-only", "--pids-limit 16", "--memory 64m",
		"src=crsp-home-o-r-123456,dst=/home/runner,volume-nocopy", "--entrypoint chown img 64010:64010 /home/runner", "--label crsp.job-volume=crsp-pool-o-r-123456"} {
		if !strings.Contains(a, want) {
			t.Errorf("missing %q in %s", want, a)
		}
	}
}

// A start makes the volume and gives it to the pool's uid before the container.
func TestStartMakesTheHomeVolumeBeforeThePool(t *testing.T) {
	r := newRig(t)
	r.start("job-1", "demo", r.image())
	pool := PoolName("luis-mc", "demo")
	vol := PoolHomeVolume(pool)
	if !r.f.liveVolumes[vol] {
		t.Fatalf("no volume %s: %v", vol, r.f.liveVolumes)
	}
	if len(r.f.dataOwned) != 1 || r.f.dataOwned[0] != "1001:1001" {
		t.Errorf("the volume was not given to the pool's uid: %v", r.f.dataOwned)
	}
	txt := r.f.text()
	if strings.Index(txt, "docker volume create") > strings.Index(txt, "docker run -d") {
		t.Errorf("the volume is made after the container:\n%s", txt)
	}
	// A second job of the pool makes no second volume.
	r.start("job-2", "demo", r.image())
	if r.f.count("volume create") != 1 {
		t.Errorf("volume made again:\n%s", r.f.text())
	}
}

// A pool container that cannot be made leaves no volume behind.
func TestFailedPoolCreateRemovesItsHomeVolume(t *testing.T) {
	r := newRig(t)
	img := r.image()
	r.f.failRunTag = img.ID
	_, err := r.startSpec(r.spec("job-1", "demo", img))
	if err == nil {
		t.Fatal("the start did not fail")
	}
	if len(r.f.liveVolumes) != 0 {
		t.Errorf("volumes left: %v", r.f.liveVolumes)
	}
}

// A pool container rebuilt for new settings takes its home volume with it and gets a new one.
func TestRebuiltPoolRemovesItsHomeVolume(t *testing.T) {
	r := newRig(t)
	r.start("job-1", "demo", r.image())
	pool := PoolName("luis-mc", "demo")
	r.f.containers[pool].config = "old"
	r.cleanUpAll(t)
	r.start("job-2", "demo", r.image())
	if !slices.Contains(r.f.volRemoved, PoolHomeVolume(pool)) {
		t.Errorf("the old volume was not removed: %v", r.f.volRemoved)
	}
	if !r.f.liveVolumes[PoolHomeVolume(pool)] {
		t.Errorf("no new volume")
	}
}

func (r *rig) cleanUpAll(t *testing.T) {
	t.Helper()
	for _, n := range []string{"job-1"} {
		if err := r.b.CleanUp(context.Background(), backend.Handle{Ref: PoolName("luis-mc", "demo") + ":" + n}); err != nil {
			t.Fatal(err)
		}
	}
}

// A disk with too little room holds the job with a reason the console shows; no container, no volume.
func TestLowDiskHoldsTheJobWithAReason(t *testing.T) {
	free := int64(50 << 10)
	r := newRig(t, func(c *Config) { c.DiskFree = func(context.Context) (int64, error) { return free, nil } })
	img := r.image()
	free = 3 << 10
	_, err := r.startSpec(r.spec("job-1", "demo", img))
	if err == nil || !backend.IsWait(err) {
		t.Fatalf("not held: %v", err)
	}
	if !strings.Contains(err.Error(), "the disk has 3 GB free; a job needs at least 10 GB") {
		t.Errorf("reason: %v", err)
	}
	if r.f.count("run") != 0 || len(r.f.liveVolumes) != 0 {
		t.Errorf("something was made:\n%s", r.f.text())
	}
	free = 50 << 10
	if _, err := r.startSpec(r.spec("job-1", "demo", img)); err != nil {
		t.Fatalf("a disk with room holds the job: %v", err)
	}
}

// A backend made with no way to read the disk applies no disk rule.
func TestNoDiskReaderAppliesNoRule(t *testing.T) {
	r := newRig(t, func(c *Config) { c.DiskFree = nil })
	r.start("job-1", "demo", r.image())
}

// The sweep removes work volumes no container uses, and only those.
func TestSweepRemovesLeakedWorkVolumesOnly(t *testing.T) {
	r := newRig(t)
	r.start("job-1", "demo", r.image()) // its pool keeps its volume
	live := PoolHomeVolume(PoolName("luis-mc", "demo"))
	r.f.liveVolumes["crsp-home-leaked-abc123"] = true
	r.f.volLabels = map[string]string{live: LabelJobVolume + "=x", "crsp-home-leaked-abc123": LabelJobVolume + "=crsp-pool-leaked-abc123",
		"crsp-jobhome-k1": LabelDockerJob + "=k1", "other": "x=y"}
	r.f.liveVolumes["crsp-jobhome-k1"] = true
	r.f.liveVolumes["other"] = true
	gone, err := r.b.SweepJobVolumes(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(gone, []string{"crsp-home-leaked-abc123", "crsp-jobhome-k1"}) {
		t.Errorf("removed %v", gone)
	}
	if !r.f.liveVolumes[live] || !r.f.liveVolumes["other"] {
		t.Errorf("a volume in use or not ours was removed: %v", r.f.liveVolumes)
	}
}

// The first watch pass after the agent starts runs the sweep.
func TestWatchSweepsAtStart(t *testing.T) {
	r := newRig(t)
	r.f.liveVolumes["crsp-home-leaked-abc123"] = true
	r.f.volLabels = map[string]string{"crsp-home-leaked-abc123": LabelJobVolume + "=crsp-pool-leaked-abc123"}
	if err := r.b.WatchPools(context.Background()); err != nil {
		t.Fatal(err)
	}
	if r.f.liveVolumes["crsp-home-leaked-abc123"] {
		t.Errorf("the leaked volume is still there")
	}
}
