package guestsvc

import (
	"context"
	"errors"
	"net"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/vmguest"
)

type pipeListener struct{ c chan net.Conn }

func (p pipeListener) Accept() (net.Conn, error) {
	c, ok := <-p.c
	if !ok {
		return nil, net.ErrClosed
	}
	return c, nil
}
func (p pipeListener) Close() error   { return nil }
func (p pipeListener) Addr() net.Addr { return nil }

func TestRunServesOneJob(t *testing.T) {
	host, guest := net.Pipe()
	ln := pipeListener{c: make(chan net.Conn, 1)}
	ln.c <- guest
	var got vmguest.Job
	done := make(chan error, 1)
	go func() {
		done <- Run(context.Background(), Deps{
			Listen: func() (net.Listener, error) { return ln, nil },
			VMID:   func() (string, error) { return "vm-9", nil },
			RunRunner: func(_ context.Context, j vmguest.Job, log func(string, string)) vmguest.Result {
				got = j
				log("info", "runner up")
				return vmguest.Result{ExitCode: 3}
			},
		})
	}()
	s, err := vmguest.Hello(host, "vm-9", time.Second)
	if err != nil {
		t.Fatal(err)
	}
	if err := s.SendJob(vmguest.Job{JITConfig: "j", CPUs: 2, MemoryMB: 4096}); err != nil {
		t.Fatal(err)
	}
	res, err := s.Follow(context.Background(), nil)
	if err != nil || res.ExitCode != 3 {
		t.Fatalf("%v %+v", err, res)
	}
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	if got.CPUs != 2 {
		t.Fatalf("%+v", got)
	}
}

func TestRunRefusesOutsideAVM(t *testing.T) {
	if err := Run(context.Background(), Deps{}); err == nil {
		t.Fatal("want error")
	}
}

// R6.2: the JIT config goes in the runner's environment only.
func TestEnvHasJITAndSize(t *testing.T) {
	env := Env([]string{"A=1"}, vmguest.Job{JITConfig: "cfg", CPUs: 4, MemoryMB: 8192, CacheDisk: true, Env: map[string]string{"X": "y"}})
	joined := strings.Join(env, "\n")
	for _, want := range []string{"A=1", "ACTIONS_RUNNER_INPUT_JITCONFIG=cfg", "CI_MAX_PARALLEL=4", "CRSP_JOB_MEMORY_MB=8192", "CI_TOOLS_DIR=", "X=y"} {
		if !strings.Contains(joined, want) {
			t.Fatalf("env lacks %q", want)
		}
	}
	if strings.Contains(strings.Join(Env(nil, vmguest.Job{JITConfig: "c"}), "\n"), "CI_TOOLS_DIR") {
		t.Fatal("cache variables without a cache disk")
	}
}

// CRSP895: a cache disk that cannot be mounted is a miss, not a failed job.
func TestPrepareCache(t *testing.T) {
	var lines []string
	log := func(_, m string) { lines = append(lines, m) }
	saved := MountCache
	defer func() { MountCache = saved }()

	MountCache = nil
	if j := PrepareCache(context.Background(), vmguest.Job{CacheDisk: true}, log); j.CacheDisk || len(lines) != 1 {
		t.Fatalf("no mount: %+v %v", j, lines)
	}
	MountCache = func(context.Context) error { return errors.New("boom") }
	if j := PrepareCache(context.Background(), vmguest.Job{CacheDisk: true}, log); j.CacheDisk || len(lines) != 2 {
		t.Fatalf("failed mount: %+v %v", j, lines)
	}
	MountCache = func(context.Context) error { return nil }
	if j := PrepareCache(context.Background(), vmguest.Job{CacheDisk: true}, log); !j.CacheDisk {
		t.Fatal("a good mount dropped the cache")
	}
	if j := PrepareCache(context.Background(), vmguest.Job{}, log); j.CacheDisk {
		t.Fatal("no cache asked, one given")
	}
}
