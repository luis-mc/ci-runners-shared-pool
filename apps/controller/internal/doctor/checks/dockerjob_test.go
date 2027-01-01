package checks

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

type dockerJobsFake []DockerJobsProbe

func (d dockerJobsFake) DockerJobs(context.Context) ([]DockerJobsProbe, error) { return d, nil }

func TestDockerJobsCheckPerCause(t *testing.T) {
	causes := []string{"user-namespaces", "apparmor-userns", "no-tun", "cgroup-v1", "no-image", "small-share", "other"}
	var ps []DockerJobsProbe
	ps = append(ps, DockerJobsProbe{MachineID: "m0", MachineName: "good", Able: true}, DockerJobsProbe{MachineID: "mc", MachineName: "new", Cause: "checking"})
	for _, c := range causes {
		ps = append(ps, DockerJobsProbe{MachineID: "m-" + c, MachineName: "box-" + c, Cause: c, Reason: "reason of " + c})
	}
	chk := DockerJobsCheck(dockerJobsFake(ps))
	got := chk.Run(context.Background(), doctor.Env{})
	if len(got) != len(ps) {
		t.Fatalf("%d findings for %d machines", len(got), len(ps))
	}
	if got[0].Severity != doctor.OK || got[1].Severity != doctor.Skip {
		t.Errorf("able and checking: %v %v", got[0].Severity, got[1].Severity)
	}
	seen := map[string]bool{}
	for i, c := range causes {
		f := got[i+2]
		if f.Severity != doctor.Warn || f.Saw != "reason of "+c || f.Fix.Text != dockerJobsFixes[c] || !strings.Contains(f.Title, "cannot give") {
			t.Errorf("%s: %+v", c, f)
		}
		if seen[f.Fix.Text] {
			t.Errorf("two causes share a fix: %s", f.Fix.Text)
		}
		seen[f.Fix.Text] = true
	}
}
