package checks

import (
	"context"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// machine.runner.oldlimit: "Runner services stuck in an old limit" (CRSP832). After an update, a runner
// service can stand in a Windows job that an older process made, with a limit that is not crsp's. The runner
// then runs 20 to 100 times slower until the PC restarts. A process cannot leave a job; the fix starts crsp's
// own runner services again, and only those. The check only reads.

func machineRunnerOldLimit(ctx context.Context, env doctor.Env) []doctor.Finding {
	if env.RunnerLimits == nil {
		return []doctor.Finding{skip("machine.runner.oldlimit", controllerSubject, "Runner service limits are not reported", "No agent reports the Windows jobs of its runner services, so they were not checked.")}
	}
	sts, err := env.RunnerLimits.RunnerLimits(ctx)
	if err != nil {
		return []doctor.Finding{skipFor("machine.runner.oldlimit", controllerSubject, "Runner service limits", err)}
	}
	var out []doctor.Finding
	for _, s := range sts {
		if !env.InScopeMachine(s.Machine) || s.Services == 0 {
			continue
		}
		f := doctor.Finding{Check: "machine.runner.oldlimit", Subject: machineSubject(s.Machine), Milestone: M1}
		if len(s.Stuck) == 0 {
			f.Severity, f.Title = doctor.OK, "Runner services on "+s.Machine.Name+" are not held by an old limit"
			out = append(out, f)
			continue
		}
		f.Severity = doctor.Fail
		f.Title = "Runner services on " + s.Machine.Name + " are stuck in an old limit"
		f.Saw = plural(len(s.Stuck), "runner service") + " on " + s.Machine.Name + " stand in an old Windows limit: " + strings.Join(s.Stuck, ", ") + "."
		f.Detail = "An update left these services inside a Windows job from before it. Jobs on them can run 20 to 100 times slower until they are started again. " +
			"Restarting the computer also clears it."
		f.Fix = doctor.Fix{Text: "Start crsp's runner services again. Other programs are not touched, and a service with a job running waits."}
		out = append(out, f)
	}
	if len(out) == 0 {
		return []doctor.Finding{skip("machine.runner.oldlimit", controllerSubject, "No runner service to check", "No machine reported a runner service, so old limits were not checked.")}
	}
	return out
}
