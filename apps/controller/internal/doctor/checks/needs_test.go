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
	if f.Fix.Link != "/pool/repositories/o/r#needs" {
		t.Errorf("link = %q, want the needs pane", f.Fix.Link)
	}

	SetNeedsSource(fakeNeeds{scanned: true, results: []needs.Result{{Need: needs.Need{Jobs: []needs.JobRef{{Job: "a"}}}, Status: needs.Ready}}})
	if f := only(t, run(t, env, "workflow.labels"), "workflow.labels"); f.Severity != doctor.OK {
		t.Fatalf("ready needs: %+v", f)
	}

	// Never scanned: the check reads the workflows itself, and still links to the pane.
	SetNeedsSource(fakeNeeds{})
	f = only(t, run(t, env, "workflow.labels"), "workflow.labels")
	if f.Severity != doctor.Fail || !strings.Contains(f.Detail, "ci.yml:7 (job literal)") || f.Fix.Link != "/pool/repositories/o/r#needs" {
		t.Fatalf("not scanned: %+v", f)
	}
}
