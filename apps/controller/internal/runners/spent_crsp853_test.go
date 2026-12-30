package runners

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

func tryRunner(name string) JobRunner {
	return JobRunner{Name: name, MachineID: "m1", Arch: "x64", Backend: "docker",
		Labels: []string{"self-hosted", "linux", "x64"}, Scope: Scope{Kind: "repository", RepositoryID: 1}}
}

func (r *rig) names(t *testing.T) map[string]bool {
	t.Helper()
	left, _ := r.store.ListRunners(context.Background(), Filter{})
	out := map[string]bool{}
	for _, x := range left {
		out[x.Name] = true
	}
	return out
}

func TestTryOf(t *testing.T) {
	for in, want := range map[string]int{"crsp-job-162669540766-1": 1, "crsp-job-163002588898-3": 3, "crsp-job-5": 5, "plain": 0, "x-": 0} {
		if got := tryOf(in); got != want {
			t.Errorf("%s: %d, want %d", in, got, want)
		}
	}
}

// CRSP853: a failed record stays while the job has tries left, goes at the last
// try, and the reason stays in the machine's Activity.
func TestFailedRecordStaysUntilTriesAreSpent(t *testing.T) {
	ctx := context.Background()
	r := newRig(dockerMachine(true))
	r.gh.jitErr = errors.New("GitHub said no")
	for _, n := range []string{"crsp-job-7-1", "crsp-job-8-3"} {
		if _, err := r.svc.StartJobRunner(ctx, tryRunner(n), "demand"); err == nil {
			t.Fatal("start did not fail")
		}
	}
	r.clock = r.clock.Add(SpentRecordGrace + time.Minute)
	n, err := r.svc.RemoveSpentRecords(ctx)
	if err != nil || n != 1 {
		t.Fatalf("removed %d, %v", n, err)
	}
	if got := r.names(t); !got["crsp-job-7-1"] || got["crsp-job-8-3"] {
		t.Fatalf("left %v", got)
	}
	var line string
	for _, e := range r.au.entries {
		if strings.Contains(e, "|runner.auto_removed|m1|") {
			line = e
		}
	}
	if !strings.Contains(line, "crsp-job-8-3") || !strings.Contains(line, "GitHub said no") {
		t.Errorf("Activity line %q must name the runner and keep the reason", line)
	}
	// Nothing retried the earlier try for an hour: it goes too.
	r.clock = r.clock.Add(FailedKeepMax)
	if n, _ := r.svc.RemoveSpentRecords(ctx); n != 1 || len(r.names(t)) != 0 {
		t.Fatalf("old failed record: removed %d, left %v", n, r.names(t))
	}
}

func TestFailedRecordGoesAfterTheMachineStartedAgain(t *testing.T) {
	ctx := context.Background()
	r := newRig(dockerMachine(true))
	r.gh.jitErr = errors.New("GitHub said no")
	if _, err := r.svc.StartJobRunner(ctx, tryRunner("crsp-job-9-1"), "demand"); err == nil {
		t.Fatal("start did not fail")
	}
	r.clock = r.clock.Add(SpentRecordGrace + time.Minute)
	if n, _ := r.svc.RemoveSpentRecords(ctx); n != 0 {
		t.Fatalf("removed %d with no reboot", n)
	}
	r.svc.LastBoot = func(context.Context, string) (time.Time, bool) { return r.clock.Add(-time.Minute), true }
	if n, _ := r.svc.RemoveSpentRecords(ctx); n != 1 {
		t.Fatalf("a reboot since the record was made removed %d", n)
	}
}

// An offline one-job runner whose container is gone: kept while the job has
// tries left, removed with its GitHub registration at the last try or after a
// reboot; a busy one is never touched.
func TestOfflineRunnerGoesAtLastTryOrAfterReboot(t *testing.T) {
	ctx := context.Background()
	r := newRig(dockerMachine(true))
	for _, n := range []string{"crsp-job-1-1", "crsp-job-2-3", "crsp-job-3-3"} {
		if _, err := r.svc.StartJobRunner(ctx, tryRunner(n), "demand"); err != nil {
			t.Fatal(err)
		}
	}
	r.gh.runners = []github.Runner{
		{ID: 4242, Name: "crsp-job-1-1", Status: "offline"},
		{ID: 4243, Name: "crsp-job-2-3", Status: "offline"},
		{ID: 4244, Name: "crsp-job-3-3", Status: "online", Busy: true},
	}
	r.clock = r.clock.Add(SpentRecordGrace + time.Minute)
	n, err := r.svc.RemoveSpentRecords(ctx)
	if err != nil || n != 1 {
		t.Fatalf("removed %d, %v", n, err)
	}
	got := r.names(t)
	if !got["crsp-job-1-1"] || got["crsp-job-2-3"] || !got["crsp-job-3-3"] {
		t.Fatalf("left %v", got)
	}
	if len(r.gh.deleted) != 1 || r.gh.deleted[0] != 4243 {
		t.Errorf("GitHub registrations deleted: %v", r.gh.deleted)
	}
	r.svc.LastBoot = func(context.Context, string) (time.Time, bool) { return r.clock, true }
	if n, _ := r.svc.RemoveSpentRecords(ctx); n != 1 || !r.names(t)["crsp-job-3-3"] {
		t.Fatalf("after the reboot removed %d, left %v (the busy one must stay)", n, r.names(t))
	}
}

// CRSP852, CRSP854: a start that has to wait leaves no failed record, no GitHub
// registration, and no audit line of a failure.
func TestStartThatWaitsLeavesNoFailedRecord(t *testing.T) {
	ctx := context.Background()
	r := newRig(dockerMachine(true))
	r.ag.addErr = &backend.WaitError{Reason: "the CPU budget of this machine has no free CPUs for this container: 2 wanted, 0 free of 3"}
	_, err := r.svc.StartJobRunner(ctx, tryRunner("crsp-job-4-1"), "demand")
	if !backend.IsWait(err) {
		t.Fatalf("err = %v", err)
	}
	if len(r.names(t)) != 0 {
		t.Fatalf("records left: %v", r.names(t))
	}
	if len(r.gh.deleted) != 1 {
		t.Errorf("the registration was not deleted: %v", r.gh.deleted)
	}
	for _, e := range r.au.entries {
		if strings.Contains(e, "add_failed") {
			t.Errorf("a wait was audited as a failure: %s", e)
		}
	}
}
