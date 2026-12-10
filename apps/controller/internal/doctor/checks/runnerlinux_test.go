package checks

import (
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// CRSP795: a machine whose Linux runners are all failed fails the check and
// names the fix; one with a usable runner is fine; one without Linux runners is
// not checked.
func TestRunnerLinuxFailsWhenNoLinuxRunnerCanTakeAJob(t *testing.T) {
	mk := func(id, name string, total, usable int) doctor.Machine {
		m := healthyMachine()
		m.ID, m.Name, m.LinuxRunners, m.LinuxRunnersUsable = id, name, total, usable
		return m
	}
	env := doctor.Env{Fleet: &fleet{machines: []doctor.Machine{mk("m1", "fine", 3, 1), mk("m2", "alldown", 2, 0), mk("m3", "windowsonly", 0, 0)}}}
	sev := map[string]doctor.Severity{}
	for _, f := range forCheck(run(t, env, "runner.linux"), "runner.linux") {
		sev[f.Subject.Name] = f.Severity
		if f.Severity == doctor.Fail && (f.Fix.Text == "" || f.Fix.Link != "/pool/machines/m2") {
			t.Errorf("fail without the fix: %+v", f)
		}
	}
	if sev["fine"] != doctor.OK || sev["alldown"] != doctor.Fail {
		t.Fatalf("severities = %v", sev)
	}
	if _, ok := sev["windowsonly"]; ok {
		t.Fatalf("a machine with no Linux runner is not checked: %v", sev)
	}
}
