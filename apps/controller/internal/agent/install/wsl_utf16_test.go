package install_test

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/depsetup"
)

// utf16le is the bytes `wsl --list --quiet` prints for the lines: a byte order
// mark, then every letter followed by a NUL (captured from wsl.exe 2.x).
func utf16le(lines ...string) []string {
	var out []string
	for i, l := range lines {
		var b strings.Builder
		if i == 0 {
			b.WriteString("\xff\xfe")
		} else {
			b.WriteString("\x00") // the NUL of the \r\0 that ended the line before
		}
		for _, r := range l {
			b.WriteRune(r)
			b.WriteByte(0)
		}
		out = append(out, b.String())
	}
	return out
}

// The crsp distro is found in the UTF-16 output of wsl, also when it is the first line
// (the byte order mark must not hide it): it is not made a second time.
func TestWSLListInUTF16FindsTheCrspDistro(t *testing.T) {
	sys := newFake("windows")
	sys.runFn = func(argv []string, line func(string, string)) int {
		if len(argv) > 2 && argv[1] == "--list" {
			for _, l := range utf16le("crsp-docker", "Ubuntu", "docker-desktop") {
				line("stdout", l)
			}
		}
		return 0
	}
	r, rc := setup(sys, depsetup.MustLoad(), map[string]string{"wsl2": "ok"})
	r.Install(context.Background(), req("docker-in-wsl2"))
	if rc.last().GetOutcome() != "done" {
		t.Fatalf("final = %v", rc.last())
	}
	if sys.ran("wsl", "--install", "-d", "Ubuntu-24.04", "--name", "crsp-docker", "--no-launch") || sys.ran("wsl", "--install", "--no-distribution") {
		t.Errorf("WSL was installed again: %v", sys.runs)
	}
}

// When wsl does not answer, the words say what to do in plain words.
func TestWSLNotAnsweringSaysRestartThisPC(t *testing.T) {
	sys := newFake("windows")
	sys.runFn = func(argv []string, line func(string, string)) int {
		if len(argv) > 2 && argv[1] == "--list" {
			return 1
		}
		return 0
	}
	r, rc := setup(sys, depsetup.MustLoad(), map[string]string{"wsl2": "ok"})
	r.Install(context.Background(), req("docker-in-wsl2"))
	f := rc.last()
	if f.GetOutcome() == "done" || !strings.Contains(f.GetError(), "restart this PC") {
		t.Fatalf("final = %v", f)
	}
}
