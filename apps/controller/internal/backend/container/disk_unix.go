//go:build unix

package container

import (
	"context"
	"os"
	"path/filepath"
	"syscall"
)

// HostDiskFree gives the free MB of the disk that holds dir (or its nearest
// existing parent).
func HostDiskFree(dir string) func(context.Context) (int64, error) {
	return func(context.Context) (int64, error) {
		for d := dir; ; d = filepath.Dir(d) {
			if _, err := os.Stat(d); err == nil || filepath.Dir(d) == d {
				dir = d
				break
			}
		}
		var st syscall.Statfs_t
		if err := syscall.Statfs(dir, &st); err != nil {
			return 0, err
		}
		return int64(st.Bavail) * int64(st.Bsize) / (1 << 20), nil //nolint:gosec // block counts of a real disk
	}
}
