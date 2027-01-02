package agent

import (
	"io"
	"log/slog"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
)

// wireSys answers GOOS and Run only; any other call would panic on the nil
// embedded Sys, which proves the wiring touches nothing else.
type wireSys struct {
	Sys
	goos string
	out  map[string]load.Result
}

func (w wireSys) GOOS() string { return w.goos }
func (w wireSys) Run(argv []string) (load.Result, bool) {
	r, ok := w.out[argv[0]+" "+argv[1]]
	return r, ok
}

// wireWSLOS answers reads only; a write or a restart panics on the nil embedded
// WSLCapOS.
type wireWSLOS struct {
	WSLCapOS
	file string
}

func (f wireWSLOS) ReadConfig() (string, bool, error) { return f.file, f.file != "", nil }

func TestReadWSLCapOnlyReads(t *testing.T) {
	dockerLinux := map[string]load.Result{
		"docker version": {Out: "27.3.1\n"}, "docker info": {Out: "linux\n"},
	}
	const set = "[wsl2]\nmemory=16GB\nprocessors=4\n"
	for _, c := range []struct {
		name string
		goos string
		out  map[string]load.Result
		file string
		want bool
	}{
		{"linux host: nothing", "linux", dockerLinux, set, false},
		{"windows without an engine: nothing", "windows", nil, set, false},
		{"windows, the file sets no memory: nothing", "windows", dockerLinux, "[wsl2]\nswap=0\n", false},
		{"windows without a file: nothing", "windows", dockerLinux, "", false},
		{"windows with Linux containers: the cap is reported", "windows", dockerLinux, set, true},
	} {
		t.Run(c.name, func(t *testing.T) {
			l := &link{cfg: Config{Sys: wireSys{goos: c.goos, out: c.out}, WSLCapOS: wireWSLOS{file: c.file}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Gate: NewGate(nil)}}
			r := l.readWSLCap()
			if (r != nil) != c.want {
				t.Fatalf("report = %v", r)
			}
			if c.want && (r.GetState() != WSLCapApplied || r.GetAppliedMemoryGib() != 16 || r.GetDesiredMemoryGib() != 16 || r.GetAppliedProcessors() != 4) {
				t.Fatalf("report = %v", r)
			}
		})
	}
}
