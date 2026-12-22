package checks

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
)

type fakeNeeds struct {
	scanned bool
	results []needs.Result
}

func (f fakeNeeds) RepositoryNeeds(context.Context, int64) (bool, []needs.Result, error) {
	return f.scanned, f.results, nil
}

// R5.119: workflow.labels says what the needs pane says and links to it.
func TestWorkflowLabelsUsesNeeds(t *testing.T) {
	t.Cleanup(func() { SetNeedsSource(nil) })
	env, _ := workflowEnv()
	SetNeedsSource(fakeNeeds{scanned: true, results: []needs.Result{
		{Need: needs.Need{OS: "windows", Labels: []string{"self-hosted", "windows"}, Jobs: []needs.JobRef{{Workflow: ".github/workflows/w.yml", Job: "win", Line: 4}}},
			Status: needs.NeedsRunner, Problem: "No machine in the pool runs Windows jobs."},
		{Need: needs.Need{Hosted: true, Labels: []string{"ubuntu-latest"}, Jobs: []needs.JobRef{{Workflow: ".github/workflows/w.yml", Job: "lint", Line: 9}}},
			Status: needs.NotServed},
	}})
	f := only(t, run(t, env, "workflow.labels"), "workflow.labels")
	if f.Severity != doctor.Fail || !strings.Contains(f.Detail, "w.yml:4 (job win) needs [self-hosted, windows]: No machine in the pool runs Windows") {
		t.Fatalf("got %+v", f)
	}
	if strings.Contains(f.Detail, "lint") {
		t.Errorf("a GitHub-hosted job is not a missing runner: %q", f.Detail)
	}
	// LOOK496: one exact action, the place that makes the runner; no machine of that system: Add a machine.
	if f.Fix.Link != "/pool/machines/add" || f.Fix.Button != "Add a machine" {
		t.Errorf("link = %q button = %q, want Add a machine", f.Fix.Link, f.Fix.Button)
	}

	SetNeedsSource(fakeNeeds{scanned: true, results: []needs.Result{{Need: needs.Need{Jobs: []needs.JobRef{{Job: "a"}}}, Status: needs.Ready}}})
	if f := only(t, run(t, env, "workflow.labels"), "workflow.labels"); f.Severity != doctor.OK {
		t.Fatalf("ready needs: %+v", f)
	}

	// Never scanned: the check reads the workflows itself, and still links to the pane.
	SetNeedsSource(fakeNeeds{})
	f = only(t, run(t, env, "workflow.labels"), "workflow.labels")
	if f.Severity != doctor.Fail || !strings.Contains(f.Detail, "ci.yml:7 (job literal)") || f.Fix.Button != "Add a machine" {
		t.Fatalf("not scanned: %+v", f)
	}
}

// LOOK496: the problem of many repositories shares one action: the Runners tab of the machine that can make the runner,
// with no count in the link (the page shows its own).
func TestWorkflowLabelsOpensMachineRunners(t *testing.T) {
	t.Cleanup(func() { SetNeedsSource(nil) })
	env, _ := workflowEnv()
	m := healthyMachine()
	m.ID, m.Name, m.OS = "w1", "GameRoomPC", "windows"
	env.Fleet = &fleet{repos: []doctor.Repository{repo(1, "o/r", nil)}, machines: []doctor.Machine{m}}
	SetNeedsSource(fakeNeeds{scanned: true, results: []needs.Result{
		{Need: needs.Need{OS: "windows", Labels: []string{"self-hosted", "windows"}, Jobs: []needs.JobRef{{Workflow: "w.yml", Job: "win", Line: 4}}},
			Status: needs.NeedsRunner, Problem: "No runner."},
	}})
	f := only(t, run(t, env, "workflow.labels"), "workflow.labels")
	if f.Fix.Link != "/pool/machines/w1?tab=runners&add=1" || f.Fix.Button != "Open GameRoomPC runners" {
		t.Fatalf("got %+v", f.Fix)
	}
	if strings.Contains(f.Fix.Link, "count=") {
		t.Errorf("the link names no count: %q", f.Fix.Link)
	}
}
