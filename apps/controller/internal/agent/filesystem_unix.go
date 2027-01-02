//go:build !windows

package agent

import (
	"strconv"
	"syscall"
)

// filesystemOf names the filesystem path is on: its device number; "" when it cannot be read (CRSP945).
func filesystemOf(path string) string {
	var st syscall.Stat_t
	if err := syscall.Stat(path, &st); err != nil {
		return ""
	}
	return strconv.FormatUint(uint64(st.Dev), 10) //nolint:unconvert // Dev is int32 on macOS
}
