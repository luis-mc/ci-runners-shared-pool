package hooks

import (
	"path/filepath"
	"strings"
)

// WindowsSocketDir is the folder of the hook socket on Windows: a subfolder
// "hook" of the crsp data folder, so crsp keeps one data folder that uninstall
// removes (lifecycle LC-33, CRSP718). The subfolder has its own rights (below),
// cut off from the data folder. A runner account has no right on the data
// folder itself; Windows checks the rights of the socket file and its own
// folder, and passes through the folders above through the bypass
// traverse-checking privilege that every account holds by default (CRSP720).
func WindowsSocketDir(getenv func(string) string) string {
	pd := strings.TrimSpace(getenv("PROGRAMDATA"))
	if pd == "" {
		pd = `C:\ProgramData`
	}
	return filepath.Join(pd, "crsp", "hook")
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
