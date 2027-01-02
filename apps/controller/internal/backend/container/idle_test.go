package container

import (
	"strings"
	"testing"
	"time"
)

func idleRig(t *testing.T) (*rig, *time.Time) {
	now := time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC)
	r := newRig(t, func(c *Config) { c.Now = func() time.Time { return now } })
	return r, &now
}

func watch(t *testing.T, r *rig) {
	t.Helper()
	if err := r.b.WatchPools(t.Context()); err != nil {
		t.Fatal(err)
	}
}

// CRSP977 (D324): a pool that ran no job for 30 minutes is removed, and the
// next job makes it again.
func TestAnIdlePoolIsRemovedAfterThirtyMinutes(t *testing.T) {
	r, now := idleRig(t)
	img := r.image()
	h := r.start("job-1", "demo", img)
	if err := r.b.CleanUp(t.Context(), h); err != nil {
		t.Fatal(err)
	}
	watch(t, r) // the first pass that sees it idle starts the time
	*now = now.Add(PoolIdleRemoveAfter - time.Second)
	watch(t, r)
	if r.pool("demo") == nil {
		t.Fatal("the pool was removed before 30 minutes")
	}
	*now = now.Add(time.Second)
	watch(t, r)
	if r.pool("demo") != nil {
		t.Fatal("the idle pool was not removed")
	}
	r.start("job-2", "demo", img)
	if r.pool("demo") == nil {
		t.Fatal("the next job did not make the pool again")
	}
}

// A job that arrives when the pool is about to be removed starts the time again.
func TestAJobThatArrivesStartsTheIdleTimeAgain(t *testing.T) {
	r, now := idleRig(t)
	img := r.image()
	if err := r.b.CleanUp(t.Context(), r.start("job-1", "demo", img)); err != nil {
		t.Fatal(err)
	}
	watch(t, r)
	*now = now.Add(PoolIdleRemoveAfter)
	h := r.start("job-2", "demo", img)
	if err := r.b.CleanUp(t.Context(), h); err != nil {
		t.Fatal(err)
	}
	watch(t, r)
	if r.pool("demo") == nil {
		t.Fatal("the pool of the new job was removed")
	}
}

// CRSP977: /dev/shm counts in the tmpfs sum, which takes at most half of the limit.
func TestTmpfsAndShmStayInsideHalfTheLimit(t *testing.T) {
	args := []string{"--shm-size", "1g", "--tmpfs", "/tmp:rw,size=2g", "--tmpfs", "/var/tmp:rw,size=1g"}
	got := strings.Join(capTmpfsSizes(args, 4096), " ")
	if want := "--shm-size 512m --tmpfs /tmp:rw,size=1024m --tmpfs /var/tmp:rw,size=512m"; got != want {
		t.Fatalf("got %s, want %s", got, want)
	}
}

// CRSP977: a machine of unknown size still gets a memory limit.
func TestUnknownMachineSizeGetsADefaultLimit(t *testing.T) {
	a, err := RunArgs(PoolSpec{Owner: "o", Repo: "r", ImageTag: "img"})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(strings.Join(a, " "), "--memory 4096m") {
		t.Errorf("no default memory limit in %v", a)
	}
}
