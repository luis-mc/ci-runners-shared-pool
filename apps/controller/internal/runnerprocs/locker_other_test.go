//go:build !windows

package runnerprocs

import "testing"

// CRSP798: off Windows the lookup finds no name; the clean-up falls back to the
// plain reason.
func TestLockedByFindsNoNameOffWindows(t *testing.T) {
	if got := LockedBy(t.TempDir()); got != nil {
		t.Errorf("LockedBy = %v, want none", got)
	}
}

func TestHolderReadsInPlainWords(t *testing.T) {
	if got := (Holder{PID: 26100, Name: "com.docker.backend"}).String(); got != "com.docker.backend (pid 26100)" {
		t.Errorf("String = %q", got)
	}
	if got := baseName(`C:\Program Files\Docker\com.docker.backend.exe`); got != "com.docker.backend.exe" {
		t.Errorf("baseName = %q", got)
	}
}
