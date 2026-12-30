package runners

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"
)

// SpentRecordGrace is how long a finished, failed or not-registered one-job
// runner record stays in the Runners list before crsp removes it (CRSP840). It
// counts from the day the record was made.
const SpentRecordGrace = 10 * time.Minute

// JobAttemptCap is how many runners crsp makes for one job (the loop blocks the
// job after that many that did not connect). The try number is the last number
// of a one-job runner's name, crsp-job-<job>-<try>; a record of the last try is
// the last the job gets (CRSP853).
const JobAttemptCap = 3

// FailedKeepMax is how long a failed one-job record of an earlier try stays when
// nothing cleared it: the loop clears it at the next try or when the job ends,
// so a record this old belongs to a job nobody retries (CRSP853).
const FailedKeepMax = time.Hour

// tryOf is the try number in the name of a one-job runner, or 0.
func tryOf(name string) int {
	i := strings.LastIndex(name, "-")
	if i < 0 {
		return 0
	}
	n, err := strconv.Atoi(name[i+1:])
	if err != nil || n < 0 {
		return 0
	}
	return n
}

// rebooted is true when the machine started again after the runner was made:
// the container of a one-job runner does not survive that (CRSP853).
func (s *Service) rebooted(ctx context.Context, r Record) bool {
	if s.LastBoot == nil {
		return false
	}
	at, ok := s.LastBoot(ctx, r.MachineID)
	return ok && at.After(r.CreatedAt)
}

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
	views := s.withPool(ctx, old, true, true)
	n := 0
	var errs []error
	for _, v := range views {
		r := v.Record
		var why string
		viaGitHub := false
		spent := tryOf(r.Name) >= JobAttemptCap
		reboot := s.rebooted(ctx, r)
		switch {
		case r.State == Failed:
			// A failed record explains the failure, so it stays while the job
			// still has tries left; then it goes and the reason stays in Activity.
			switch {
			case spent:
				why = fmt.Sprintf("the start failed and the job has no tries left: %s", r.Reason)
			case reboot:
				why = "the start failed and the machine started again since: " + r.Reason
			case r.CreatedAt.Before(s.now().Add(-FailedKeepMax)):
				why = "the start failed and nothing tried again: " + r.Reason
			default:
				continue
			}
		case v.State == NotRegistered:
			why = "GitHub does not list it any more"
		case v.State == Offline || v.State == Stopped:
			// The container is gone and GitHub still lists the runner (offline).
			switch {
			case spent:
				why = "it is offline and the job has no tries left"
			case reboot:
				why = "it is offline and the machine started again since it was made"
			default:
				continue
			}
			viaGitHub = true
		default:
			continue
		}
		if viaGitHub {
			// The registration at GitHub goes first, then the record (R5.62).
			if err := s.removeSafelyWhy(ctx, r, "crsp", "runner.auto_removed", why); err != nil {
				if !errors.Is(err, ErrRunnerBusy) && !errors.Is(err, ErrNotFound) {
					errs = append(errs, fmt.Errorf("%s: %w", r.Name, err))
				}
				continue
			}
			n++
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
