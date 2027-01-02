package runnercache

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

// CRSP970: the oldest entries go until the lane fits, across all its folders,
// and a link a job left is never followed.
func TestTrimLaneOldestFirstAndNoLinks(t *testing.T) {
	d := LaneFor(t.TempDir(), "1", 1)
	for _, f := range d.Folders() {
		if err := os.MkdirAll(f, 0o755); err != nil {
			t.Fatal(err)
		}
	}
	write := func(p string, n int, age time.Duration) {
		if err := os.WriteFile(p, make([]byte, n), 0o600); err != nil {
			t.Fatal(err)
		}
		at := time.Now().Add(-age)
		if err := os.Chtimes(p, at, at); err != nil {
			t.Fatal(err)
		}
	}
	old, young := filepath.Join(d.Tools, "old"), filepath.Join(d.Rust, "young")
	write(old, 60, 2*time.Hour)
	write(young, 60, time.Hour)
	outside := t.TempDir()
	write(filepath.Join(outside, "keep"), 1000, 3*time.Hour)
	linked := os.Symlink(outside, filepath.Join(d.Browsers, "link")) == nil
	freed, err := TrimLane(d, 100)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(old); !os.IsNotExist(err) || freed != 60 {
		t.Fatalf("freed %d, old: %v", freed, err)
	}
	if _, err := os.Stat(young); err != nil {
		t.Fatal(err)
	}
	if linked {
		if _, err := os.Stat(filepath.Join(outside, "keep")); err != nil {
			t.Fatalf("a link was followed: %v", err)
		}
	}
}
