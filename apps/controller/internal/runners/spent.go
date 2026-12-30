package runners

import (
	"context"
	"errors"
	"fmt"
	"time"
)

// SpentRecordGrace is how long a finished, failed or not-registered one-job
// runner record stays in the Runners list before crsp removes it (CRSP840). It
// counts from the day the record was made.
const SpentRecordGrace = 10 * time.Minute

// RemoveSpentRecords removes the records of one-job (JIT) runners that are
// spent: the start failed, or GitHub no longer lists the runner (it took its
// one job and left, or never registered). A record is removed only when it is
// older than SpentRecordGrace. A persistent runner, a pool runner and a runner
// GitHub lists (so one that still takes a job) are never removed, and a runner
// whose state could not be read is left. Each removal is audited as
// runner.auto_removed. It returns how many records it removed and the joined
// errors of the others; the next call tries those again.
func (s *Service) RemoveSpentRecords(ctx context.Context) (int, error) {
	recs, err := s.Store.ListRunners(ctx, Filter{})
	if err != nil {
		return 0, err
	}
	cutoff := s.now().Add(-SpentRecordGrace)
	var old []Record
	for _, r := range recs {
		if r.Kind == "ephemeral" && !IsPoolRunner(r) && !r.CreatedAt.IsZero() && !r.CreatedAt.After(cutoff) {
			old = append(old, r)
		}
	}
	if len(old) == 0 {
		return 0, nil
	}
	views := s.withPool(ctx, old, true, false)
	n := 0
	var errs []error
	for _, v := range views {
		r := v.Record
		var why string
		switch {
		case r.State == Failed:
			why = "the start failed"
		case v.State == NotRegistered:
			why = "GitHub does not list it any more"
		default:
			continue
		}
		if r.State != Failed && r.ServiceName != "" {
			// The one job is over: the agent removes the job folder first.
			if err := s.Agent.CleanUp(ctx, r.MachineID, r.ServiceName); err != nil {
				errs = append(errs, fmt.Errorf("%s: %w", r.Name, err))
				continue
			}
		}
		if err := s.Store.DeleteRunner(ctx, r.ID); err != nil {
			if !errors.Is(err, ErrNotFound) {
				errs = append(errs, fmt.Errorf("%s: %w", r.Name, err))
			}
			continue
		}
		s.audit(ctx, "crsp", "runner.auto_removed", r.MachineID, r.ID, r.Name+" ("+why+")")
		n++
	}
	return n, errors.Join(errs...)
}
