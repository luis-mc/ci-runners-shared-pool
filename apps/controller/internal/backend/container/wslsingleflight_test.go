package container

import (
	"context"
	"errors"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/userexec"
)

// hungWSL is a fake exec: docker is not installed and wsl.exe never answers until its context ends. It counts
// the wsl.exe it starts.
type hungWSL struct{ wsl atomic.Int32 }

func (h *hungWSL) Run(c context.Context, cmd sys.Command) (sys.Result, error) {
	if cmd.Name != "wsl" {
		return sys.Result{}, errors.New("not found")
	}
	h.wsl.Add(1)
	<-c.Done()
	return sys.Result{}, c.Err()
}

// OPS147: a hung `wsl --status` is one wsl.exe. The detects after it start no second one, say that WSL does not
// answer (never "not installed"), and the first one is stopped by its own context.
func TestHungWSLProbeIsNeverRespawned(t *testing.T) {
	userexec.ResetGate()
	t.Cleanup(userexec.ResetGate)
	h := &hungWSL{}
	d := &Docker{Cmd: h, GOOS: "windows"}
	for i := 0; i < 6; i++ {
		c, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
		st, err := d.Detect(c)
		cancel()
		if err != nil {
			t.Fatal(err)
		}
		if st.WSL2 != "silent" {
			t.Fatalf("detect %d: WSL2 state %q, want silent", i, st.WSL2)
		}
		if strings.Contains(st.Reason, "not installed") {
			t.Fatalf("detect %d: a silent wsl.exe was called not installed: %q", i, st.Reason)
		}
	}
	if n := h.wsl.Load(); n != 1 {
		t.Fatalf("wsl.exe started %d times, want 1", n)
	}
}

// A program that is not wsl is not held back by the gate.
func TestDockerProbeIsNotGated(t *testing.T) {
	userexec.ResetGate()
	t.Cleanup(userexec.ResetGate)
	d := &Docker{Cmd: &hungWSL{}, GOOS: "linux"}
	st, err := d.Detect(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if st.Present || st.Usable {
		t.Fatalf("status %+v, want no docker", st)
	}
}
