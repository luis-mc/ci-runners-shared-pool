package container

import (
	"context"
	"errors"
	"io/fs"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// CRSP966 to CRSP968 (runners R5.26, R5.63, R5.83): the work area of a pool container.

type diskRig struct {
	*rig
	free  int64
	clock time.Time
	img   backend.ImageRef
	pool  string
}

func newDiskRig(t *testing.T, mod ...func(*Config)) *diskRig {
	t.Helper()
	d := &diskRig{free: 500 << 10, clock: time.Date(2027, 1, 2, 10, 0, 0, 0, time.UTC), pool: PoolName("luis-mc", "demo")}
	d.rig = newRig(t, append([]func(*Config){func(c *Config) {
		c.DiskFree = func(context.Context) (int64, error) { return d.free, nil }
		c.Now = func() time.Time { return d.clock }
		c.MachineName = "GameRoomPC"
	}}, mod...)...)
	d.img = d.image()
	d.f.homeKB, d.f.jobKB = map[string]int64{}, map[string]int64{}
	return d
}

func (d *diskRig) begin(name, repo string) (backend.Handle, error) {
	return d.startSpec(d.spec(name, repo, d.img))
}

func (d *diskRig) done(name string) error {
	return d.b.CleanUp(context.Background(), backend.Handle{Ref: d.pool + ":" + name})
}

func waitText(t *testing.T, err error, want string) {
	t.Helper()
	if !backend.IsWait(err) || !strings.Contains(err.Error(), want) {
		t.Fatalf("want a wait with %q, got %v", want, err)
	}
}

func TestEachRunnerGetsItsOwnHome(t *testing.T) {
	d := newDiskRig(t)
	d.start("job-1", "demo", d.img)
	d.start("job-2", "demo", d.img)
	for _, n := range []string{"job-1", "job-2"} {
		if !strings.Contains(d.f.text(), "-e HOME=/home/runner/jobs/"+n+"/home ") {
			t.Errorf("%s has no HOME of its own:\n%s", n, d.f.text())
		}
	}
}

// The home is emptied when the last runner goes, not while another one is there.
func TestHomeIsEmptiedAfterTheLastJobOnly(t *testing.T) {
	d := newDiskRig(t)
	d.start("job-1", "demo", d.img)
	d.start("job-2", "demo", d.img)
	d.pool0().files["/home/runner/.cache/x"] = "left"
	if err := d.done("job-1"); err != nil {
		t.Fatal(err)
	}
	if len(d.f.wipes) != 0 {
		t.Fatalf("emptied under a job: %v", d.f.wipes)
	}
	if err := d.done("job-2"); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(d.f.wipes, []string{d.pool}) {
		t.Fatalf("wipes = %v", d.f.wipes)
	}
	if len(d.pool0().files) != 0 {
		t.Errorf("left: %v", d.pool0().files)
	}
}

func (d *diskRig) pool0() *fakeC { return d.f.containers[d.pool] }

func TestTenJobsInARowLeaveTheHomeFlat(t *testing.T) {
	d := newDiskRig(t)
	for i := range 10 {
		name := "job-" + string(rune('a'+i))
		d.start(name, "demo", d.img)
		for _, p := range []string{"/home/runner/.cache/f", "/home/runner/.npm/f", "/tmp/f", jobDir(name) + "/home/.nuget/f"} {
			d.pool0().files[p] = "200MB"
		}
		d.f.homeKB[d.pool] = 800 << 10
		if err := d.done(name); err != nil {
			t.Fatal(err)
		}
		if len(d.pool0().files) != 0 || d.f.homeKB[d.pool] != 0 {
			t.Fatalf("after job %d: %v", i+1, d.pool0().files)
		}
	}
}

// A wipe that fails, and a stopped container, remove the container and its volume.
func TestCleanUpNeverReportsWhatDidNotHappen(t *testing.T) {
	for _, mode := range []string{"wipe fails", "stopped", "own folder stays"} {
		t.Run(mode, func(t *testing.T) {
			d := newDiskRig(t)
			d.start("job-1", "demo", d.img)
			switch mode {
			case "wipe fails":
				d.f.wipeFail = true
			case "own folder stays":
				d.f.rmFail = true
			case "stopped":
				d.pool0().running = false
			}
			if err := d.done("job-1"); err != nil {
				t.Fatal(err)
			}
			if d.pool0() != nil || d.f.liveVolumes[PoolHomeVolume(d.pool)] {
				t.Fatalf("still there: %v", d.f.liveVolumes)
			}
		})
	}
}

// With another job in it the container is not removed: the clean-up says it failed.
func TestFailedCleanUpWithAnotherJobIsAnError(t *testing.T) {
	d := newDiskRig(t)
	d.start("job-1", "demo", d.img)
	d.start("job-2", "demo", d.img)
	d.f.rmFail = true
	if err := d.done("job-1"); err == nil {
		t.Fatal("a folder that stayed was reported as cleaned")
	}
	if d.pool0() == nil {
		t.Fatal("removed under the other job")
	}
}

func TestWatchRemovesARunnerFolderWithNoProcess(t *testing.T) {
	d := newDiskRig(t)
	d.start("job-1", "demo", d.img)
	d.f.deadRunners = map[string]bool{d.pool + ":job-1": true}
	d.b.sweepRunners(context.Background(), d.pool)
	if len(d.f.wipes) != 0 {
		t.Fatal("removed without its grace")
	}
	d.clock = d.clock.Add(staleRunnerGrace)
	d.b.sweepRunners(context.Background(), d.pool)
	if !slices.Equal(d.f.wipes, []string{d.pool}) {
		t.Fatalf("wipes = %v", d.f.wipes)
	}
}

func TestHomeFullHoldsNewJobsAndClearsItself(t *testing.T) {
	d := newDiskRig(t)
	d.start("job-1", "demo", d.img)
	d.f.homeKB[d.pool] = 12 << 20
	d.clock = d.clock.Add(homeMeasureEvery)
	_, err := d.begin("job-2", "demo")
	waitText(t, err, "home_full: The work area of luis-mc/demo holds 12 GB; the limit is 10 GB.")
	d.f.workers = 1
	d.b.GuardDisk(context.Background())
	if len(d.f.stops) != 0 {
		t.Fatalf("a running job was stopped for its size: %v", d.f.stops)
	}
	if err := d.done("job-1"); err != nil {
		t.Fatal(err)
	}
	if _, err := d.begin("job-2", "demo"); err != nil {
		t.Fatalf("still held after the wipe: %v", err)
	}
}

// What running pools may still grow to is reserved.
func TestFreeDiskKeepsWhatRunningJobsMayStillUse(t *testing.T) {
	d := newDiskRig(t)
	d.start("job-1", "other", d.img)
	d.free = 18 << 10
	_, err := d.begin("job-2", "demo")
	waitText(t, err, "disk_low: the disk has 18 GB free and running jobs may still use 10 GB of it")
	d.free = 20 << 10
	if _, err := d.begin("job-2", "demo"); err != nil {
		t.Fatal(err)
	}
}

func TestAlmostFullDiskStopsTheJobThatGrewMost(t *testing.T) {
	d := newDiskRig(t)
	ctx := context.Background()
	d.start("big-old", "demo", d.img)
	d.start("grower", "demo", d.img)
	d.f.workers = 1
	d.f.jobKB[d.pool+":big-old"] = 9 << 20
	d.f.jobKB[d.pool+":grower"] = 1 << 20
	d.clock = d.clock.Add(homeMeasureEvery)
	d.b.GuardDisk(ctx)
	d.clock = d.clock.Add(homeGrowthWindow)
	d.b.GuardDisk(ctx)
	d.f.jobKB[d.pool+":grower"] = 4 << 20
	d.free = DiskStopFloorMB
	d.b.GuardDisk(ctx)
	if len(d.f.stops) != 0 {
		t.Fatalf("stopped at 5 GB free: %v", d.f.stops)
	}
	d.free = DiskStopFloorMB - 1
	d.b.GuardDisk(ctx)
	want := d.pool + ":grower stopped by crsp: the disk of GameRoomPC was almost full"
	if !slices.Equal(d.f.stops, []string{want}) {
		t.Fatalf("stops = %v", d.f.stops)
	}
	u, err := d.b.ReportUsage(ctx, backend.Handle{Ref: d.pool + ":grower"})
	if err != nil || u.StoppedBy != StoppedForDiskText("GameRoomPC") {
		t.Fatalf("usage = %+v, %v", u, err)
	}
}

// A runner that waits for a job is never stopped.
func TestAlmostFullDiskStopsNoIdleRunner(t *testing.T) {
	d := newDiskRig(t)
	d.start("job-1", "demo", d.img)
	d.free = 1 << 10
	d.b.GuardDisk(context.Background())
	if len(d.f.stops) != 0 {
		t.Fatalf("stops = %v", d.f.stops)
	}
}

func TestUnreadableDiskHoldsTheJob(t *testing.T) {
	reads := 0
	d := newDiskRig(t)
	d.b.cfg.DiskFree = func(context.Context) (int64, error) { reads++; return 0, errors.New("no") }
	_, err := d.begin("job-1", "demo")
	waitText(t, err, "disk_unknown: the free disk of GameRoomPC cannot be read")
	if reads != 3 {
		t.Errorf("reads = %d", reads)
	}
}

// The smallest of the disks that matter counts: this machine's, the engine's data folder, and the
// disk as a pool container sees it.
func TestTheSmallestDiskCounts(t *testing.T) {
	d := newDiskRig(t)
	d.start("job-1", "demo", d.img)
	d.f.infoOut = "/var/lib/docker\n"
	root := int64(7 << 10)
	var rootErr error
	d.b.cfg.DataRootFree = func(string) (int64, error) { return root, rootErr }
	if mb, ok := d.b.diskFreeMB(context.Background()); !ok || mb != 7<<10 {
		t.Fatalf("data root: %d %v", mb, ok)
	}
	rootErr, d.f.dfKB = fs.ErrNotExist, 3<<20
	if mb, ok := d.b.diskFreeMB(context.Background()); !ok || mb != 3<<10 {
		t.Fatalf("inside the machine of the engine: %d %v", mb, ok)
	}
	rootErr = errors.New("permission denied")
	if _, state := d.b.diskState(context.Background()); state != diskUnreadable {
		t.Fatalf("state = %v", state)
	}
}

func TestSmallestDiskFree(t *testing.T) {
	free := map[string]int64{"c": 20, "d": 5}
	read := SmallestDiskFree(func(context.Context) []string { return []string{"c", "d"} }, func(p string) (int64, error) {
		n, ok := free[p]
		if !ok {
			return 0, errors.New("unreadable")
		}
		return n, nil
	})
	if n, err := read(context.Background()); err != nil || n != 5 {
		t.Fatalf("%d %v", n, err)
	}
	delete(free, "d")
	if _, err := read(context.Background()); err == nil {
		t.Fatal("one disk that cannot be read was ignored")
	}
	if got := diskPaths([]string{"/a", ""}, []string{"/b/docker_data.vhdx"}); !slices.Equal(got, []string{"/a", filepath.Dir("/b/docker_data.vhdx")}) {
		t.Fatalf("%v", got)
	}
}
