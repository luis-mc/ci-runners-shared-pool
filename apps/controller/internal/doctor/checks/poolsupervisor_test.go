package checks

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

type healthSource []doctor.PoolHealthState

func (h healthSource) PoolHealth(context.Context) ([]doctor.PoolHealthState, error) { return h, nil }

// CRSP965: a supervisor that has not ticked for 2 minutes warns, and the fix
// says to restart the pool and, on Windows, to update WSL on soft lockups.
func TestPoolSupervisorWarnsAfterTwoMinutes(t *testing.T) {
	env := doctor.Env{Fleet: &fleet{}, PoolHealth: healthSource{
		{Machine: dnsMachine("stuck"), BeatAge: 50 * time.Minute},
		{Machine: dnsMachine("ok"), BeatAge: 2 * time.Minute},
	}}
	got := map[string]doctor.Finding{}
	for _, f := range run(t, env, "machine.pool.supervisor") {
		got[f.Subject.Name] = f
	}
	w := got["stuck"]
	if w.Severity != doctor.Warn || !strings.Contains(w.Saw, "50 minutes") ||
		!strings.Contains(w.Fix.Text, "docker restart crsp-persistent-pool") || !strings.Contains(w.Fix.Text, "wsl --update when no job runs") {
		t.Fatalf("%+v", w)
	}
	if got["ok"].Severity != doctor.OK {
		t.Fatalf("%+v", got["ok"])
	}
}

func TestKernelLockupIsReportedOnlyWhenTheLogIsReadable(t *testing.T) {
	line := "watchdog: BUG: soft lockup - CPU#3 stuck for 22s! [basename:4711]"
	env := doctor.Env{Fleet: &fleet{}, PoolHealth: healthSource{
		{Machine: dnsMachine("bad"), LogRead: true, Lockups: []string{line}},
		{Machine: dnsMachine("clean"), LogRead: true},
		{Machine: dnsMachine("closed")},
	}}
	got := map[string]doctor.Finding{}
	for _, f := range run(t, env, "machine.kernel.lockup") {
		got[f.Subject.Name] = f
	}
	if len(got) != 2 || got["bad"].Severity != doctor.Warn || got["bad"].Saw != line || !strings.Contains(got["bad"].Fix.Text, "wsl --update") || got["clean"].Severity != doctor.OK {
		t.Fatalf("%+v", got)
	}
}
