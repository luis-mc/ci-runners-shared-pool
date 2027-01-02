package container

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnercache"
)

// CRSP970 (caches R5.43, D326): what a fork's job could write is cleared before
// a job of the repository's own code uses the lane.
func TestForkThenOwnBranchClearsTheLane(t *testing.T) {
	root := t.TempDir()
	r := newRig(t, func(c *Config) { c.CacheRoot = root; c.HostOS = "windows" })
	img := r.image()
	start := func(name, trust string) (backend.Handle, error) {
		s := r.spec(name, "demo", img)
		s.Pool.RepoID, s.CacheTrust = "42", trust
		return r.b.Start(context.Background(), s, backend.StartConfig{JITConfig: jitSecret})
	}
	d := runnercache.LaneFor(root, "42", 1)
	poison := filepath.Join(d.Tools, "poison")

	fork, err := start("job-fork", "untrusted")
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(poison, []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
	// While the fork's job is there, a trusted job waits and nothing is removed.
	if _, err := start("job-main", "trusted"); !backend.IsWait(err) {
		t.Fatalf("want a wait, got %v", err)
	}
	if _, err := os.Stat(poison); err != nil {
		t.Fatalf("cleared under a running job: %v", err)
	}
	if err := r.b.CleanUp(context.Background(), fork); err != nil {
		t.Fatal(err)
	}
	if _, err := start("job-main", "trusted"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(poison); !os.IsNotExist(err) {
		t.Fatalf("the fork's file is still there: %v", err)
	}
	if runnercache.WrittenByUntrusted(d) {
		t.Fatal("the mark stayed")
	}
}

// A job whose trust is not known counts as untrusted.
func TestUnknownTrustMarksTheLane(t *testing.T) {
	root := t.TempDir()
	r := newRig(t, func(c *Config) { c.CacheRoot = root; c.HostOS = "windows" })
	s := r.spec("job-1", "demo", r.image())
	s.Pool.RepoID = "42"
	if _, err := r.b.Start(context.Background(), s, backend.StartConfig{JITConfig: jitSecret}); err != nil {
		t.Fatal(err)
	}
	if !runnercache.WrittenByUntrusted(runnercache.LaneFor(root, "42", 1)) {
		t.Fatal("no mark")
	}
}

// A lane a container holds is skipped by the sweep; a free one is trimmed.
func TestSweepSkipsAHeldLane(t *testing.T) {
	root := t.TempDir()
	r := newRig(t, func(c *Config) { c.CacheRoot = root; c.HostOS = "windows" })
	s := r.spec("job-1", "demo", r.image())
	s.Pool.RepoID, s.CacheTrust = "42", "trusted"
	if _, err := r.b.Start(context.Background(), s, backend.StartConfig{JITConfig: jitSecret}); err != nil {
		t.Fatal(err)
	}
	big := func(repo string) string {
		d := runnercache.LaneFor(root, repo, 1)
		if err := os.MkdirAll(d.Rust, 0o755); err != nil {
			t.Fatal(err)
		}
		p := filepath.Join(d.Rust, "debug")
		f, err := os.Create(p)
		if err != nil {
			t.Fatal(err)
		}
		defer func() { _ = f.Close() }()
		if err := f.Truncate(runnercache.LaneCapBytes + 1); err != nil { // sparse
			t.Fatal(err)
		}
		return p
	}
	held, free := big("42"), big("43")
	r.b.sweepLanes(context.Background())
	if _, err := os.Stat(held); err != nil {
		t.Fatalf("a held lane was trimmed: %v", err)
	}
	if _, err := os.Stat(free); !os.IsNotExist(err) {
		t.Fatalf("the free lane was not trimmed: %v", err)
	}
}
