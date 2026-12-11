//go:build !windows

package runnerprocs

// LockedBy names the processes that hold the file or folder path open. Only
// Windows can ask who holds a file (Restart Manager); elsewhere no name is
// found and the clean-up gives the plain reason (CRSP798).
func LockedBy(string) []Holder { return nil }
