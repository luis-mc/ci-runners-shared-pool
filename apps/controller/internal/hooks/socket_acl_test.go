package hooks

import (
	"path/filepath"
	"strings"
	"testing"
)

func TestDefaultSocketWindowsIsOneDataFolder(t *testing.T) {
	env := func(k string) string {
		if k == "PROGRAMDATA" {
			return `D:\PD`
		}
		return ""
	}
	got := strings.ReplaceAll(defaultSocket("windows", env), "/", `\`)
	if got != `D:\PD\crsp\hook\agent.sock` {
		t.Fatalf("socket = %q", got)
	}
	// LC-33: no second crsp* folder beside the data folder.
	dir := WindowsSocketDir(env)
	if filepath.Base(filepath.Dir(dir)) != "crsp" || filepath.Base(filepath.Dir(filepath.Dir(dir))) != "PD" {
		t.Fatalf("socket dir %q is not inside the one crsp data folder", dir)
	}
	if d := WindowsSocketDir(func(string) string { return "" }); !strings.HasPrefix(d, `C:\ProgramData`) {
		t.Fatalf("fallback dir = %q", d)
	}
	if got := defaultSocket("linux", env); got != "/var/run/crsp/agent.sock" {
		t.Fatalf("linux socket = %q", got)
	}
}

func TestSocketACLCommands(t *testing.T) {
	lock := strings.Join(SocketLockCommand(`C:\ProgramData\crsp\hook`), " ")
	for _, want := range []string{"/inheritance:r", "S-1-5-18:(OI)(CI)F", "S-1-5-32-544:(OI)(CI)F"} {
		if !strings.Contains(lock, want) {
			t.Errorf("lock %q lacks %q", lock, want)
		}
	}
	if strings.Contains(lock, "crsp-runners") {
		t.Error("the lock step must not name the runner group")
	}
	grp := strings.Join(SocketGroupCommand(`C:\ProgramData\crsp\hook`, "crsp-runners"), " ")
	if !strings.Contains(grp, "crsp-runners:(OI)(CI)M") || strings.Contains(grp, `\crsp `) {
		t.Errorf("group grant = %q", grp)
	}
}
