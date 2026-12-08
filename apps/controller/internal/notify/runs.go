package notify

import (
	"context"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/consolepath"
)

// Run notices (port P7). One notice per failed run, however many of its jobs failed, and one notice when the
// next run of the same workflow on the same branch passes after a failure ("back to green", sent once). Both go
// through the channels set in Settings, like every other event.

// RunOutcome is how a finished run ended, as a source (the webhook, the poller) tells it.
type RunOutcome struct {
	RunID      int64
	Attempt    int
	Repository string // owner/name
	Workflow   string
	Branch     string
	// Failed is a run that ended red; Passed one that ended green. A cancelled or skipped run is neither and is ignored.
	Failed, Passed bool
	// FailedJob and FailedStep name the first failed job and step; FailedJobs counts the failed jobs.
	FailedJob  string
	FailedStep string
	FailedJobs int
	// Link is the console address the notice opens: the failed step of the failed job, else the run.
	Link string
}

const keyRunRedPrefix = "notify_run_red:"

func (o RunOutcome) trackKey() string {
	return keyRunRedPrefix + strings.ToLower(o.Repository) + "|" + o.Workflow + "|" + o.Branch
}

func (o RunOutcome) subject() string {
	return fmt.Sprintf("%s run #%d", o.Repository, o.RunID)
}

func (o RunOutcome) subjectID() string {
	a := o.Attempt
	if a < 1 {
		a = 1
	}
	return fmt.Sprintf("%d.%d", o.RunID, a)
}

func (o RunOutcome) name() string {
	return o.Workflow + " on " + o.Branch
}

// RunFinished records how a run ended. A failed run makes one run.failed notice and marks the workflow and branch
// red. A passed run makes one run.recovered notice when that workflow and branch were red, and clears the mark.
// Telling the same run twice makes nothing the second time.
func (s *Service) RunFinished(ctx context.Context, o RunOutcome) error {
	if o.RunID == 0 || o.Repository == "" || o.Failed == o.Passed {
		return nil
	}
	if o.Link == "" {
		o.Link = consolepath.Run(o.RunID)
	}
	if o.Failed {
		f := Fact{Type: EventRunFailed, SubjectKind: "run", SubjectID: o.subjectID(), SubjectName: o.name(), Link: o.Link, Summary: failedSummary(o)}
		if err := s.Report(ctx, f, true); err != nil {
			return err
		}
		return s.cfg.DB.PutRawSetting(ctx, o.trackKey(), "red", "notify")
	}
	raw, ok, err := s.cfg.DB.RawSetting(ctx, o.trackKey())
	if err != nil || !ok || raw != "red" {
		return err
	}
	f := Fact{Type: EventRunRecovered, SubjectKind: "run", SubjectID: o.subjectID(), SubjectName: o.name(), Link: o.Link,
		Summary: fmt.Sprintf("CI on %s is green again. %s passed.", o.Branch, o.subject())}
	if err := s.Report(ctx, f, true); err != nil {
		return err
	}
	return s.cfg.DB.PutRawSetting(ctx, o.trackKey(), "green", "notify")
}

func failedSummary(o RunOutcome) string {
	var b strings.Builder
	fmt.Fprintf(&b, "CI on %s failed. %s", o.Branch, o.subject())
	switch {
	case o.FailedJob != "" && o.FailedStep != "":
		fmt.Fprintf(&b, ": %s failed at %s", o.FailedJob, o.FailedStep)
	case o.FailedJob != "":
		fmt.Fprintf(&b, ": %s failed", o.FailedJob)
	default:
		b.WriteString(" failed")
	}
	if o.FailedJobs > 1 {
		fmt.Fprintf(&b, " (%d jobs failed in all)", o.FailedJobs)
	}
	b.WriteString(".")
	return b.String()
}
