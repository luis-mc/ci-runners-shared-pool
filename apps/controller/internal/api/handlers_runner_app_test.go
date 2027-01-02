package api

import (
	"testing"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machinehealth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// CRSP848: Git and the runner app each say what is installed, the newest known and whether an update is offered; a program the
// agent did not find is left out, and an unknown newest version is null.
func TestComponentVersions(t *testing.T) {
	vs := &agentv1.VersionHealth{GitVersion: "2.43.0", RunnerAppVersion: "2.329.0"}
	got := *componentVersions(vs, machinehealth.View{LatestGit: "2.52.0", GitUpdateAvailable: true, LatestRunner: "2.329.0"})
	if len(got) != 2 || got[0].Name != "git" || !got[0].UpdateAvailable || got[0].LatestVersion == nil || *got[0].LatestVersion != "2.52.0" {
		t.Fatalf("git: %+v", got)
	}
	if got[1].Name != "runner_app" || got[1].UpdateAvailable || *got[1].InstalledVersion != "2.329.0" {
		t.Fatalf("runner app: %+v", got[1])
	}
	none := *componentVersions(&agentv1.VersionHealth{RunnerAppVersion: "2.329.0"}, machinehealth.View{})
	if len(none) != 1 || none[0].Name != "runner_app" || none[0].LatestVersion != nil || none[0].UpdateAvailable {
		t.Fatalf("no Git, no newest runner: %+v", none)
	}
}

func TestRunnerAppResultMapsEachRunner(t *testing.T) {
	out := runnerAppResult([]runners.UpdateResult{{Name: "r1", Status: runners.UpdateFailed, From: "2.300.0", To: "2.330.0", Reason: "agent offline"}})
	if len(out.Results) != 1 || out.Results[0].Runner != "r1" || out.Results[0].Status != "failed" || *out.Results[0].Reason != "agent offline" {
		t.Fatalf("%+v", out)
	}
	if empty := runnerAppResult(nil); empty.Results == nil {
		t.Fatal("results must be an empty list, not null")
	}
}

// CRSP937: Git that comes from the distribution says so, and its newest version is the package manager's.
func TestComponentVersionsMarksGitFromTheDistribution(t *testing.T) {
	vs := &agentv1.VersionHealth{GitVersion: "2.47.3"}
	got := *componentVersions(vs, machinehealth.View{LatestGit: "2.47.3", GitFromDistribution: true})
	if len(got) != 1 || got[0].UpdateAvailable || got[0].FromDistribution == nil || !*got[0].FromDistribution || *got[0].LatestVersion != "2.47.3" {
		t.Fatalf("%+v", got)
	}
	up := *componentVersions(vs, machinehealth.View{LatestGit: "2.52.0", GitUpdateAvailable: true})
	if up[0].FromDistribution != nil {
		t.Fatalf("an upstream Git is not marked: %+v", up[0])
	}
}
