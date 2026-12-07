package windows

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// fakeSC answers sc.exe from a small model of one Windows service.
type fakeSC struct {
	exists, marked bool
	state          int // 1 stopped, 4 running
	stopsAfter     int // queries before a stop shows stopped; -1 never
	stopQueries    int
	goneAfter      int // queries after delete before it leaves; -1 never
	goneQueries    int
	stopped        bool
	deleted        bool
	display, path  string
	calls          []string
}

func (f *fakeSC) Run(_ context.Context, c sys.Command) (sys.Result, error) {
	f.calls = append(f.calls, c.Name+" "+strings.Join(c.Args, " "))
	if c.Name == "taskkill.exe" {
		f.state = 1
		return sys.Result{}, nil
	}
	if c.Name != "sc.exe" {
		return sys.Result{}, nil
	}
	switch c.Args[0] {
	case "queryex":
		if !f.exists {
			return sys.Result{ExitCode: scNotExist}, nil
		}
		if f.deleted {
			f.goneQueries++
			if f.goneAfter >= 0 && f.goneQueries > f.goneAfter {
				f.exists = false
				return sys.Result{ExitCode: scNotExist}, nil
			}
		}
		if f.stopped && f.state != 1 {
			f.stopQueries++
			if f.stopsAfter >= 0 && f.stopQueries > f.stopsAfter {
				f.state = 1
			}
		}
		return sys.Result{Stdout: "        STATE              : " + string(rune('0'+f.state)) + "  X\r\n        PID                : 4242\r\n"}, nil
	case "qc":
		return sys.Result{Stdout: "        BINARY_PATH_NAME   : \"" + f.path + "\"\r\n        DISPLAY_NAME       : " + f.display + "\r\n"}, nil
	case "stop":
		f.stopped = true
		return sys.Result{}, nil
	case "delete":
		f.deleted = true
		return sys.Result{}, nil
	}
	return sys.Result{}, nil
}

func scBackend(f *fakeSC) *Backend {
	b := New(sys.Deps{Cmd: f, Sleep: func(context.Context, time.Duration) {}}, Config{Root: `C:\ProgramData\crsp\runners`})
	return b
}

const svcName = "actions.runner.luis-mc-moobable.gameroompc-win-1-r1298239042"

func TestSCRemovesOwnRunningService(t *testing.T) {
	f := &fakeSC{exists: true, state: 4, stopsAfter: 2, goneAfter: 3, display: "CRSP runner gameroompc-win-1-r1298239042", path: `C:\ProgramData\crsp\runners\gameroompc-win-1-r1298239042\bin\RunnerService.exe`}
	if err := scBackend(f).removeOwnServiceSC(context.Background(), svcName); err != nil {
		t.Fatal(err)
	}
	if !f.stopped || !f.deleted || f.exists {
		t.Fatalf("stopped=%v deleted=%v exists=%v calls=%v", f.stopped, f.deleted, f.exists, f.calls)
	}
}

func TestSCAbsentDoesNothing(t *testing.T) {
	f := &fakeSC{}
	if err := scBackend(f).removeOwnServiceSC(context.Background(), svcName); err != nil {
		t.Fatal(err)
	}
	if f.deleted || f.stopped {
		t.Fatal("nothing to remove")
	}
}

func TestSCForeignNeverTouched(t *testing.T) {
	f := &fakeSC{exists: true, state: 4, display: "Other thing", path: `C:\Tools\other.exe`}
	err := scBackend(f).removeOwnServiceSC(context.Background(), svcName)
	if !errors.Is(err, ErrServiceForeign) {
		t.Fatalf("err = %v", err)
	}
	if f.stopped || f.deleted {
		t.Fatal("foreign service touched")
	}
}

func TestSCOwnByFolderWithOtherDisplay(t *testing.T) {
	f := &fakeSC{exists: true, state: 1, goneAfter: 0, display: "x", path: `c:\programdata\crsp\runners\a\bin\RunnerService.exe`}
	if err := scBackend(f).removeOwnServiceSC(context.Background(), svcName); err != nil {
		t.Fatal(err)
	}
	if !f.deleted || f.stopped {
		t.Fatalf("stopped=%v deleted=%v", f.stopped, f.deleted)
	}
}

func TestSCMarkedForDeletionStuck(t *testing.T) {
	f := &fakeSC{exists: true, state: 1, goneAfter: -1, display: "CRSP runner x", path: `C:\x`}
	err := scBackend(f).removeOwnServiceSC(context.Background(), svcName)
	if !errors.Is(err, ErrServiceStuck) {
		t.Fatalf("err = %v", err)
	}
}

func TestSCStuckStopEndsProcess(t *testing.T) {
	f := &fakeSC{exists: true, state: 4, stopsAfter: -1, goneAfter: 0, display: "CRSP runner x", path: `C:\x`}
	if err := scBackend(f).removeOwnServiceSC(context.Background(), svcName); err != nil {
		t.Fatal(err)
	}
	killed := false
	for _, c := range f.calls {
		if c == "taskkill.exe /PID 4242 /F" {
			killed = true
		}
	}
	if !killed || !f.deleted {
		t.Fatalf("killed=%v deleted=%v calls=%v", killed, f.deleted, f.calls)
	}
}
