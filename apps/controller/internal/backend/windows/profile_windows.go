//go:build windows

package windows

import (
	"fmt"
	"unsafe"

	"golang.org/x/sys/windows"
)

var procDeleteProfileW = windows.NewLazySystemDLL("userenv.dll").NewProc("DeleteProfileW")

// nativeDeleteProfile deletes the profile of the account with this SID: its registry entry and its folder
// (DeleteProfileW from userenv.dll). It fails while a session holds the profile.
func nativeDeleteProfile(sid string) error {
	p, err := windows.UTF16PtrFromString(sid)
	if err != nil {
		return fmt.Errorf("DeleteProfileW: %w", err)
	}
	if r, _, e := procDeleteProfileW.Call(uintptr(unsafe.Pointer(p)), 0, 0); r == 0 {
		return fmt.Errorf("DeleteProfileW: %w", e)
	}
	return nil
}
