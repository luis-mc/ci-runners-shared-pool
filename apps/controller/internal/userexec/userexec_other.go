//go:build !windows

package userexec

import "os/exec"

// Apply does nothing off Windows.
func Apply(*exec.Cmd) (release func(), err error) { return func() {}, nil }
