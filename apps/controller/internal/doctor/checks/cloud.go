package checks

// The AWS machine rows of the doctor (CRSP883, decision 0010). They appear only while AWS is connected: a controller
// that never connected AWS shows no AWS row (the AWS row stays off unless connected). The checks only read.

import (
	"context"
	"fmt"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// CloudMachineStatus is one AWS machine as the doctor reads it.
type CloudMachineStatus struct {
	ID, Name string
	// Running is true while an instance exists for the machine.
	Running bool
	// Joined is true when the pool has a machine of this name that reported in.
	Joined bool
	// Since is when the instance was started.
	Since time.Time
}

// CloudStatus is what the doctor reads of the AWS connection and its machines.
type CloudStatus struct {
	// Connected is false when AWS is not connected; the checks then give no row.
	Connected bool
	// Expiring and Reason describe a connection whose last test is old or failed.
	Expiring bool
	Failed   bool
	Reason   string
	SpentUSD float64
	LimitUSD float64
	Machines []CloudMachineStatus
}

// CloudSource reads the AWS status, or returns an error when it cannot.
type CloudSource interface {
	CloudStatus(ctx context.Context) (CloudStatus, error)
}

// joinGrace is how long a new instance may take to join the pool before the doctor says it has not.
const joinGrace = 10 * time.Minute

// CloudChecks are the three AWS checks, for the list of extra checks.
func CloudChecks(src CloudSource, now func() time.Time) []doctor.Check {
	read := func(ctx context.Context, id string) (CloudStatus, []doctor.Finding) {
		st, err := src.CloudStatus(ctx)
		if err != nil {
			return st, []doctor.Finding{skipFor(id, controllerSubject, "The AWS connection", err)}
		}
		return st, nil
	}
	return []doctor.Check{
		doctor.NewCheck("cloud.connection", doctor.GroupController, M2, false, func(ctx context.Context, _ doctor.Env) []doctor.Finding {
			const id = "cloud.connection"
			st, out := read(ctx, id)
			if out != nil || !st.Connected {
				return out
			}
			f := doctor.Finding{Check: id, Subject: controllerSubject}
			switch {
			case st.Failed:
				f.Severity, f.Title = doctor.Fail, "AWS did not pass its connection test"
				f.Saw = st.Reason
				f.Fix = doctor.Fix{Text: "Open Setup, then AWS, and press Check again. If it fails again, apply the stack file again in AWS."}
			case st.Expiring:
				f.Severity, f.Title = doctor.Warn, "AWS was not tested for a day"
				f.Saw = "The last connection test is more than 24 hours old."
				f.Fix = doctor.Fix{Text: "Open Setup, then AWS, and press Check again."}
			default:
				f.Severity, f.Title = doctor.OK, "AWS is connected"
			}
			return []doctor.Finding{f}
		}),
		doctor.NewCheck("cloud.cost", doctor.GroupController, M2, false, func(ctx context.Context, _ doctor.Env) []doctor.Finding {
			const id = "cloud.cost"
			st, out := read(ctx, id)
			if out != nil || !st.Connected || st.LimitUSD <= 0 {
				return out
			}
			f := doctor.Finding{Check: id, Subject: controllerSubject}
			f.Saw = fmt.Sprintf("%.2f USD of %.2f USD this month (estimate at list prices).", st.SpentUSD, st.LimitUSD)
			switch {
			case st.SpentUSD >= st.LimitUSD:
				f.Severity, f.Title = doctor.Fail, "The AWS monthly limit is reached, so no AWS machine runs"
				f.Fix = doctor.Fix{Text: "Raise the monthly limit in Setup, then AWS, or wait for the next month. crsp ended its AWS machines at the limit."}
			case st.SpentUSD >= 0.8*st.LimitUSD:
				f.Severity, f.Title = doctor.Warn, "AWS machines have used 80 percent of the monthly limit"
				f.Fix = doctor.Fix{Text: "Raise the monthly limit in Setup, then AWS, or end a machine you do not need."}
			default:
				f.Severity, f.Title = doctor.OK, "AWS machines are under the monthly limit"
			}
			return []doctor.Finding{f}
		}),
		doctor.NewCheck("cloud.joined", doctor.GroupMachine, M2, false, func(ctx context.Context, env doctor.Env) []doctor.Finding {
			const id = "cloud.joined"
			st, out := read(ctx, id)
			if out != nil || !st.Connected {
				return out
			}
			var res []doctor.Finding
			for _, m := range st.Machines {
				if !m.Running || !env.Scope.MatchMachine(m.ID, m.Name) {
					continue
				}
				s := doctor.Subject{Kind: "machine", ID: m.ID, Name: m.Name}
				f := doctor.Finding{Check: id, Subject: s}
				switch {
				case m.Joined:
					f.Severity, f.Title = doctor.OK, m.Name+" joined the pool"
				case now().Sub(m.Since) < joinGrace:
					res = append(res, skip(id, s, m.Name+" is starting", "The instance started less than 10 minutes ago."))
					continue
				default:
					f.Severity, f.Title = doctor.Warn, m.Name+" started in AWS but did not join the pool"
					f.Saw = fmt.Sprintf("The instance started at %s and the pool has no machine of this name.", clock(m.Since))
					f.Fix = doctor.Fix{Text: "Terminate this machine on its page and add it again. If it happens again, check that AWS can reach this controller's address."}
				}
				res = append(res, f)
			}
			return res
		}),
	}
}
