package cachedisk

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/fakedriver"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cachetrust"
)

type fixture struct {
	m     *Manager
	d     *fakedriver.Driver
	alive map[string]bool
	mu    sync.Mutex
	logs  []string
}

func newFixture(t *testing.T) *fixture {
	t.Helper()
	f := &fixture{d: fakedriver.New(), alive: map[string]bool{}}
	f.m = &Manager{Driver: f.d, Root: t.TempDir(), QuotaBytes: 100 << 20,
		Alive: func(_ context.Context, id string) bool { f.mu.Lock(); defer f.mu.Unlock(); return f.alive[id] },
		Log:   func(level, msg string) { f.mu.Lock(); f.logs = append(f.logs, level+": "+msg); f.mu.Unlock() }}
	return f
}

func (f *fixture) run(id string)  { f.mu.Lock(); f.alive[id] = true; f.mu.Unlock() }
func (f *fixture) stop(id string) { f.mu.Lock(); f.alive[id] = false; f.mu.Unlock() }

var ctx = context.Background()

// CRSP895: the first trusted job makes the lane disk with the quota as its
// maximum size and writes it directly; the lane is the job's until it ends.
func TestTrustedJobWritesTheLaneDisk(t *testing.T) {
	f := newFixture(t)
	f.run("j1")
	a, rel, err := f.m.LeaseLane(ctx, "repo1", DefaultLane, "j1", cachetrust.Trusted)
	if err != nil || a == nil || a.Layer {
		t.Fatalf("lease %+v %v", a, err)
	}
	if f.d.Max[a.Path] != 100<<20 {
		t.Fatalf("max size %d", f.d.Max[a.Path])
	}
	// A second trusted job, or any reader, finds the lane held and runs with no cache.
	f.run("j2")
	if b, _, err := f.m.LeaseLane(ctx, "repo1", DefaultLane, "j2", cachetrust.Trusted); err != nil || b != nil {
		t.Fatalf("second writer got %+v %v", b, err)
	}
	if b, _, err := f.m.LeaseLane(ctx, "repo1", DefaultLane, "j3", cachetrust.Untrusted); err != nil || b != nil {
		t.Fatalf("reader beside a writer got %+v %v", b, err)
	}
	rel()
	rel() // twice is safe
	f.stop("j1")
	if b, rel2, err := f.m.LeaseLane(ctx, "repo1", DefaultLane, "j2", cachetrust.Trusted); err != nil || b == nil || b.Path != a.Path {
		t.Fatalf("after release got %+v %v", b, err)
	} else {
		rel2()
	}
}

// CRSP897: a pull request, or a job whose trust is unknown, reads through a
// throwaway layer; its writes vanish; the lane disk is never written.
func TestUntrustedJobGetsALayerThatVanishes(t *testing.T) {
	f := newFixture(t)
	f.run("w")
	a, rel, _ := f.m.LeaseLane(ctx, "r", DefaultLane, "w", cachetrust.Trusted)
	rel()
	f.stop("w")
	for _, tr := range []string{"untrusted", ""} {
		f.run("pr-" + tr)
		l, relL, err := f.m.Lease(ctx, "r", "pr-"+tr, tr)
		if err != nil || l == nil || !l.Layer || l.Path == a.Path || !strings.HasSuffix(l.Path, layerSuffix) {
			t.Fatalf("trust %q: %+v %v", tr, l, err)
		}
		if len(f.d.Disks()) < 2 {
			t.Fatalf("no layer was made: %v", f.d.Disks())
		}
		// A writer cannot start while a layer stands on the disk.
		f.run("w2")
		if b, _, _ := f.m.LeaseLane(ctx, "r", DefaultLane, "w2", cachetrust.Trusted); b != nil {
			t.Fatal("the disk was handed to a writer under a layer")
		}
		relL()
		if _, err := f.d.DiskBytes(ctx, l.Path); err == nil {
			t.Fatal("the layer was kept")
		}
	}
	// No trusted disk yet: an untrusted job has nothing to read and gets none.
	if b, _, err := f.m.LeaseLane(ctx, "fresh", DefaultLane, "x", cachetrust.Untrusted); b != nil || err != nil {
		t.Fatalf("got %+v %v", b, err)
	}
	if len(f.d.Disks()) != 1 {
		t.Fatalf("disks %v", f.d.Disks())
	}
}

// CRSP895: many readers share the lane; a layer each.
func TestReadersShareTheLane(t *testing.T) {
	f := newFixture(t)
	f.run("w")
	_, rel, _ := f.m.LeaseLane(ctx, "r", DefaultLane, "w", cachetrust.Trusted)
	rel()
	f.stop("w")
	var rels []func()
	for _, id := range []string{"a", "b", "c"} {
		f.run(id)
		l, r, err := f.m.LeaseLane(ctx, "r", DefaultLane, id, cachetrust.Untrusted)
		if err != nil || l == nil {
			t.Fatalf("%s: %+v %v", id, l, err)
		}
		rels = append(rels, r)
	}
	infos, _ := f.m.List(ctx)
	if len(infos) != 1 || infos[0].Running != 3 {
		t.Fatalf("list %+v", infos)
	}
	for _, r := range rels {
		r()
	}
}

// CRSP895: crash recovery. The agent died with a writer and a reader; at the
// next start their locks and layers go.
func TestRecoverAfterACrash(t *testing.T) {
	f := newFixture(t)
	f.run("w")
	_, rel, _ := f.m.LeaseLane(ctx, "r", DefaultLane, "w", cachetrust.Trusted)
	rel()
	f.run("rd")
	l, _, _ := f.m.LeaseLane(ctx, "r", DefaultLane, "rd", cachetrust.Untrusted)
	f.run("w9")
	if b, _, _ := f.m.LeaseLane(ctx, "r", DefaultLane, "w9", cachetrust.Trusted); b != nil {
		t.Fatal("writer under a reader")
	}
	// A new process: same disks and files, nothing runs.
	m2 := &Manager{Driver: f.d, Root: f.m.Root, QuotaBytes: f.m.QuotaBytes}
	if err := m2.Recover(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := f.d.DiskBytes(ctx, l.Path); err == nil {
		t.Fatal("orphan layer kept")
	}
	b, rel2, err := m2.LeaseLane(ctx, "r", DefaultLane, "n", cachetrust.Trusted)
	if err != nil || b == nil {
		t.Fatalf("lane still locked after recovery: %+v %v", b, err)
	}
	rel2()
}

// CRSP895: a holder that no longer runs is dropped at the next lease even with no restart.
func TestDeadHolderIsDropped(t *testing.T) {
	f := newFixture(t)
	f.run("w")
	_, _, _ = f.m.LeaseLane(ctx, "r", DefaultLane, "w", cachetrust.Trusted)
	f.stop("w") // the VM died, release never came
	b, rel, err := f.m.LeaseLane(ctx, "r", DefaultLane, "n", cachetrust.Trusted)
	if err != nil || b == nil {
		t.Fatalf("got %+v %v", b, err)
	}
	rel()
}

// CRSP895: a disk that cannot be read, or is full, is deleted and made again:
// a cache miss, never a failed job.
func TestDamagedAndFullDisksAreMadeAgain(t *testing.T) {
	f := newFixture(t)
	f.run("w")
	a, rel, _ := f.m.LeaseLane(ctx, "r", DefaultLane, "w", cachetrust.Trusted)
	rel()
	f.stop("w")
	f.d.Sizes[a.Path] = 100 << 20 // full
	f.run("w2")
	b, rel2, err := f.m.LeaseLane(ctx, "r", DefaultLane, "w2", cachetrust.Trusted)
	if err != nil || b == nil || f.d.Sizes[b.Path] >= 100<<20 {
		t.Fatalf("full disk not remade: %+v %v size %d", b, err, f.d.Sizes[a.Path])
	}
	rel2()
	f.stop("w2")
	f.d.Fail["DiskBytes"] = os.ErrInvalid
	f.run("w3")
	c, _, err := f.m.LeaseLane(ctx, "r", DefaultLane, "w3", cachetrust.Trusted)
	if err != nil || c != nil {
		t.Fatalf("a damaged disk gave %+v %v; want a miss with no error", c, err)
	}
	delete(f.d.Fail, "DiskBytes")
	if _, err := f.d.DiskBytes(ctx, a.Path); err == nil {
		t.Fatal("damaged disk kept")
	}
}

// CRSP896: the budget keeps a new disk from being made past it.
func TestBudgetStopsANewDisk(t *testing.T) {
	f := newFixture(t)
	f.m.BudgetBytes = 150 << 20 // one disk of 100 MB fits, two do not
	f.run("a")
	a, rel, _ := f.m.LeaseLane(ctx, "r1", DefaultLane, "a", cachetrust.Trusted)
	if a == nil {
		t.Fatal("first disk refused")
	}
	rel()
	f.d.Sizes[a.Path] = 60 << 20
	f.run("b")
	if b, _, err := f.m.LeaseLane(ctx, "r2", DefaultLane, "b", cachetrust.Trusted); b != nil || err != nil {
		t.Fatalf("second disk got %+v %v", b, err)
	}
	if got := f.m.TotalBytes(ctx); got != 60<<20 {
		t.Fatalf("total %d", got)
	}
}

// CRSP896: list shows the size counted; wipe deletes an idle lane at once.
func TestListAndWipeIdle(t *testing.T) {
	f := newFixture(t)
	f.run("a")
	a, rel, _ := f.m.LeaseLane(ctx, "r1", DefaultLane, "a", cachetrust.Trusted)
	rel()
	f.stop("a")
	f.d.Sizes[a.Path] = 7 << 20
	infos, err := f.m.List(ctx)
	if err != nil || len(infos) != 1 || infos[0].Bytes != 7<<20 || infos[0].MaxBytes != 100<<20 || infos[0].Running != 0 {
		t.Fatalf("list %+v %v", infos, err)
	}
	had, err := f.m.Wipe(ctx, "r1", DefaultLane)
	if err != nil || !had {
		t.Fatalf("wipe %v %v", had, err)
	}
	if infos, _ := f.m.List(ctx); len(infos) != 0 {
		t.Fatalf("still listed: %+v", infos)
	}
	if had, err := f.m.Wipe(ctx, "r1", DefaultLane); err != nil || had {
		t.Fatalf("wipe of nothing: %v %v", had, err)
	}
}

// CRSP896: a wipe waits for a running VM, new jobs run with no cache meanwhile,
// and nothing is deleted when the wait ends by cancel.
func TestWipeWaitsForARunningVM(t *testing.T) {
	f := newFixture(t)
	f.run("w")
	a, rel, _ := f.m.LeaseLane(ctx, "r", DefaultLane, "w", cachetrust.Trusted)

	short, cancel := context.WithTimeout(ctx, 100*time.Millisecond)
	defer cancel()
	if _, err := f.m.Wipe(short, "r", DefaultLane); err == nil {
		t.Fatal("wipe did not wait")
	}
	if _, err := f.d.DiskBytes(ctx, a.Path); err != nil {
		t.Fatal("the disk was deleted under a running VM")
	}

	done := make(chan error, 1)
	go func() { _, err := f.m.Wipe(ctx, "r", DefaultLane); done <- err }()
	// Wait until the wipe has closed the lane to new jobs.
	deadline := time.Now().Add(5 * time.Second)
	for {
		f.run("late")
		b, r2, _ := f.m.LeaseLane(ctx, "r", DefaultLane, "late", cachetrust.Trusted)
		if b == nil {
			break
		}
		r2()
		if time.Now().After(deadline) {
			t.Fatal("a job still got the lane while a wipe waited")
		}
		time.Sleep(10 * time.Millisecond) // test-cost: allow polls until the wipe has marked the lane; no event to wait on
	}
	select {
	case err := <-done:
		t.Fatalf("wipe ended while the VM runs: %v", err)
	default:
	}
	rel()
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	if _, err := f.d.DiskBytes(ctx, a.Path); err == nil {
		t.Fatal("disk kept after wipe")
	}
}

// Ids cannot leave the root folder.
func TestIDsStayInsideRoot(t *testing.T) {
	f := newFixture(t)
	f.run("j")
	a, rel, err := f.m.LeaseLane(ctx, "../../etc", "../x", "j", cachetrust.Trusted)
	if err != nil || a == nil {
		t.Fatalf("%+v %v", a, err)
	}
	defer rel()
	if !strings.HasPrefix(a.Path, f.m.Root+string(filepath.Separator)) || strings.Contains(strings.TrimPrefix(a.Path, f.m.Root), "..") {
		t.Fatalf("path %s", a.Path)
	}
}
