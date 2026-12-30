package runners

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// CRSP844: a start that failed with the runner's log keeps the log and the exit
// code on the runner record; the reason stays the one-line summary.
func TestFailedStartKeepsTheRunnerLogOnTheRecord(t *testing.T) {
	r := newRig(machine("linux", "x64", true))
	code := 126
	r.ag.addErr = &backend.StartError{Summary: "start: ./run.sh ended with exit code 126", LogTail: "./run.sh: Permission denied", ExitCode: &code}
	if _, err := r.svc.StartJobRunner(context.Background(), jobRunner(), "u"); err == nil {
		t.Fatal("want the start error")
	}
	var rec Record
	for _, x := range r.store.runners {
		rec = x
	}
	if rec.State != Failed || rec.Reason != "start: ./run.sh ended with exit code 126" || strings.Contains(rec.Reason, "\n") {
		t.Fatalf("reason = %q state %s", rec.Reason, rec.State)
	}
	if rec.LastLog != "./run.sh: Permission denied" || rec.LastExitCode == nil || *rec.LastExitCode != 126 {
		t.Fatalf("log %q exit %v", rec.LastLog, rec.LastExitCode)
	}
}

// The agent link carries the error as text: it is read back the same way.
func TestFailedStartKeepsTheLogOfAnErrorThatCameAsText(t *testing.T) {
	r := newRig(machine("linux", "x64", true))
	code := 1
	text := (&backend.StartError{Summary: "start: boom", LogTail: "a\nb", ExitCode: &code}).Error()
	r.ag.addErr = &textError{text}
	_, _ = r.svc.StartJobRunner(context.Background(), jobRunner(), "u")
	for _, rec := range r.store.runners {
		if rec.Reason != "start: boom" || rec.LastLog != "a\nb" || rec.LastExitCode == nil || *rec.LastExitCode != 1 {
			t.Fatalf("%+v", rec)
		}
	}
}

func TestFailedStartWithAPlainErrorHasNoLog(t *testing.T) {
	r := newRig(machine("linux", "x64", true))
	r.ag.addErr = &textError{"boom"}
	_, _ = r.svc.StartJobRunner(context.Background(), jobRunner(), "u")
	for _, rec := range r.store.runners {
		if rec.Reason != "boom" || rec.LastLog != "" || rec.LastExitCode != nil {
			t.Fatalf("%+v", rec)
		}
	}
}

type textError struct{ s string }

func (e *textError) Error() string { return e.s }
