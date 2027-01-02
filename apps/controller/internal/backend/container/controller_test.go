package container

import (
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

func asController(id string, former ...string) func(*Config) {
	return func(c *Config) { c.ControllerID = func() (string, []string) { return id, former } }
}

// second is another agent on the same engine.
func second(r *rig, id string, former ...string) *Backend {
	cfg := r.b.cfg
	cfg.ControllerID = func() (string, []string) { return id, former }
	return New(r.b.d, r.f, cfg)
}

// CRSP979: pool containers and volumes carry the controller, and a second agent is refused.
func TestASecondAgentIsRefused(t *testing.T) {
	r := newRig(t, asController("m-one"))
	img := r.image()
	r.start("job-1", "demo", img)
	if got := labelOf(r.pool("demo").args, LabelController); got != "m-one" {
		t.Fatalf("pool label = %q", got)
	}
	home := PoolHomeVolume(PoolName("luis-mc", "demo"))
	if got := r.f.controllers[home]; got != "m-one" {
		t.Fatalf("home volume label = %q", got)
	}
	o := second(r, "m-two")
	_, err := o.Start(t.Context(), r.spec("job-2", "demo", img), backend.StartConfig{JITConfig: jitSecret})
	var wait *backend.WaitError
	if !errors.As(err, &wait) || !strings.HasPrefix(wait.Reason, "other_controller:") {
		t.Fatalf("err = %v, want the other_controller wait", err)
	}
	if o.mayClean(t.Context()) {
		t.Fatal("the second agent may clean")
	}
}

// CRSP979: the sweep and the removal of idle pools leave what another controller made.
func TestForeignVolumesSurviveTheSweep(t *testing.T) {
	r := newRig(t, asController("m-one"))
	r.f.liveVolumes["crsp-home-theirs"], r.f.liveVolumes["crsp-home-old"] = true, true
	r.f.volLabels = map[string]string{"crsp-home-theirs": LabelJobVolume + "=x", "crsp-home-old": LabelJobVolume + "=y"}
	r.f.controllers = map[string]string{"crsp-home-theirs": "m-two"}
	gone, err := r.b.SweepJobVolumes(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(gone, ",") != "crsp-home-old" || !r.f.liveVolumes["crsp-home-theirs"] {
		t.Fatalf("removed %v", gone)
	}
}

// CRSP979: a pool made before the label is the lock holder's, once the lock is taken.
func TestOldContainersAreAdoptedOnce(t *testing.T) {
	r := newRig(t)
	img := r.image()
	r.start("job-1", "demo", img)
	r.b.cfg.ControllerID = func() (string, []string) { return "m-one", nil }
	for range 2 {
		if !r.b.mayClean(t.Context()) {
			t.Fatal("the lock holder may not clean")
		}
	}
	if r.b.foreign(t.Context(), "inspect", PoolName("luis-mc", "demo")) {
		t.Fatal("an old container counts as foreign")
	}
	if n := strings.Count(strings.Join(r.logs, "\n"), "holds the machine lock"); n != 1 {
		t.Fatalf("adoption logged %d times", n)
	}
}

// A machine added again to the pool gets a new id; its lock stays its own.
func TestAFormerIDKeepsTheLock(t *testing.T) {
	r := newRig(t, asController("m-one"))
	if err := r.b.claimLock(t.Context()); err != nil {
		t.Fatal(err)
	}
	if err := second(r, "m-new", "m-one").claimLock(t.Context()); err != nil {
		t.Fatal(err)
	}
	if got := r.f.controllers[LockVolume]; got != "m-new" {
		t.Fatalf("lock label = %q", got)
	}
}
