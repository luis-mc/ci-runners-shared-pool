//go:build linux || darwin

package main

import "syscall"

// cacheDiskFree is the free space of the disk that holds dir.
func cacheDiskFree(dir string) (int64, error) {
	var s syscall.Statfs_t
	if err := syscall.Statfs(dir, &s); err != nil {
		return 0, err
	}
	return int64(s.Bavail) * int64(s.Bsize), nil //nolint:gosec,unconvert // block counts fit int64; the field types differ by system
}
