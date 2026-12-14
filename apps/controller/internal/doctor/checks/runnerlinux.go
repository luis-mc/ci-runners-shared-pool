package checks

import (
	"context"
	"fmt"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// runnerLinux: a machine whose Linux pool runners are all failed takes no Linux
// job, whatever its row says. The finding names the machine and the fix the
// console offers: Repair on the runner, or Remove it and add it again (CRSP795).
func runnerLinux(ctx context.Context, env doctor.Env) []doctor.Finding {
	ms, errs := scopedMachines(ctx, env, "runner.linux")
	if errs != nil {
		return errs
	}
	var out []doctor.Finding
	for _, m := range ms {
		if m.LinuxRunners == 0 || machineDrained(m) {
			continue
		}
		f := doctor.Finding{Check: "runner.linux", Subject: machineSubject(m), Severity: doctor.OK,
			Title: fmt.Sprintf("%s: %d of %d Linux runners can take a job", m.Name, m.LinuxRunnersUsable, m.LinuxRunners)}
		if m.LinuxPoolWedged {
			// OPS120: the one fix is Docker Desktop; Repair and Remove do not help.
			f.Severity = doctor.Fail
			f.Title = fmt.Sprintf("%s takes no Linux job: Docker is stuck", m.Name)
			f.Detail = "A process in the Linux pool cannot be ended, so the pool container does not answer. Docker still says it is running. Repair on a runner does not help."
			f.Fix = doctor.Fix{Text: fmt.Sprintf("Restart Docker Desktop on %s (quit it and start it again). crsp starts the Linux runners again by itself afterwards.", m.Name), Link: machineLink(m)}
		} else if m.LinuxRunnersUsable == 0 {
			f.Severity = doctor.Fail
			f.Title = fmt.Sprintf("%s takes no Linux job: all %d Linux runners are failed", m.Name, m.LinuxRunners)
			f.Detail = "Every Linux runner of this machine is failed or going away, so Linux jobs wait in the queue even when the machine says it takes jobs."
			f.Fix = doctor.Fix{Text: fmt.Sprintf("On the machine page open Runners and press Repair on each failed runner. If Repair does not help, Remove the runner and add it again on %s.", m.Name), Link: machineLink(m)}
		}
		out = append(out, f)
	}
	return out
}
