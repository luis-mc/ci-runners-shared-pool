package checks

import (
	"context"
	"fmt"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/consolepath"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// BlockedJob is a queued job crsp stopped making runners for after several
// runners that never connected (CRSP847).
type BlockedJob struct {
	JobID      int64
	Repository string
	JobName    string
	// Reason is the plain text of the block, with the last reason.
	Reason string
	Since  time.Time
}

// BlockedSource lists the blocked jobs. The demand loop implements it.
type BlockedSource interface {
	BlockedJobs(ctx context.Context) ([]BlockedJob, error)
}

// BlockedChecks is the check `assign.blocked`, for DoctorDeps.Extra: one
// warning for each job crsp stopped making runners for, never one for each
// runner that was made (CRSP847).
func BlockedChecks(src BlockedSource) []doctor.Check {
	return []doctor.Check{doctor.NewCheck("assign.blocked", doctor.GroupRepository, M1, false, func(ctx context.Context, env doctor.Env) []doctor.Finding {
		const id = "assign.blocked"
		jobs, err := src.BlockedJobs(ctx)
		if err != nil {
			return []doctor.Finding{skipFor(id, controllerSubject, "The queue", err)}
		}
		var out []doctor.Finding
		for _, j := range jobs {
			out = append(out, doctor.Finding{Check: id, Subject: doctor.Subject{Kind: "job", ID: fmt.Sprint(j.JobID), Name: j.Repository + " " + j.JobName},
				Severity: doctor.Warn,
				Title:    fmt.Sprintf("crsp stopped making runners for %s in %s", j.JobName, j.Repository),
				Saw:      j.Reason,
				Detail:   j.Reason + " crsp makes no more runners for this job until it ends, you run it again, or a machine or rule changes.",
				Fix:      doctor.Fix{Text: "Look at the machine and its runner log for why the runner did not connect, then run the job again.", Link: consolepath.PoolRunners}})
		}
		if len(out) == 0 {
			out = append(out, doctor.Finding{Check: id, Subject: controllerSubject, Severity: doctor.OK, Title: "No job is blocked from getting runners"})
		}
		return out
	})}
}
