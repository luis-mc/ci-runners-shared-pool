// Package userexec runs wsl as the signed-in person when crsp runs as the
// Windows service.
//
// The crsp service runs as LocalSystem. `wsl.exe` refuses to run as LocalSystem
// (Wsl/WSL_E_LOCAL_SYSTEM_NOT_SUPPORTED) and WSL distros, Docker Desktop and the
// docker CLI settings are per user, so a probe run as the service saw "WSL2 is
// not ready" on a PC where it works. Apply gives a wsl command the token and the
// environment of the user at the console. It changes nothing on any other OS, for
// any other program (docker, which the service can reach), when nobody is signed
// in, or when crsp does not run as LocalSystem.
package userexec

import (
	"path/filepath"
	"strings"
	"unicode/utf16"
)

// ForUser says whether a program must run as the signed-in user: wsl.exe, which
// refuses to run as LocalSystem and whose distros are per user.
func ForUser(program string) bool {
	base := strings.ToLower(filepath.Base(strings.ReplaceAll(program, `\`, "/")))
	base = strings.TrimSuffix(base, ".exe")
	return base == "wsl"
}

// parseEnvBlock splits a Windows environment block (UTF-16, NUL separated, ended
// by an empty entry) into KEY=VALUE strings. A "=C:=..." drive entry is dropped.
func parseEnvBlock(u []uint16) []string {
	var out []string
	start := 0
	for i, c := range u {
		if c != 0 {
			continue
		}
		if i == start {
			break
		}
		s := string(utf16.Decode(u[start:i]))
		if !strings.HasPrefix(s, "=") {
			out = append(out, s)
		}
		start = i + 1
	}
	return out
}

// mergeEnv puts the user's environment first and keeps from the caller only what
// the caller added to this process's own environment (a SYSTEM profile path must
// not replace the user's).
func mergeEnv(user, callerEnv, processEnv []string) []string {
	if callerEnv == nil {
		return user
	}
	own := make(map[string]bool, len(processEnv))
	for _, e := range processEnv {
		own[e] = true
	}
	out := append([]string(nil), user...)
	for _, e := range callerEnv {
		if !own[e] {
			out = append(out, e)
		}
	}
	return out
}
