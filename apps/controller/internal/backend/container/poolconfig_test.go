package container

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// CRSP852: a pool container made with other settings than crsp would use now
// is made again when it has no job.

func TestPoolConfigHashFollowsTheSettings(t *testing.T) {
	base := PoolSpec{Owner: "o", Repo: "r", ImageTag: "img:k", ImageKey: "k"}
	h := PoolConfigHash(base)
	if h == "" || h != PoolConfigHash(base) {
		t.Fatalf("hash %q is not stable", h)
	}
	// What the engine or the budget changes while the container lives is not a setting.
	same := base
	same.ImageTag, same.ImageKey, same.UID, same.CPUSet, same.Limits = "img:k2", "k2", 64010, "0-1", Limits{MemoryMB: 4096, CPUs: 2}
	if PoolConfigHash(same) != h {
		t.Error("the image, uid, cpuset and caps must not change the hash")
	}
	for name, mod := range map[string]func(*PoolSpec){
		"kvm":       func(p *PoolSpec) { p.KVM = true },
		"crsp":      func(p *PoolSpec) { p.CrspHostPath = "/usr/bin/crsp" },
		"lane":      func(p *PoolSpec) { p.LaneRepoID = "7" },
		"toolcache": func(p *PoolSpec) { p.ToolCacheHost = "/cache/tools" },
		"env":       func(p *PoolSpec) { p.Env = map[string]string{"A": "1"} },
		"isolation": func(p *PoolSpec) { p.Isolation = IsolationHyperV },
	} {
		p := base
		mod(&p)
		if PoolConfigHash(p) == h {
			t.Errorf("%s: the hash did not change", name)
		}
	}
}

func TestRunArgsLabelsTheConfig(t *testing.T) {
	p := PoolSpec{Owner: "o", Repo: "r", ImageTag: "img", KVM: true}
	a, err := RunArgs(p)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(strings.Join(a, " "), "--label "+LabelConfig+"="+PoolConfigHash(p)) {
		t.Fatalf("no config label in %v", a)
	}
}

func startErr(r *rig, name string) error {
	r.t.Helper()
	_, err := r.b.Start(context.Background(), r.spec(name, "demo", r.image()), backend.StartConfig{JITConfig: jitSecret})
	return err
}

func TestPoolWithNoConfigLabelIsMadeAgainWhenIdle(t *testing.T) {
	r := newRig(t)
	r.start("job-1", "demo", r.image())
	c := r.pool("demo")
	c.config = "" // made by an older crsp: no label
	c.args = append(c.args, "--marker-old")
	r.f.workers = 0
	r.start("job-2", "demo", r.image())
	nc := r.pool("demo")
	if nc == c || strings.Contains(strings.Join(nc.args, " "), "--marker-old") {
		t.Fatal("the old container was kept")
	}
	if nc.config == "" {
		t.Error("the new container has no config label")
	}
	if !strings.Contains(strings.Join(r.logs, "\n"), "Pool container rebuilt: settings changed") {
		t.Errorf("no rebuild line in %v", r.logs)
	}
	// A container with the current label is kept.
	r.start("job-3", "demo", r.image())
	if r.pool("demo") != nc {
		t.Error("an up-to-date container was rebuilt")
	}
}

func TestStalePoolWithAJobWaitsAndIsNeverRemoved(t *testing.T) {
	r := newRig(t)
	r.start("job-1", "demo", r.image())
	c := r.pool("demo")
	c.config = "old"
	r.f.workers = 1 // a Runner.Worker runs
	err := startErr(r, "job-2")
	var w *backend.WaitError
	if !errors.As(err, &w) || !backend.IsWait(err) {
		t.Fatalf("want a wait, got %v", err)
	}
	if r.pool("demo") != c || !c.running {
		t.Fatal("a container with a job was touched")
	}
	if r.f.count("rm") != 0 || r.f.count("stop") != 0 {
		t.Fatalf("stop or rm ran:\n%s", r.f.text())
	}
	// When the job ends, the next start rebuilds it.
	r.f.workers = 0
	r.start("job-2", "demo", r.image())
	if r.pool("demo") == c {
		t.Fatal("not rebuilt when idle")
	}
}

func TestBusyCheckThatFailsKeepsTheStalePool(t *testing.T) {
	r := newRig(t)
	r.start("job-1", "demo", r.image())
	c := r.pool("demo")
	c.config = "old"
	r.f.workers = 2
	r.f.onBusyCheck = func(int) {}
	r.f.inspectFail = "engine hiccup"
	if err := startErr(r, "job-2"); err == nil {
		t.Fatal("start succeeded with an unreadable pool")
	}
	if r.f.count("rm") != 0 {
		t.Fatal("rm ran on an unreadable pool")
	}
}

// CRSP854: no free CPUs is a wait, not a failure.
func TestNoFreeCPUsIsAWaitNotAFailure(t *testing.T) {
	r := newRig(t, func(c *Config) { c.CPUBudget = 4 })
	img := r.image()
	other := PoolSpec{Owner: "luis-mc", Repo: "other", Limits: Limits{CPUs: 4}}
	if err := r.b.pin(&other); err != nil {
		t.Fatal(err)
	}
	_, err := r.b.Start(context.Background(), r.spec("job-1", "demo", img), backend.StartConfig{JITConfig: jitSecret})
	if err == nil || !backend.IsWait(err) {
		t.Fatalf("want a wait, got %v", err)
	}
	reason, _ := backend.WaitReason(err.Error())
	if !strings.Contains(reason, "no free CPUs") {
		t.Errorf("reason %q", reason)
	}
	if r.pool("demo") != nil {
		t.Error("a container was made")
	}
	r.b.unpin(PoolName("luis-mc", "other"))
	r.start("job-1", "demo", img)
}
