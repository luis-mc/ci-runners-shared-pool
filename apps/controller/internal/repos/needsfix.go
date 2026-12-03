package repos

import (
	"context"
	"errors"
	"fmt"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
)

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
	// when the variable could not be set (Outcome needs_permission).
	Permission string
	Report     NeedsReport
}

// FixNeed sets the repository variable of a set_variable need to the labels
// the pool's runners really carry, scans again and answers the needs (CRSP505).
// It starts no run: StuckRuns offers the runs that waited for the old labels and
// RerunStuckRuns starts them, only on a press. The App does the GitHub calls;
// when it may not edit variables nothing is changed and the answer names the
// permission to grant.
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
	_ = s.ScanNeeds(ctx, repoID) // a read error is stored with the record
	if out.Report, err = s.Needs(ctx, repoID); err != nil {
		return NeedFix{}, err
	}
	return out, nil
}
