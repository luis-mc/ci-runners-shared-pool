package image

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/fakedriver"
)

var ctx = context.Background()

// fsDriver deletes the file too, as the real driver does.
type fsDriver struct{ *fakedriver.Driver }

func (d fsDriver) RemoveDisk(ctx context.Context, path string) error {
	_ = os.Remove(path)
	return d.Driver.RemoveDisk(ctx, path)
}

type fx struct {
	m   *Manager
	d   *fakedriver.Driver
	now time.Time
}

func newFx(t *testing.T) *fx {
	t.Helper()
	f := &fx{d: fakedriver.New(), now: time.Date(2027, 1, 1, 10, 0, 0, 0, time.UTC)}
	f.m = &Manager{Driver: fsDriver{f.d}, Dir: t.TempDir(), Now: func() time.Time { return f.now }}
	return f
}

// build makes a build function that writes a disk the fake driver knows.
func (f *fx) build(err error) func(context.Context, string) error {
	return func(_ context.Context, path string) error {
		if err != nil {
			f.d.AddDisk(path) // a partial disk was left
			return err
		}
		f.d.AddDisk(path)
		f.d.Sizes[path] = 30 << 30
		return os.WriteFile(path, []byte("disk"), 0o644)
	}
}

// adopt tells the fake driver the file the manager moved into place.
func (f *fx) adopt(name string) {
	_ = f.d.RemoveDisk(ctx, filepath.Join(f.m.Dir, "building-"+name)) // the file moved
	f.d.AddDisk(filepath.Join(f.m.Dir, name))
	f.d.Sizes[filepath.Join(f.m.Dir, name)] = 30 << 30
}

func (f *fx) refresh(t *testing.T) string {
	t.Helper()
	name, err := f.m.Refresh(ctx, f.build(nil))
	if err != nil {
		t.Fatal(err)
	}
	f.adopt(name)
	f.now = f.now.Add(time.Hour)
	return name
}

// CRSP899: no image means no job starts, and the reason says so.
func TestNoImage(t *testing.T) {
	f := newFx(t)
	if _, _, err := f.m.Lease(ctx, "j"); !errors.Is(err, ErrNoImage) {
		t.Fatalf("err %v", err)
	}
	if f.m.Status(ctx).Present {
		t.Fatal("status says an image is there")
	}
}

// CRSP899: the new image is built aside; jobs keep the old one until the switch.
func TestRefreshSwitchesNewJobsOnly(t *testing.T) {
	f := newFx(t)
	a := f.refresh(t)
	p1, rel1, err := f.m.Lease(ctx, "old-job")
	if err != nil || filepath.Base(p1) != a {
		t.Fatalf("lease %s %v", p1, err)
	}
	var during string
	name, err := f.m.Refresh(ctx, func(c context.Context, path string) error {
		// While the build runs, a new job still gets the old image.
		p, r, e := f.m.Lease(ctx, "mid-build")
		if e == nil {
			during = filepath.Base(p)
			r()
		}
		return f.build(nil)(c, path)
	})
	if err != nil {
		t.Fatal(err)
	}
	f.adopt(name)
	if during != a {
		t.Fatalf("a job during the build got %q, want the old image %q", during, a)
	}
	p2, rel2, err := f.m.Lease(ctx, "new-job")
	if err != nil || filepath.Base(p2) != name || name == a {
		t.Fatalf("new job got %s (%v), new image %s", p2, err, name)
	}
	rel1()
	rel2()
}

// CRSP899: a failed build keeps the current image and deletes what it left; a
// second build at once is refused.
func TestFailedBuildChangesNothing(t *testing.T) {
	f := newFx(t)
	a := f.refresh(t)
	_, err := f.m.Refresh(ctx, f.build(errors.New("no space")))
	if err == nil {
		t.Fatal("a failed build succeeded")
	}
	p, rel, err := f.m.Lease(ctx, "j")
	if err != nil || filepath.Base(p) != a {
		t.Fatalf("lease %s %v", p, err)
	}
	rel()
	for path := range f.d.Sizes {
		if filepath.Base(path) != a && filepath.Ext(path) == ".vhdx" && path != filepath.Join(f.m.Dir, a) {
			t.Fatalf("partial disk left: %s", path)
		}
	}
	started, release := make(chan struct{}), make(chan struct{})
	done := make(chan error, 1)
	go func() {
		_, e := f.m.Refresh(ctx, func(c context.Context, path string) error {
			close(started)
			<-release
			return f.build(nil)(c, path)
		})
		done <- e
	}()
	<-started
	if _, err := f.m.Refresh(ctx, f.build(nil)); err == nil {
		t.Fatal("two builds ran at once")
	}
	close(release)
	if err := <-done; err != nil {
		t.Fatal(err)
	}
}

// CRSP899: expiry keeps the current image, the parents of running VMs and the
// newest older one; the rest go.
func TestExpireKeepsParentsInUse(t *testing.T) {
	f := newFx(t)
	var names []string
	for i := 0; i < 4; i++ {
		names = append(names, f.refresh(t))
	}
	// A VM started from the oldest image and still runs.
	f.m.users = map[string]map[string]bool{filepath.Join(f.m.Dir, names[0]): {"running": true}}
	gone, err := f.m.Expire(ctx)
	if err != nil {
		t.Fatal(err)
	}
	// names[3] current, names[2] the newest older one kept, names[0] in use; names[1] goes.
	if len(gone) != 1 || gone[0] != names[1] {
		t.Fatalf("deleted %v, want only %s", gone, names[1])
	}
	for _, keep := range []string{names[0], names[2], names[3]} {
		if _, err := f.d.DiskBytes(ctx, filepath.Join(f.m.Dir, keep)); err != nil {
			t.Errorf("%s was deleted", keep)
		}
	}
	f.m.users = nil
	gone, _ = f.m.Expire(ctx)
	if len(gone) != 1 || gone[0] != names[0] {
		t.Fatalf("after the VM ended deleted %v, want %s", gone, names[0])
	}
}

// CRSP899: an image past its age is reported; a new build clears it.
func TestExpiredImageIsReported(t *testing.T) {
	f := newFx(t)
	f.refresh(t)
	if s := f.m.Status(ctx); !s.Present || s.Expired {
		t.Fatalf("fresh %+v", s)
	}
	f.now = f.now.Add(31 * 24 * time.Hour)
	if s := f.m.Status(ctx); !s.Expired || s.Age < 30*24*time.Hour {
		t.Fatalf("old %+v", s)
	}
	f.refresh(t)
	if s := f.m.Status(ctx); s.Expired {
		t.Fatalf("after refresh %+v", s)
	}
}

// CRSP899: Recover removes the disk of a build a crash left aside.
func TestRecoverRemovesBuildAside(t *testing.T) {
	f := newFx(t)
	aside := filepath.Join(f.m.Dir, "building-golden-20270101T000000Z.vhdx")
	f.d.AddDisk(aside)
	if err := os.WriteFile(aside, []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	f.m.Recover(ctx)
	if _, err := f.d.DiskBytes(ctx, aside); err == nil {
		t.Fatal("build aside kept")
	}
}
