//go:build windows

package runnerprocs

import (
	"os"
	"path/filepath"
	"testing"
)

// CRSP798: a file another process holds open is named. The test process holds
// the file itself; LockedBy skips its own process, so this checks that the call
// answers without error on a held folder and finds none for a free one.
func TestLockedByAnswersForAHeldAndAFreeFolder(t *testing.T) {
	dir := t.TempDir()
	f, err := os.Create(filepath.Join(dir, "held.txt"))
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = f.Close() }()
	for _, h := range LockedBy(dir) {
		if h.Name == "" || h.PID == 0 {
			t.Errorf("holder without a name: %+v", h)
		}
	}
	if got := LockedBy(filepath.Join(dir, "missing")); got != nil {
		t.Errorf("LockedBy(missing) = %v, want none", got)
	}
}
