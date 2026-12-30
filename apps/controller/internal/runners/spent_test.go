package runners

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// CRSP840: one-job runner records that are finished, failed or not registered
// go after SpentRecordGrace; nothing that takes a job, and no persistent
// runner, is ever removed. The clock is the rig's.
func TestSpentRecordsAreRemovedAfterTheGrace(t *testing.T) {
	ctx := context.Background()
	r := newRig(dockerMachine(true))
	// A persistent runner whose registration is missing: never auto-removed.
	pers := r.add(t)

	// A one-job runner GitHub lists and runs a job: never removed.
	busy, err := r.svc.StartJobRunner(ctx, JobRunner{Name: "crsp-job-1-1", MachineID: "m1", Arch: "x64", Backend: "docker",
		Labels: []string{"self-hosted", "linux", "x64"}, Scope: Scope{Kind: "repository", RepositoryID: 1}}, "demand")
	if err != nil {
		t.Fatal(err)
	}
	// One GitHub no longer lists (its job is done, or it never registered).
	gone, err := r.svc.StartJobRunner(ctx, JobRunner{Name: "crsp-job-2-1", MachineID: "m1", Arch: "x64", Backend: "docker",
		Labels: []string{"self-hosted", "linux", "x64"}, Scope: Scope{Kind: "repository", RepositoryID: 1}}, "demand")
	if err != nil {
		t.Fatal(err)
	}
	// A failed start.
	r.gh.jitErr = errors.New("GitHub said no")
	if _, err := r.svc.StartJobRunner(ctx, JobRunner{Name: "crsp-job-3-3", MachineID: "m1", Arch: "x64", Backend: "docker",
		Labels: []string{"self-hosted", "linux", "x64"}, Scope: Scope{Kind: "repository", RepositoryID: 1}}, "demand"); err == nil {
		t.Fatal("start did not fail")
	}
	r.gh.jitErr = nil
	r.gh.runners = []github.Runner{{ID: 1, Name: busy.Name, Status: "online", Busy: true}}

	// Inside the grace nothing goes.
	r.clock = r.clock.Add(SpentRecordGrace - time.Second)
	if n, err := r.svc.RemoveSpentRecords(ctx); err != nil || n != 0 {
		t.Fatalf("inside the grace: removed %d, %v", n, err)
	}
	r.clock = r.clock.Add(2 * time.Second)
	n, err := r.svc.RemoveSpentRecords(ctx)
	if err != nil || n != 2 {
		t.Fatalf("after the grace: removed %d, %v", n, err)
	}
	left, _ := r.store.ListRunners(ctx, Filter{})
	names := map[string]bool{}
	for _, x := range left {
		names[x.Name] = true
	}
	if !names[busy.Name] || !names[pers.Name] || names[gone.Name] || len(left) != 2 {
		t.Fatalf("left %v", names)
	}
	var audited []string
	for _, e := range r.au.entries {
		if strings.Contains(e, "|runner.auto_removed|") {
			audited = append(audited, e)
		}
	}
	if len(audited) != 2 || !strings.Contains(strings.Join(audited, "\n"), gone.Name) {
		t.Fatalf("audit lines %v", audited)
	}
	// The record of the runner that was cleaned went through the agent too.
	if len(r.ag.folders) != 1 {
		t.Errorf("clean-up calls %v", r.ag.folders)
	}
	// A second pass finds nothing.
	if n, _ := r.svc.RemoveSpentRecords(ctx); n != 0 {
		t.Fatalf("second pass removed %d", n)
	}
}

// A GitHub list that cannot be read never removes a record (fail closed).
func TestSpentRecordsAreKeptWhenGitHubCannotBeRead(t *testing.T) {
	ctx := context.Background()
	r := newRig(dockerMachine(true))
	if _, err := r.svc.StartJobRunner(ctx, jobRunner(), "demand"); err != nil {
		t.Fatal(err)
	}
	r.gh.listErr = errors.New("rate limited")
	r.clock = r.clock.Add(time.Hour)
	if n, _ := r.svc.RemoveSpentRecords(ctx); n != 0 {
		t.Fatalf("removed %d with GitHub unreadable", n)
	}
}

// A clean-up that fails keeps the record, and the next pass tries again.
func TestSpentRecordKeptWhenCleanUpFails(t *testing.T) {
	ctx := context.Background()
	r := newRig(dockerMachine(true))
	if _, err := r.svc.StartJobRunner(ctx, jobRunner(), "demand"); err != nil {
		t.Fatal(err)
	}
	r.clock = r.clock.Add(time.Hour)
	r.ag.cleanErr = errors.New("agent offline")
	if n, err := r.svc.RemoveSpentRecords(ctx); n != 0 || err == nil {
		t.Fatalf("removed %d, err %v", n, err)
	}
	r.ag.cleanErr = nil
	if n, err := r.svc.RemoveSpentRecords(ctx); n != 1 || err != nil {
		t.Fatalf("retry removed %d, err %v", n, err)
	}
}
