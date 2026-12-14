package container

import (
	"context"
	"errors"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// OPS120: a pool container whose process list is stuck in the kernel (a process
// in the D state) cannot be restarted or entered: Docker keeps saying Up, and
// every exec fails. crsp says so plainly and names the one fix, instead of
// "offline" or "stat the pool volumes".

const (
	restartStuck = "Error response from daemon: Cannot restart container crsp-persistent-pool: tried to kill container, but did not receive an exit event"
	execStuck    = "OCI runtime exec failed: exec failed: unable to start container process: failed to open /proc/406/ns/ipc: No such file or directory: unknown"
)

func TestIsPoolWedgedText(t *testing.T) {
	for _, tc := range []struct {
		text string
		want bool
	}{
		{restartStuck, true},
		{execStuck, true},
		{"Error response from daemon: No such container: crsp-persistent-pool", false},
		{"exec failed: failed to open /proc/406/ns/ipc: No such file or directory", true},
		{"cat: /etc/x: No such file or directory", false},
		{"", false},
	} {
		if got := IsPoolWedgedText(tc.text); got != tc.want {
			t.Errorf("IsPoolWedgedText(%q) = %v", tc.text, got)
		}
	}
}

func TestWedgeReasonNamesTheFix(t *testing.T) {
	r := PoolWedgedReason
	for _, want := range []string{"Docker Desktop", "restart", PoolWedgedMarker} {
		if !strings.Contains(strings.ToLower(r), strings.ToLower(want)) {
			t.Errorf("reason lacks %q: %s", want, r)
		}
	}
	if strings.Contains(r, "stat the pool volumes") || strings.Contains(strings.ToLower(r), "offline") {
		t.Errorf("reason is not plain: %s", r)
	}
	if !IsPoolWedgedReason(r) || IsPoolWedgedReason("stat the pool volumes: x") {
		t.Error("the marker must tell the reason from others")
	}
}

type stubEngine struct{ res sys.Result }

func (stubEngine) Detect(context.Context) (Status, error)               { return Status{}, nil }
func (stubEngine) Command(...string) (sys.Command, error)               { return sys.Command{}, nil }
func (s stubEngine) Run(context.Context, ...string) (sys.Result, error) { return s.res, nil }

// A stuck exec or restart comes back as the wedge error, whatever step asked.
func TestRunTurnsAStuckEngineAnswerIntoTheWedgeError(t *testing.T) {
	for _, args := range [][]string{{"exec", PersistentPool, "stat"}, {"restart", PersistentPool}} {
		b := New(sys.Deps{Redact: func(s string) string { return s }}, stubEngine{sys.Result{ExitCode: 1, Stderr: execStuck}}, Config{})
		_, err := b.run(context.Background(), args...)
		var w *PoolWedgedError
		if !errors.As(err, &w) || !IsPoolWedgedReason(err.Error()) {
			t.Fatalf("%v: err = %v", args, err)
		}
		if !b.PoolWedged() {
			t.Errorf("%v: the backend does not say the pool is wedged", args)
		}
	}
}

func TestOwnerCheckOfAWedgedPoolSaysWedgedNotStat(t *testing.T) {
	b := New(sys.Deps{Redact: func(s string) string { return s }}, stubEngine{sys.Result{ExitCode: 1, Stderr: execStuck}}, Config{})
	_, err := b.wrongVolumeOwners(context.Background(), 1001)
	if err == nil || !IsPoolWedgedReason(err.Error()) || strings.Contains(err.Error(), "stat the pool volumes") {
		t.Fatalf("err = %v", err)
	}
}

// A later answer that works clears the state: the owner restarted Docker.
func TestWedgeClearsWhenTheEngineAnswersAgain(t *testing.T) {
	st := &swapEngine{res: sys.Result{ExitCode: 1, Stderr: execStuck}}
	b := New(sys.Deps{Redact: func(s string) string { return s }}, st, Config{})
	_, _ = b.run(context.Background(), "exec", PersistentPool, "true")
	st.res = sys.Result{}
	if _, err := b.run(context.Background(), "exec", PersistentPool, "true"); err != nil {
		t.Fatal(err)
	}
	if b.PoolWedged() {
		t.Error("still wedged after a good answer")
	}
}

type swapEngine struct{ res sys.Result }

func (*swapEngine) Detect(context.Context) (Status, error)               { return Status{}, nil }
func (*swapEngine) Command(...string) (sys.Command, error)               { return sys.Command{}, nil }
func (s *swapEngine) Run(context.Context, ...string) (sys.Result, error) { return s.res, nil }

// limitEngine ends every call the way a killed hung process does: by the
// context, with no engine text.
type limitEngine struct{ calls int }

func (*limitEngine) Detect(context.Context) (Status, error) { return Status{}, nil }
func (*limitEngine) Command(...string) (sys.Command, error) { return sys.Command{}, nil }
func (e *limitEngine) Run(ctx context.Context, _ ...string) (sys.Result, error) {
	e.calls++
	<-ctx.Done()
	return sys.Result{ExitCode: -1}, errors.New("signal: killed")
}

// A call that ends by its deadline, with a probe that also hangs or fails by
// deadline, is the wedge; a probe that answers keeps the original error.
func TestCallEndedByDeadlineIsProbedOnce(t *testing.T) {
	for _, tc := range []struct {
		name      string
		args      []string
		probe     func(context.Context, string) (sys.Result, error)
		wantWedge bool
	}{
		{"exec, probe hangs", []string{"exec", PersistentPool, "sh", "x"}, func(ctx context.Context, _ string) (sys.Result, error) {
			<-ctx.Done()
			return sys.Result{}, ctx.Err()
		}, true},
		{"restart, probe hangs", []string{"restart", PersistentPool}, func(ctx context.Context, _ string) (sys.Result, error) {
			<-ctx.Done()
			return sys.Result{}, errors.New("signal: killed")
		}, true},
		{"stop with flags, probe ends by deadline", []string{"stop", "-t", "30", PersistentPool}, func(context.Context, string) (sys.Result, error) {
			return sys.Result{}, context.DeadlineExceeded
		}, true},
		{"rm, probe shows the wedge text", []string{"rm", "-f", PersistentPool}, func(context.Context, string) (sys.Result, error) {
			return sys.Result{ExitCode: 1, Stderr: execStuck}, nil
		}, true},
		{"inspect, probe answers", []string{"inspect", PersistentPool}, func(context.Context, string) (sys.Result, error) {
			return sys.Result{}, nil
		}, false},
		{"kill, probe fails for another reason", []string{"kill", PersistentPool}, func(context.Context, string) (sys.Result, error) {
			return sys.Result{ExitCode: 1, Stderr: "Error: No such container"}, nil
		}, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			b := New(sys.Deps{Redact: func(s string) string { return s }}, &limitEngine{}, Config{})
			var probes atomic.Int32
			var probed atomic.Value
			b.wedgeProbe = func(ctx context.Context, name string) (sys.Result, error) {
				probes.Add(1)
				probed.Store(name)
				return tc.probe(ctx, name)
			}
			b.wedgeProbeFor = 20 * time.Millisecond
			ctx, cancel := context.WithTimeout(context.Background(), 10*time.Millisecond)
			defer cancel()
			_, err := b.run(ctx, tc.args...)
			if probes.Load() != 1 || probed.Load() != PersistentPool {
				t.Fatalf("probes = %d of %v", probes.Load(), probed.Load())
			}
			var w *PoolWedgedError
			if got := errors.As(err, &w); got != tc.wantWedge {
				t.Fatalf("wedge error = %v, err = %v", got, err)
			}
			if b.PoolWedged() != tc.wantWedge {
				t.Errorf("PoolWedged = %v", b.PoolWedged())
			}
			if !tc.wantWedge && (err == nil || strings.Contains(err.Error(), PoolWedgedMarker)) {
				t.Errorf("the original error must stay: %v", err)
			}
		})
	}
}

// A probe that never ends still ends by its own limit.
func TestProbeCannotHangForEver(t *testing.T) {
	b := New(sys.Deps{Redact: func(s string) string { return s }}, &limitEngine{}, Config{})
	b.wedgeProbeFor = 20 * time.Millisecond
	b.wedgeProbe = func(context.Context, string) (sys.Result, error) { select {} } // ignores its context
	done := make(chan bool, 1)
	go func() { done <- b.probeWedge(PersistentPool) }()
	select {
	case wedged := <-done:
		if !wedged {
			t.Error("a probe that does not answer is the wedge")
		}
	case <-time.After(5 * time.Second):
		t.Fatal("the probe did not end")
	}
}

// An engine error with text and no deadline is not probed.
func TestCallWithoutDeadlineIsNotProbed(t *testing.T) {
	b := New(sys.Deps{Redact: func(s string) string { return s }}, stubEngine{sys.Result{ExitCode: 1, Stderr: "boom"}}, Config{})
	b.wedgeProbe = func(context.Context, string) (sys.Result, error) { t.Fatal("probed"); return sys.Result{}, nil }
	if _, err := b.run(context.Background(), "exec", PersistentPool, "true"); err != nil {
		t.Fatal(err)
	}
}
