package container

import (
	"context"
	"errors"
	"strings"
	"testing"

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
