//go:build !windows

package userexec

import "os/exec"

// Apply does nothing off Windows.
func Apply(*exec.Cmd) (release func(), err error) { return func() {}, nil }

// KillTree does nothing off Windows: the kill of the program at the limit is enough there, and WaitDelay frees the pipes.
func KillTree(*exec.Cmd) {}
