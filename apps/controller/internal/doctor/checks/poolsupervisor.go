package checks

import (
	"context"
	"fmt"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// CRSP965: one command of the pool supervisor was caught in a kernel soft lockup
// and never returned, and no runner was managed. machine.pool.supervisor warns
// when the supervisor has not ticked for poolSupervisorStale;
// machine.kernel.lockup names the lockups the kernel logged. Both only read.

// poolSupervisorStale is agent.SupervisorStale: the checks do not import the agent.
const poolSupervisorStale = 2 * time.Minute

func poolHealth(ctx context.Context, env doctor.Env, check, what string, each func(doctor.PoolHealthState, doctor.Finding) (doctor.Finding, bool)) []doctor.Finding {
	if env.PoolHealth == nil {
		return []doctor.Finding{skip(check, controllerSubject, what+" is not reported", "No agent reports its runner pool, so it was not checked.")}
	}
	sts, err := env.PoolHealth.PoolHealth(ctx)
	if err != nil {
		return []doctor.Finding{skipFor(check, controllerSubject, what, err)}
	}
	var out []doctor.Finding
	for _, s := range sts {
		if !env.InScopeMachine(s.Machine) {
			continue
		}
		if f, ok := each(s, doctor.Finding{Check: check, Subject: machineSubject(s.Machine), Milestone: M1}); ok {
			out = append(out, f)
		}
	}
	if len(out) == 0 {
		return []doctor.Finding{skip(check, controllerSubject, what+" has nothing to read", "No machine reported it, so it was not checked.")}
	}
	return out
}

func machinePoolSupervisor(ctx context.Context, env doctor.Env) []doctor.Finding {
	return poolHealth(ctx, env, "machine.pool.supervisor", "The pool supervisor", func(s doctor.PoolHealthState, f doctor.Finding) (doctor.Finding, bool) {
		if s.BeatAge <= poolSupervisorStale {
			f.Severity, f.Title = doctor.OK, "The pool supervisor on "+s.Machine.Name+" is working"
			return f, true
		}
		f.Severity = doctor.Warn
		f.Title = "The pool supervisor on " + s.Machine.Name + " has stopped working"
		f.Saw = fmt.Sprintf("Its last round was %s ago. It does one every few seconds.", plural(int(s.BeatAge/time.Minute), "minute"))
		f.Detail = "Runners that end are not started again, and new or removed runners are not seen."
		f.Fix = doctor.Fix{Text: "Restart the pool when no job runs: docker restart crsp-persistent-pool.", Link: machineLink(s.Machine)}
		if s.Machine.OS == "windows" {
			f.Fix.Text += " If the kernel log shows soft lockups, update WSL with wsl --update when no job runs."
		}
		return f, true
	})
}

func machineKernelLockup(ctx context.Context, env doctor.Env) []doctor.Finding {
	return poolHealth(ctx, env, "machine.kernel.lockup", "The kernel log", func(s doctor.PoolHealthState, f doctor.Finding) (doctor.Finding, bool) {
		if !s.LogRead {
			return f, false
		}
		if len(s.Lockups) == 0 {
			f.Severity, f.Title = doctor.OK, "No kernel lockups on "+s.Machine.Name
			return f, true
		}
		f.Severity = doctor.Warn
		f.Title = "The kernel of " + s.Machine.Name + " locked up under a crsp process"
		f.Saw = s.Lockups[len(s.Lockups)-1]
		f.Detail = "A process caught in it never returns, so a runner or its job can stand still."
		f.Fix = doctor.Fix{Text: "Update the kernel of this machine when no job runs, then restart it.", Link: machineLink(s.Machine)}
		if s.Machine.OS == "windows" {
			f.Fix.Text = "Update WSL with wsl --update when no job runs, then restart the pool."
		}
		return f, true
	})
}
