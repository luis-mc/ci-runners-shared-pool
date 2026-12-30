package agent

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

func TestSpecFromProtoCarriesPackages(t *testing.T) {
	s := SpecFromProto(&agentv1.RunnerSpec{ExtraPackages: []string{"git", "jq"}})
	if len(s.ExtraPackages) != 2 || s.ExtraPackages[1] != "jq" {
		t.Fatalf("%v", s.ExtraPackages)
	}
}

func TestPreparePackages(t *testing.T) {
	var got []string
	l := &link{cfg: Config{InstallPackages: func(_ context.Context, s backend.RunnerSpec) error {
		got = s.ExtraPackages
		return nil
	}}}
	ctx := context.Background()
	if err := l.preparePackages(ctx, backend.RunnerSpec{ExtraPackages: []string{"git; reboot"}}, backend.StartConfig{Registration: "x"}); !errors.Is(err, runners.ErrPackageName) || got != nil {
		t.Fatalf("bad name: %v %v", err, got)
	}
	if err := l.preparePackages(ctx, backend.RunnerSpec{ExtraPackages: []string{"git"}}, backend.StartConfig{Registration: "x"}); err != nil || len(got) != 1 {
		t.Fatalf("persistent: %v %v", err, got)
	}
	got = nil
	if err := l.preparePackages(ctx, backend.RunnerSpec{ExtraPackages: []string{"git"}}, backend.StartConfig{JITConfig: "j"}); err != nil || got != nil {
		t.Fatalf("container installs here: %v %v", err, got)
	}
	none := &link{}
	if err := none.preparePackages(ctx, backend.RunnerSpec{ExtraPackages: []string{"git"}}, backend.StartConfig{Registration: "x"}); err == nil {
		t.Fatal("agent without a hook accepted packages")
	}
}

func TestMachineReportCarriesPackageFailures(t *testing.T) {
	at := time.Unix(100, 0)
	fails := func() []runners.PackageFailure {
		return []runners.PackageFailure{{SetHash: "h", Names: []string{"nope"}, Error: "boom", At: at}}
	}
	rep := buildMachineReport(context.Background(), symSys{goos: "linux"}, &agentv1.Facts{}, nil, fails, at)
	if len(rep.PackageFailures) != 1 || rep.PackageFailures[0].Names[0] != "nope" || rep.PackageFailures[0].FailedUnixMs != at.UnixMilli() {
		t.Fatalf("%+v", rep.PackageFailures)
	}
}

// R5.205: the rule of the repository reaches the agent in the runner spec.
func TestSpecFromProtoCarriesTheJobDatabaseRule(t *testing.T) {
	if !SpecFromProto(&agentv1.RunnerSpec{JobDatabase: true}).JobDatabase {
		t.Fatal("the rule is lost")
	}
	if SpecFromProto(&agentv1.RunnerSpec{}).JobDatabase {
		t.Fatal("the rule is on by default")
	}
}

// LOOK444: the job's need crosses the agent link; an unset field stays unknown.
func TestSpecFromProtoCarriesTheJobNeed(t *testing.T) {
	if SpecFromProto(&agentv1.RunnerSpec{}).Need != nil {
		t.Fatal("an older controller sent no need, which means unknown")
	}
	got := SpecFromProto(&agentv1.RunnerSpec{JobNeed: &agentv1.JobNeed{ServiceImages: []string{"postgres:16"}, Uses: []string{"actions/cache@v4"}}}).Need
	if got == nil || len(got.Images) != 1 || got.Images[0] != "postgres:16" || len(got.Uses) != 1 {
		t.Fatalf("need = %+v", got)
	}
	empty := SpecFromProto(&agentv1.RunnerSpec{JobNeed: &agentv1.JobNeed{}}).Need
	if empty == nil || !empty.Empty() {
		t.Fatalf("a job that needs nothing is known: %+v", empty)
	}
}

func TestSpecFromProtoCarriesTheDockerNeed(t *testing.T) {
	got := SpecFromProto(&agentv1.RunnerSpec{JobNeed: &agentv1.JobNeed{Docker: true, DockerReason: "a run: step calls docker"}}).Need
	if got == nil || !got.Docker || got.DockerWhy != "a run: step calls docker" || got.Empty() {
		t.Fatalf("need = %+v", got)
	}
}
