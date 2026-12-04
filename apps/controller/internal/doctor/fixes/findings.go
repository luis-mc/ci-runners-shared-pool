package fixes

import (
	"context"
	"strconv"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// DoctorFindings reads and re-checks findings through the doctor engine.
type DoctorFindings struct{ Engine *doctor.Engine }

var _ Findings = DoctorFindings{}

// Latest implements Findings: the finding of the latest run for a check, subject kind and subject.
// A finding the latest run that covered its check did not report is old: ErrStale.
func (d DoctorFindings) Latest(ctx context.Context, check, kind, subjectID string) (doctor.Finding, bool, error) {
	fs, _, err := d.Engine.Store.Latest(ctx, "", "")
	if err != nil {
		return doctor.Finding{}, false, err
	}
	for _, f := range fs {
		if f.Check != check || f.Subject.Kind != kind || f.Subject.ID != subjectID {
			continue
		}
		if c, ok := d.Engine.Store.(doctor.Coverer); ok && f.CheckedAt.Before(c.CoveredSince(ctx, check, kind, subjectID)) {
			return doctor.Finding{}, false, ErrStale
		}
		return f, true, nil
	}
	return doctor.Finding{}, false, nil
}

// Recheck implements Findings: one run of the one check, limited to the subject when the scope can say so.
func (d DoctorFindings) Recheck(ctx context.Context, f doctor.Finding) (doctor.Finding, bool, error) {
	scope := doctor.Scope{Checks: []string{f.Check}}
	switch f.Subject.Kind {
	case "machine":
		scope.Machines = []string{f.Subject.ID}
	case "repository":
		if n, err := strconv.ParseInt(f.Subject.ID, 10, 64); err == nil {
			scope.Repositories = []int64{n}
		}
	}
	run, err := d.Engine.Run(ctx, scope, doctor.TriggerWeb, "fix")
	if err != nil {
		return doctor.Finding{}, false, err
	}
	for _, nf := range run.Findings {
		if nf.Check == f.Check && nf.Subject.Kind == f.Subject.Kind && nf.Subject.ID == f.Subject.ID {
			return nf, true, nil
		}
	}
	// The check no longer reports the subject: the problem is gone. Drop the stale finding.
	if fg, ok := d.Engine.Store.(doctor.Forgetter); ok {
		fg.Forget(ctx, f.Check, f.Subject.Kind, f.Subject.ID)
	}
	return doctor.Finding{}, false, nil
}
