package container

import (
	"context"
	"strings"
	"sync"
	"testing"
	"testing/fstest"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

func buildFS(dockerfile string) fstest.MapFS {
	return fstest.MapFS{
		"linux-base/Dockerfile":     {Data: []byte(dockerfile)},
		"layers/browsers/layer.txt": {Data: []byte("playwright")},
		"persistent/start.sh":       {Data: []byte("not part of the image")},
	}
}

// IMG6: one byte of the Dockerfile changes the key; the same files give the
// same key on every run; a file outside the image build changes nothing.
func TestBuildHashAndKey(t *testing.T) {
	a, err := BuildHash(buildFS("FROM base@sha256:aa\nRUN a\n"))
	if err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 3; i++ {
		if again, _ := BuildHash(buildFS("FROM base@sha256:aa\nRUN a\n")); again != a {
			t.Fatalf("the hash is not stable: %s %s", a, again)
		}
	}
	if b, _ := BuildHash(buildFS("FROM base@sha256:aa\nRUN b\n")); b == a {
		t.Fatal("one changed byte of the Dockerfile must change the hash")
	}
	other := buildFS("FROM base@sha256:aa\nRUN a\n")
	other["persistent/start.sh"] = &fstest.MapFile{Data: []byte("changed")}
	if c, _ := BuildHash(other); c != a {
		t.Fatal("a file that is not in the image must not change the hash")
	}
	spec := backend.ImageSpec{OS: "linux", Layers: []string{"node"}}
	k1 := newRig(t, func(c *Config) { c.Dockerfile, c.BuildContext, c.Assets = "", "", buildFS("RUN a\n") }).b.KeyFor(spec)
	k1b := newRig(t, func(c *Config) { c.Dockerfile, c.BuildContext, c.Assets = "", "", buildFS("RUN a\n") }).b.KeyFor(spec)
	k2 := newRig(t, func(c *Config) { c.Dockerfile, c.BuildContext, c.Assets = "", "", buildFS("RUN b\n") }).b.KeyFor(spec)
	if k1 != k1b || k1 == k2 {
		t.Fatalf("keys: same files %s %s, one byte changed %s", k1, k1b, k2)
	}
	arm := backend.ImageSpec{OS: "linux", Arch: "arm64", Layers: []string{"node"}}
	amd := backend.ImageSpec{OS: "linux", Arch: "amd64", Layers: []string{"node"}}
	rg := newRig(t)
	if rg.b.KeyFor(arm) == rg.b.KeyFor(amd) {
		t.Fatal("the arch is part of the key")
	}
}

// IMG6: the image carries its key, the crsp version and the build hash.
func TestBuildLabelsCarryKeyVersionAndBuild(t *testing.T) {
	old := ProductVersion
	ProductVersion = "1.4.2"
	t.Cleanup(func() { ProductVersion = old })
	r := newRig(t, func(c *Config) { c.BuildHash = "h1" })
	r.image("node")
	var build string
	for _, c := range r.f.calls {
		if strings.HasPrefix(c, "docker build ") {
			build = c
		}
	}
	for _, want := range []string{"crsp.image-key=" + r.b.KeyFor(backend.ImageSpec{Layers: []string{"node"}}), "crsp.version=1.4.2", "crsp.build=h1", "crsp.arch="} {
		if !strings.Contains(build, want) {
			t.Errorf("label %q missing in %s", want, build)
		}
	}
	if r.f.builderPrunes != 2 { // the dangling cache, then the cap (CRSP973)
		t.Errorf("the build cache must be cleaned after a build: %d", r.f.builderPrunes)
	}
}

// IMG6: below the disk floor nothing is built, and the reason says so; an image
// that is there is still served.
func TestBuildRefusedBelowDiskFloor(t *testing.T) {
	free := int64(2048)
	r := newRig(t, func(c *Config) {
		c.DiskFloorMB = 4096
		c.DiskFree = func(context.Context) (int64, error) { return free, nil }
	})
	_, err := r.b.PrepareImage(context.Background(), backend.ImageSpec{OS: "linux", Layers: []string{"node"}})
	if !IsDiskLow(err) || !strings.Contains(err.Error(), "2048 MB") || !strings.Contains(err.Error(), "4096 MB") {
		t.Fatalf("want a disk-low reason, got %v", err)
	}
	if r.f.count("build") != 0 {
		t.Fatal("no build below the floor")
	}
	free = 10 << 10
	if _, err := r.b.PrepareImage(context.Background(), backend.ImageSpec{OS: "linux", Layers: []string{"node"}}); err != nil {
		t.Fatal(err)
	}
	free = 1
	if _, err := r.b.PrepareImage(context.Background(), backend.ImageSpec{OS: "linux", Layers: []string{"node"}}); err != nil {
		t.Fatalf("an image that is there needs no disk: %v", err)
	}
}

// IMG6: the disk budget prunes the oldest unused images; an image a pool uses
// is never pruned, however old and however far over budget.
func TestPruneNeverTakesAnImageInUse(t *testing.T) {
	free := int64(20 << 10) // room for the job's work folder (CRSP922)
	r := newRig(t, func(c *Config) {
		c.KeepImages = 5
		c.DiskBudgetPercent = 20
		c.DiskFloorMB = 1
		c.DiskFree = func(context.Context) (int64, error) { return free, nil }
	})
	used := r.image("node")
	r.start("job-1", "demo", used)
	free = 100 // budget far below the images
	for _, l := range []string{"go", "rust", "java"} {
		r.image(l)
	}
	gone, err := r.b.PruneImages(context.Background(), 0)
	if err != nil {
		t.Fatal(err)
	}
	for _, k := range gone {
		if k == keyOf(used.ID) {
			t.Fatal("an image in use was pruned")
		}
	}
	if len(gone) != 3 {
		t.Fatalf("the three unused images are over budget: %v", gone)
	}
	if _, ok := r.f.images[used.ID]; !ok {
		t.Fatal("the image in use is gone")
	}
	// A build aside that waits for its swap is not pruned either.
	aside := r.image("zig")
	release := r.b.protect(keyOf(aside.ID))
	if gone, _ := r.b.PruneImages(context.Background(), 0); len(gone) != 0 {
		t.Fatalf("a protected image was pruned: %v", gone)
	}
	release()
}

func (r *rig) want(layers ...string) Want {
	return Want{Owner: "luis-mc", Repo: "demo", Spec: backend.ImageSpec{OS: "linux", Layers: layers}}
}

// IMG7: a key that differs from the running one builds aside, then swaps once
// idle; a matching key does nothing.
func TestReconcileBuildsAsideThenSwaps(t *testing.T) {
	ctx := context.Background()
	r := newRig(t)
	r.start("job-1", "demo", r.image("node"))
	pool := PoolName("luis-mc", "demo")
	w := r.want("node")
	if res, err := r.b.Reconcile(ctx, w, drainFor(r, new(int))); err != nil || res.Action != "current" || r.f.count("stop") != 0 {
		t.Fatalf("same key: %+v %v", res, err)
	}
	w = r.want("node", "browsers")
	r.f.workers = 1
	r.f.onBusyCheck = func(n int) {
		if n == 3 {
			r.f.workers = 0
		}
	}
	res, err := r.b.Reconcile(ctx, w, drainFor(r, new(int)))
	if err != nil || res.Action != "swapped" || res.From == res.To {
		t.Fatalf("%+v %v", res, err)
	}
	text := r.f.calls
	build, stop := -1, -1
	for i, c := range text {
		if build < 0 && strings.HasPrefix(c, "docker build ") && strings.Contains(c, "browsers") {
			build = i
		}
		if stop < 0 && strings.HasPrefix(c, "docker stop") {
			stop = i
		}
	}
	if build < 0 || stop < 0 || build > stop {
		t.Fatalf("the build runs aside before the stop: build %d stop %d", build, stop)
	}
	if c := r.f.containers[pool]; c == nil || keyOf(c.image) != res.To || !c.running {
		t.Fatalf("pool not on the new image: %+v", c)
	}
}

// IMG7: the first pool of a machine builds the base before the first job.
func TestReconcileBuildsBaseForANewPool(t *testing.T) {
	r := newRig(t)
	res, err := r.b.Reconcile(context.Background(), r.want("node"), drainFor(r, new(int)))
	if err != nil || res.Action != "built" || r.f.count("build") != 1 || len(r.f.containers) != 0 {
		t.Fatalf("%+v %v", res, err)
	}
	r.start("job-1", "demo", backend.ImageRef{ID: ImageTag(res.To)})
	if r.f.count("build") != 1 {
		t.Fatal("the first job must not build again")
	}
}

// IMG7: a failed build keeps the old image serving and says why.
func TestReconcileFailedBuildKeepsOldImage(t *testing.T) {
	r := newRig(t)
	old := r.image("node")
	r.start("job-1", "demo", old)
	r.f.failBuild = "RUN apt-get failed"
	res, err := r.b.Reconcile(context.Background(), r.want("node", "x"), drainFor(r, new(int)))
	if err == nil || res.Action != "failed" || !strings.Contains(res.Message, "apt-get") {
		t.Fatalf("%+v %v", res, err)
	}
	if c := r.f.containers[PoolName("luis-mc", "demo")]; c == nil || !c.running || c.image != old.ID || r.f.count("stop") != 0 {
		t.Fatal("the old image must keep serving")
	}
}

// IMG7 / R6.4: a job that runs is never cut; the swap waits and is tried
// again, and a drain timeout is not a failed key.
func TestReconcileNeverCutsARunningJob(t *testing.T) {
	r := newRig(t)
	r.start("job-1", "demo", r.image("node"))
	r.f.workers = 1
	dr := drainFor(r, new(int))
	dr.Timeout = 3 * time.Minute
	res, err := r.b.Reconcile(context.Background(), r.want("node", "x"), dr)
	if err != nil || res.Action != "waiting" || r.f.count("stop") != 0 || r.f.count("rm") != 0 {
		t.Fatalf("%+v %v", res, err)
	}
	r.f.workers = 0
	res, err = r.b.Reconcile(context.Background(), r.want("node", "x"), drainFor(r, new(int)))
	if err != nil || res.Action != "swapped" {
		t.Fatalf("the next pass swaps once idle: %+v %v", res, err)
	}
}

// IMG7: a failed key is not tried again until the key changes or the hour
// passes.
func TestReconcileFailedKeyNotRetried(t *testing.T) {
	var mu sync.Mutex
	now := time.Date(2026, 12, 3, 10, 0, 0, 0, time.UTC)
	r := newRig(t, func(c *Config) {
		c.Now = func() time.Time { mu.Lock(); defer mu.Unlock(); return now }
	})
	r.start("job-1", "demo", r.image("node"))
	r.f.failBuild = "boom"
	ctx := context.Background()
	if res, _ := r.b.Reconcile(ctx, r.want("node", "x"), drainFor(r, new(int))); res.Action != "failed" {
		t.Fatalf("%+v", res)
	}
	builds := r.f.count("build")
	mu.Lock()
	now = now.Add(30 * time.Minute)
	mu.Unlock()
	res, err := r.b.Reconcile(ctx, r.want("node", "x"), drainFor(r, new(int)))
	if err != nil || res.Action != "skipped" || !strings.Contains(res.Message, "boom") || r.f.count("build") != builds {
		t.Fatalf("a failed key must not be retried: %+v %v", res, err)
	}
	// Another key is tried at once.
	if res, _ := r.b.Reconcile(ctx, r.want("node", "y"), drainFor(r, new(int))); res.Action != "failed" || r.f.count("build") != builds+1 {
		t.Fatalf("a changed key is tried: %+v", res)
	}
	// After the hour the first key is tried again, and now it works.
	mu.Lock()
	now = now.Add(2 * time.Hour)
	mu.Unlock()
	r.f.failBuild = ""
	if res, err := r.b.Reconcile(ctx, r.want("node", "x"), drainFor(r, new(int))); err != nil || res.Action != "swapped" {
		t.Fatalf("after the backoff: %+v %v", res, err)
	}
}

// IMG6 + IMG7: a crsp update that fixes the Dockerfile has another build hash,
// another key; the pool is rebuilt and swapped to it.
func TestCrspUpdateChangesKeyAndSwaps(t *testing.T) {
	ctx := context.Background()
	r := newRig(t, func(c *Config) { c.BuildHash = "v1" })
	old := r.image("node")
	r.start("job-1", "demo", old)
	// The new crsp: same machine, the fixed build files.
	r.b.buildHash = "v2"
	res, err := r.b.Reconcile(ctx, r.want("node"), drainFor(r, new(int)))
	if err != nil || res.Action != "swapped" || res.To == keyOf(old.ID) {
		t.Fatalf("%+v %v", res, err)
	}
	if r.f.count("build") != 2 {
		t.Fatalf("the fixed image is built, the old tag is not reused: %d builds", r.f.count("build"))
	}
	if res, _ := r.b.Reconcile(ctx, r.want("node"), drainFor(r, new(int))); res.Action != "current" {
		t.Fatalf("after the swap nothing is left to do: %+v", res)
	}
}

// IMG7: the persistent pool is swapped on its own volumes, and a runner that
// starts while it drains is refused.
func TestReconcilePersistentPool(t *testing.T) {
	ctx := context.Background()
	r := newRig(t)
	spec := r.spec("p1", "demo", backend.ImageRef{})
	spec.Pool.Layers = []string{"node"}
	cfg := backend.StartConfig{Registration: "reg-token-value"}
	if _, err := r.b.StartPersistent(ctx, spec, cfg); err != nil {
		t.Fatal(err)
	}
	w, ok := r.b.LastWant()
	if !ok {
		t.Fatal("the start must remember what the pool wants")
	}
	w.Spec.Layers = []string{"browsers", "node"}
	res, err := r.b.Reconcile(ctx, w, drainFor(r, new(int)))
	if err != nil || res.Action != "swapped" {
		t.Fatalf("%+v %v", res, err)
	}
	c := r.f.containers[PersistentPool]
	if c == nil || keyOf(c.image) != res.To || !strings.Contains(strings.Join(c.args, " "), PersistentPool+"-state:"+StateDir) {
		t.Fatalf("the persistent pool must run the new image on its volumes: %+v", c)
	}
	if built, err := r.b.PersistentBuilt(ctx, "browsers"); err != nil || !built {
		t.Fatalf("built: %v %v", built, err)
	}
	if built, _ := r.b.PersistentBuilt(ctx, "llvm"); built {
		t.Fatal("llvm is not in the image")
	}
}

// IMG7: after a crsp restart nothing is remembered; the want comes from the
// image the pool runs, and a new build hash swaps it.
func TestReconcileKnownFromTheRunningImage(t *testing.T) {
	r := newRig(t, func(c *Config) { c.BuildHash = "v1" })
	spec := r.spec("p1", "demo", backend.ImageRef{})
	spec.Pool.Layers = []string{"node", "browsers"}
	spec.ExtraPackages = []string{"jq"}
	if _, err := r.b.StartPersistent(context.Background(), spec, backend.StartConfig{Registration: "reg-token-value"}); err != nil {
		t.Fatal(err)
	}
	// A new process of the new crsp: same engine, no memory, other build files.
	nu := New(r.b.d, r.f, func() Config { c := r.b.cfg; c.BuildHash = "v2"; return c }())
	ws := nu.WantsKnown(context.Background())
	if len(ws) != 1 || !ws[0].Persistent || strings.Join(ws[0].Spec.Layers, ",") != "browsers,node" || strings.Join(ws[0].Spec.Extras, ",") != "jq" {
		t.Fatalf("wants: %+v", ws)
	}
	res := nu.ReconcileKnown(context.Background())
	if len(res) != 1 || res[0].Action != "swapped" {
		t.Fatalf("a crsp update must swap the pool: %+v", res)
	}
	if again := nu.ReconcileKnown(context.Background()); len(again) != 1 || again[0].Action != "current" {
		t.Fatalf("%+v", again)
	}
}
