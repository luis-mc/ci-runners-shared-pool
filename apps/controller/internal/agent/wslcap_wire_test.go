package agent

import (
	"io"
	"log/slog"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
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

type wireWSLOS struct {
	file  string
	downs int
}

func (f *wireWSLOS) ReadConfig() (string, bool, error) { return f.file, f.file != "", nil }
func (f *wireWSLOS) WriteBackup(string) error          { return nil }
func (f *wireWSLOS) WriteConfig(t string) error        { f.file = t; return nil }
func (f *wireWSLOS) RestoreBackup() error              { return nil }
func (f *wireWSLOS) RemoveConfig() error               { return nil }
func (f *wireWSLOS) Shutdown() error                   { f.downs++; return nil }
func (f *wireWSLOS) RunningLinuxJobs() int             { return 0 }
func (f *wireWSLOS) InteractiveSession() (bool, error) { return false, nil }
func (f *wireWSLOS) TotalMemoryBytes() int64           { return 32 << 30 }
func (f *wireWSLOS) LogicalCPUs() int                  { return 16 }

func TestSyncWSLCapOnlyWhereLinuxRunsInWSL(t *testing.T) {
	dockerLinux := map[string]load.Result{
		"docker version": {Out: "27.3.1\n"}, "docker info": {Out: "linux\n"},
	}
	set := machines.Settings{BudgetMemoryPct: 50, BudgetCPUPct: 25}
	for _, c := range []struct {
		name string
		goos string
		out  map[string]load.Result
		want bool
	}{
		{"linux host: nothing", "linux", dockerLinux, false},
		{"windows without an engine: nothing", "windows", nil, false},
		{"windows with Linux containers: reported", "windows", dockerLinux, true},
	} {
		t.Run(c.name, func(t *testing.T) {
			os := &wireWSLOS{}
			l := &link{cfg: Config{Sys: wireSys{goos: c.goos, out: c.out}, WSLCapOS: os, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Gate: NewGate(nil)}}
			r := l.syncWSLCap(set)
			if (r != nil) != c.want {
				t.Fatalf("report = %v", r)
			}
			if c.want && (r.GetState() != WSLCapRestarting || r.GetDesiredMemoryGib() != 16 || r.GetDesiredProcessors() != 4 || os.downs != 1) {
				t.Fatalf("report = %v downs=%d", r, os.downs)
			}
			if !c.want && os.file != "" {
				t.Fatal("a file was written")
			}
		})
	}
}
