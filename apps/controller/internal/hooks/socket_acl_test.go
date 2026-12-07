package hooks

import (
	"strings"
	"testing"
)

func TestDefaultSocketWindowsIsOutsideTheDataFolder(t *testing.T) {
	env := func(k string) string {
		if k == "PROGRAMDATA" {
			return `D:\PD`
		}
		return ""
	}
	got := defaultSocket("windows", env)
	if !strings.HasSuffix(strings.ReplaceAll(got, "/", `\`), `crsp-hook\agent.sock`) || !strings.Contains(got, `D:`) {
		t.Fatalf("socket = %q", got)
	}
	if strings.Contains(got, `PD`+string(rune(92))+`crsp`+string(rune(92))) {
		t.Fatalf("socket %q is inside the crsp data folder", got)
	}
	if d := WindowsSocketDir(func(string) string { return "" }); !strings.HasPrefix(d, `C:\ProgramData`) {
		t.Fatalf("fallback dir = %q", d)
	}
	if got := defaultSocket("linux", env); got != "/var/run/crsp/agent.sock" {
		t.Fatalf("linux socket = %q", got)
	}
}

func TestSocketACLCommands(t *testing.T) {
	lock := strings.Join(SocketLockCommand(`C:\ProgramData\crsp-hook`), " ")
	for _, want := range []string{"/inheritance:r", "S-1-5-18:(OI)(CI)F", "S-1-5-32-544:(OI)(CI)F"} {
		if !strings.Contains(lock, want) {
			t.Errorf("lock %q lacks %q", lock, want)
		}
	}
	if strings.Contains(lock, "crsp-runners") {
		t.Error("the lock step must not name the runner group")
	}
	grp := strings.Join(SocketGroupCommand(`C:\ProgramData\crsp-hook`, "crsp-runners"), " ")
	if !strings.Contains(grp, "crsp-runners:(OI)(CI)M") || strings.Contains(grp, `\crsp `) {
		t.Errorf("group grant = %q", grp)
	}
}
