//go:build windows

package userexec

import (
	"os"
	"os/exec"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

func runsAsSystem() bool {
	u, err := windows.GetCurrentProcessToken().GetTokenUser()
	return err == nil && u.User.Sid.IsWellKnown(windows.WinLocalSystemSid)
}

// Apply makes cmd run as the user at the console when the program is wsl and this
// process is LocalSystem. release must be called after the command has ended.
// With another program, another account or nobody signed in it changes nothing
// (wsl then answers that it cannot run as local system, which is true).
func Apply(cmd *exec.Cmd) (release func(), err error) {
	noop := func() {}
	if !ForUser(cmd.Path) || !runsAsSystem() {
		return noop, nil
	}
	session := windows.WTSGetActiveConsoleSessionId()
	if session == 0xFFFFFFFF {
		return noop, nil
	}
	var tok windows.Token
	if err := windows.WTSQueryUserToken(session, &tok); err != nil {
		return noop, nil
	}
	var block *uint16
	if err := windows.CreateEnvironmentBlock(&block, tok, false); err != nil {
		_ = tok.Close()
		return noop, err
	}
	defer func() { _ = windows.DestroyEnvironmentBlock(block) }()
	n := 0
	for p := unsafe.Pointer(block); ; n++ {
		if *(*uint16)(unsafe.Add(p, n*2)) == 0 && *(*uint16)(unsafe.Add(p, (n+1)*2)) == 0 {
			n += 2
			break
		}
	}
	user := parseEnvBlock(unsafe.Slice(block, n))
	cmd.Env = mergeEnv(user, cmd.Env, os.Environ())
	if cmd.SysProcAttr == nil {
		cmd.SysProcAttr = &syscall.SysProcAttr{}
	}
	cmd.SysProcAttr.Token = syscall.Token(tok)
	cmd.SysProcAttr.HideWindow = true
	return func() { _ = tok.Close() }, nil
}
