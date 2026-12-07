package hooks

import (
	"path/filepath"
	"strings"
)

// WindowsSocketDir is the folder of the hook socket on Windows. It is its own
// folder beside the crsp data folder, not inside it: the data folder belongs to
// SYSTEM and Administrators, and a runner account must not need any right on it
// to reach the socket (CRSP720). Windows checks the rights of the socket file and
// its own folder only; the folders above are passed through.
func WindowsSocketDir(getenv func(string) string) string {
	pd := strings.TrimSpace(getenv("PROGRAMDATA"))
	if pd == "" {
		pd = `C:\ProgramData`
	}
	return filepath.Join(pd, "crsp-hook")
}

// Well-known SIDs: SYSTEM and the Administrators group.
const (
	sidSystem = "*S-1-5-18"
	sidAdmins = "*S-1-5-32-544"
)

// SocketLockCommand is the icacls call that cuts the socket folder off from the
// folder above it and leaves SYSTEM and Administrators only. The socket made in
// it inherits that.
func SocketLockCommand(dir string) []string {
	return []string{"icacls", dir, "/inheritance:r", "/grant:r",
		sidSystem + ":(OI)(CI)F", sidAdmins + ":(OI)(CI)F"}
}

// SocketGroupCommand is the icacls call that lets the runner group connect: modify
// on the socket folder and what is made in it, nothing else, no other folder.
func SocketGroupCommand(dir, group string) []string {
	return []string{"icacls", dir, "/grant", group + ":(OI)(CI)M"}
}
