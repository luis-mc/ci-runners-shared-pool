package checks

import (
	"context"
	"strconv"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/consolepath"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// machine.runner.oldlimit: "Runners are running slowly after the update" (CRSP832, words CRSP838). After an update, a runner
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
			f.Severity, f.Title = doctor.OK, "Runners on "+s.Machine.Name+" run at full speed"
			out = append(out, f)
			continue
		}
		f.Severity = doctor.Fail
		// Words for a person (CRSP838, CORE-3, CORE-4): the headline, one line of why, the count; the service names
		// stay in the details.
		f.Title = "Runners on " + s.Machine.Name + " are running slowly after the update"
		f.Saw = plural(len(s.Stuck), "runner") + " on " + s.Machine.Name + " still run under the old limit."
		if s.CPUPct > 0 {
			f.Saw += " They may use " + strconv.Itoa(s.CPUPct) + "% of the CPU."
		}
		if s.Time {
			f.Saw += " The limit also stops a process after a set time."
		}
		f.Detail = "An update left them under an old speed limit, so jobs can run 20 to 100 times slower. Restarting the computer also clears it. Services: " +
			strings.Join(s.Stuck, ", ") + "."
		f.Fix = doctor.Fix{Text: "crsp starts its own runners on " + s.Machine.Name + " again. No other program is touched, and a runner with a job running waits."}
		if s.Machine.IsController {
			// CRSP908: starting the runners again changes nothing on the PC that runs the controller, so no button
			// for it; the service restart of Settings, Updates is what clears it.
			f.Fix = doctor.Fix{
				Text:   "Restart the crsp service from Settings, Updates. Restarting the computer also clears it.",
				Link:   consolepath.SettingsUpdates,
				Button: "Open Updates",
			}
		}
		out = append(out, f)
	}
	if len(out) == 0 {
		return []doctor.Finding{skip("machine.runner.oldlimit", controllerSubject, "No runner service to check", "No machine reported a runner service, so old limits were not checked.")}
	}
	return out
}
