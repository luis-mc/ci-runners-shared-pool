package checks

import (
	"strings"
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

// OPS120: a wedged pool container is named, with the one fix, even while a
// runner row still looks usable; Repair is not offered as the fix.
func TestRunnerLinuxNamesAStuckDockerAndItsFix(t *testing.T) {
	m := healthyMachine()
	m.ID, m.Name, m.LinuxRunners, m.LinuxRunnersUsable, m.LinuxPoolWedged = "m1", "box", 2, 1, true
	env := doctor.Env{Fleet: &fleet{machines: []doctor.Machine{m}}}
	got := forCheck(run(t, env, "runner.linux"), "runner.linux")
	if len(got) != 1 || got[0].Severity != doctor.Fail {
		t.Fatalf("findings = %+v", got)
	}
	f := got[0]
	if !strings.Contains(f.Title, "Docker is stuck") || !strings.Contains(f.Fix.Text, "Restart Docker Desktop") {
		t.Errorf("not plain: %+v", f)
	}
	if strings.Contains(f.Fix.Text, "Repair") || strings.Contains(strings.ToLower(f.Title), "offline") {
		t.Errorf("wrong fix or word: %+v", f)
	}
}
