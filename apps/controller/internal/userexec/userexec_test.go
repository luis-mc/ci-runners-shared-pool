package userexec

import (
	"reflect"
	"testing"
	"unicode/utf16"
)

func TestForUserIsOnlyWslAndDocker(t *testing.T) {
	for p, want := range map[string]bool{
		"wsl": true, "wsl.exe": true, `C:\Windows\System32\WSL.EXE`: true,
		"docker": false, "docker.exe": false, "powershell": false, "shutdown": false, "wslconfig": false, "": false,
	} {
		if got := ForUser(p); got != want {
			t.Errorf("ForUser(%q) = %v, want %v", p, got, want)
		}
	}
}

func block(entries ...string) []uint16 {
	var u []uint16
	for _, e := range entries {
		u = append(u, utf16.Encode([]rune(e))...)
		u = append(u, 0)
	}
	return append(u, 0)
}

func TestParseEnvBlock(t *testing.T) {
	got := parseEnvBlock(block("=C:=C:\\x", "USERPROFILE=C:\\Users\\Luis", "PATH=a;b"))
	want := []string{`USERPROFILE=C:\Users\Luis`, "PATH=a;b"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v want %v", got, want)
	}
}

func TestMergeEnvKeepsTheUsersProfileAndTheCallersOwnValues(t *testing.T) {
	process := []string{`USERPROFILE=C:\Windows\system32\config\systemprofile`, "PATH=sys"}
	user := []string{`USERPROFILE=C:\Users\Luis`, "PATH=user"}
	caller := append(append([]string(nil), process...), "DOCKER_CONFIG=x")
	got := mergeEnv(user, caller, process)
	want := []string{`USERPROFILE=C:\Users\Luis`, "PATH=user", "DOCKER_CONFIG=x"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v want %v", got, want)
	}
	if got := mergeEnv(user, nil, process); !reflect.DeepEqual(got, user) {
		t.Fatalf("nil caller env: %v", got)
	}
}
