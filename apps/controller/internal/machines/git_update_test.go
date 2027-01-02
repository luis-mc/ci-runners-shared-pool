package machines_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

func drainedRig(t *testing.T) *compactRig {
	t.Helper()
	r := newCompactRig(t)
	m, _ := r.repo.GetMachine(context.Background(), r.id)
	m.State = machines.StateDrained
	if err := r.repo.UpdateMachine(context.Background(), m); err != nil {
		t.Fatal(err)
	}
	return r
}

// CRSP937: a Git update that the agent ran and that worked says the new version and writes one Activity event.
func TestUpdateGitDone(t *testing.T) {
	r := drainedRig(t)
	r.host.answer = machines.HostOutcome{OK: true, Output: "2.47.3\n"}
	res, err := r.svc.UpdateGit(context.Background(), "owner", r.id)
	if err != nil || !res.OK || res.Version != "2.47.3" || res.Reason != "" {
		t.Fatalf("res %+v err %v", res, err)
	}
	if len(r.host.argv) != 1 || len(r.host.argv[0]) != 1 || r.host.argv[0][0] != machines.GitUpdateCommand {
		t.Fatalf("host got %v", r.host.argv)
	}
	if a := r.audit(); !strings.Contains(a, "machine.component_updated") {
		t.Fatalf("audit %q", a)
	}
}

// CRSP937: the real failure text reaches the result and the Activity, never a bare failure.
func TestUpdateGitFailureCarriesTheRealReason(t *testing.T) {
	r := drainedRig(t)
	r.host.answer = machines.HostOutcome{OK: false, ExitCode: 1, Message: "apt-get could not update Git: E: Unable to locate package git"}
	res, err := r.svc.UpdateGit(context.Background(), "owner", r.id)
	if err != nil || res.OK || res.Reason != "apt-get could not update Git: E: Unable to locate package git" {
		t.Fatalf("res %+v err %v", res, err)
	}
	a := r.audit()
	if !strings.Contains(a, "machine.component_update_failed") || !strings.Contains(a, "Git: apt-get could not update Git: E: Unable to locate package git") {
		t.Fatalf("audit %q", a)
	}
}

func TestUpdateGitFailureWithNoTextStillSaysSomething(t *testing.T) {
	r := drainedRig(t)
	r.host.answer = machines.HostOutcome{OK: false}
	res, _ := r.svc.UpdateGit(context.Background(), "owner", r.id)
	if res.OK || res.Reason == "" {
		t.Fatalf("res %+v", res)
	}
}

// CRSP937: a machine that is not drained, or whose agent cannot answer, fails with the plain reason and an Activity event.
func TestUpdateGitRefusalsAreNamed(t *testing.T) {
	r := newCompactRig(t) // active machine
	res, err := r.svc.UpdateGit(context.Background(), "owner", r.id)
	if err != nil || res.OK || !strings.Contains(res.Reason, "drain the machine first") || strings.HasPrefix(res.Reason, "conflict") {
		t.Fatalf("not drained: %+v err %v", res, err)
	}
	if !strings.Contains(r.audit(), "machine.component_update_failed") {
		t.Fatalf("audit %q", r.audit())
	}
	r2 := drainedRig(t)
	r2.host.err = errors.New("the agent of this machine cannot run host commands yet")
	res, _ = r2.svc.UpdateGit(context.Background(), "owner", r2.id)
	if res.OK || !strings.Contains(res.Reason, "cannot run host commands yet") {
		t.Fatalf("agent error: %+v", res)
	}
}

func TestUpdateGitUnknownMachineIsAnError(t *testing.T) {
	r := drainedRig(t)
	if _, err := r.svc.UpdateGit(context.Background(), "owner", "no-such-machine"); err == nil {
		t.Fatal("want an error for an unknown machine")
	}
}
