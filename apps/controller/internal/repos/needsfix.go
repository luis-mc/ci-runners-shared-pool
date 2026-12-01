package repos

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
)

// RunRestarter restarts the runs of a repository that wait with labels no
// runner has (CRSP505). The GitHub adapter implements it; a client without it
// sets the variable and restarts nothing.
type RunRestarter interface {
	WaitingRunIDs(ctx context.Context, installationID int64, owner, repo string) ([]int64, error)
	CancelWorkflowRun(ctx context.Context, installationID int64, owner, repo string, runID int64) error
	RunStatus(ctx context.Context, installationID int64, owner, repo string, runID int64) (string, error)
	RerunWorkflowRun(ctx context.Context, installationID int64, owner, repo string, runID int64) error
}

// Outcomes of FixNeed.
const (
	FixDone            = "fixed"
	FixNeedsPermission = "needs_permission"
)

// Permissions FixNeed may need: GitHub's permission names (R5.86).
const (
	PermVariables = "actions_variables"
	PermActions   = "actions"
)

// ErrNotFixable says the need has no one-press fix now: it is not a
// set_variable need, or the pool changed since it was read.
var ErrNotFixable = fmt.Errorf("%w: this need has no one-press fix now; read the needs again", auth.ErrConflict)

// NeedFix is what one press of Fix did (CRSP505).
type NeedFix struct {
	Outcome  string
	Variable string
	Value    string
	// Permission is the GitHub permission the App lacks: actions_variables
	// when the variable could not be set (Outcome needs_permission), actions
	// when it was set but the waiting runs could not be restarted.
	Permission string
	// Restarted counts the waiting runs started again; Left those that were not.
	Restarted, Left int
	Report          NeedsReport
}

// restartTries bounds the wait for a cancelled run to complete before its re-run.
const restartTries = 10

// restartWait waits between two reads of a cancelled run; false when ctx ended.
var restartWait = func(ctx context.Context) bool {
	t := time.NewTimer(500 * time.Millisecond)
	defer t.Stop()
	select {
	case <-ctx.Done():
		return false
	case <-t.C:
		return true
	}
}

// FixNeed sets the repository variable of a set_variable need to the labels
// the pool's runners really carry, restarts the repository's waiting runs so
// their jobs read the new value, scans again and answers the needs (CRSP505).
// The App does the GitHub calls; when it may not edit variables nothing is
// changed and the answer names the permission to grant.
func (s *Service) FixNeed(ctx context.Context, p auth.Principal, repoID int64, needID string) (NeedFix, error) {
	if err := auth.Require(p, auth.RoleAdmin); err != nil {
		return NeedFix{}, err
	}
	rep, err := s.Needs(ctx, repoID)
	if err != nil {
		return NeedFix{}, err
	}
	var fix *needs.Fix
	for _, r := range rep.Results {
		if needs.ID(r.Key) == needID {
			if r.Action != needs.ActSetVariable || r.Fix == nil {
				return NeedFix{}, ErrNotFixable
			}
			fix = r.Fix
		}
	}
	if fix == nil {
		return NeedFix{}, ErrNotFixable
	}
	r := rep.Repository
	out := NeedFix{Outcome: FixDone, Variable: fix.Variable, Value: fix.Value}
	gctx := github.Background(ctx)
	if err := s.cfg.GitHub.SetVariable(gctx, r.InstallationID, r.Owner, r.Name, github.Variable{Name: fix.Variable, Value: fix.Value}); err != nil {
		if errors.Is(err, github.ErrForbidden) {
			out.Outcome, out.Permission, out.Report = FixNeedsPermission, PermVariables, rep
			return out, nil
		}
		return NeedFix{}, err
	}
	s.cfg.Audit.Audit(ctx, p, "repository.variable_fixed", "repository", r.FullName, fix.Variable+" set to "+fix.Value)
	if rr, ok := s.cfg.GitHub.(RunRestarter); ok {
		out.Restarted, out.Left, out.Permission = restartWaiting(gctx, rr, r)
	}
	_ = s.ScanNeeds(ctx, repoID) // a read error is stored with the record
	if out.Report, err = s.Needs(ctx, repoID); err != nil {
		return NeedFix{}, err
	}
	return out, nil
}

// restartWaiting cancels each waiting run and re-runs it once it completed. It
// answers the runs restarted, those left, and actions when the App may not
// restart runs.
func restartWaiting(ctx context.Context, rr RunRestarter, r Repository) (done, left int, perm string) {
	ids, err := rr.WaitingRunIDs(ctx, r.InstallationID, r.Owner, r.Name)
	if err != nil {
		return 0, 0, ""
	}
	for i, id := range ids {
		if err := rr.CancelWorkflowRun(ctx, r.InstallationID, r.Owner, r.Name, id); err != nil {
			if errors.Is(err, github.ErrCancelNeedsWrite) {
				return done, len(ids) - i, PermActions
			}
			left++
			continue
		}
		if rerunWhenCompleted(ctx, rr, r, id) {
			done++
		} else {
			left++
		}
	}
	return done, left, ""
}

func rerunWhenCompleted(ctx context.Context, rr RunRestarter, r Repository, id int64) bool {
	for try := 0; try < restartTries; try++ {
		st, err := rr.RunStatus(ctx, r.InstallationID, r.Owner, r.Name, id)
		if err != nil {
			return false
		}
		if st == "completed" {
			return rr.RerunWorkflowRun(ctx, r.InstallationID, r.Owner, r.Name, id) == nil
		}
		if !restartWait(ctx) {
			return false
		}
	}
	return false
}
