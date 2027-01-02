package agent

import (
	"strings"

	"golang.org/x/sys/windows"
)

// filesystemOf names the filesystem path is on: the mount point of its volume, so a volume mounted into a folder
// counts as its own; "" when it cannot be read (CRSP945).
func filesystemOf(path string) string {
	p, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return ""
	}
	buf := make([]uint16, windows.MAX_PATH+1)
	if err := windows.GetVolumePathName(p, &buf[0], uint32(len(buf))); err != nil {
		return ""
	}
	return strings.ToUpper(windows.UTF16ToString(buf))
}
