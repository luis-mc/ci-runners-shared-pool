// Package runctl re-runs the failed jobs of a run and cancels a run through
// GitHub, for the console's Re-run and Cancel buttons (Part 4 port, CRSP610).
// Both need the optional App permission actions:write. When the installation
// does not hold it, the call is not sent and the answer carries the grant steps
// (NeedsPermissionError), so the console shows "Allow crsp to re-run jobs".
// Each accepted call writes one audit row.
package runctl

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// ErrNotFound says the job or run is not known.
var ErrNotFound = errors.New("no such job or run")

// ErrNotServed says the run's repository has no App installation crsp can use.
var ErrNotServed = errors.New("crsp has no GitHub installation for this repository")

// NeedsPermissionError says the App may not do this yet: the grant steps for
// the optional permission are in Grant.
type NeedsPermissionError struct {
	Permission string
	Grant      repos.GrantView
}

func (e *NeedsPermissionError) Error() string {
	return "the GitHub App needs the optional permission " + e.Permission + " first"
}

// Runs is the part of the GitHub client the service calls.
type Runs interface {
	RerunFailedJobs(ctx context.Context, installationID int64, owner, repo string, runID int64) error
	CancelWorkflowRun(ctx context.Context, installationID int64, owner, repo string, runID int64) error
}

// Granter reads the grant state of a permission: *repos.Service.
type Granter interface {
	Grant(ctx context.Context, p auth.Principal, in repos.GrantInput) (repos.GrantView, error)
}

// Service runs the two actions.
type Service struct {
	Data jobsdata.Reader
	GH   Runs
	// Grants says whether the installation holds actions:write.
	Grants Granter
	// Installation finds the App installation of a repository by its id.
	Installation func(ctx context.Context, repositoryID int64) (int64, error)
	Audit        audit.Recorder
}

// Result is what GitHub accepted.
type Result struct {
	RunID int64
	JobID int64
}

// RerunJob re-runs the failed jobs of the run the job belongs to.
func (s *Service) RerunJob(ctx context.Context, p auth.Principal, actor audit.Actor, jobID int64) (Result, error) {
	j, ok, err := s.Data.GetJob(ctx, jobID)
	if err != nil {
		return Result{}, err
	}
	if !ok {
		return Result{}, ErrNotFound
	}
	run := j.Job
	err = s.do(ctx, p, run.RepositoryID, run.Repository, func(inst int64, owner, name string) error {
		return s.GH.RerunFailedJobs(ctx, inst, owner, name, run.RunID)
	})
	if err != nil {
		return Result{}, err
	}
	target := audit.Target{Type: "run", ID: fmt.Sprintf("%s#%d", run.Repository, run.RunID)}
	s.record(ctx, actor, "run.rerun", target, map[string]any{"repository": run.Repository, "run_id": run.RunID, "job_id": jobID,
		"note": "re-ran the failed jobs"})
	return Result{RunID: run.RunID, JobID: jobID}, nil
}

// CancelRun cancels the newest attempt of a run.
func (s *Service) CancelRun(ctx context.Context, p auth.Principal, actor audit.Actor, runID int64) (Result, error) {
	d, ok, err := s.Data.GetRun(ctx, runID, 0)
	if err != nil {
		return Result{}, err
	}
	if !ok {
		return Result{}, ErrNotFound
	}
	err = s.do(ctx, p, d.RepositoryID, d.Repository, func(inst int64, owner, name string) error {
		return s.GH.CancelWorkflowRun(ctx, inst, owner, name, runID)
	})
	if err != nil {
		return Result{}, err
	}
	target := audit.Target{Type: "run", ID: fmt.Sprintf("%s#%d", d.Repository, runID)}
	s.record(ctx, actor, "run.cancel", target, map[string]any{"repository": d.Repository, "run_id": runID})
	return Result{RunID: runID}, nil
}

// do checks the grant, then calls GitHub. A refusal by GitHub that says the
// permission is missing (the grant read was stale) becomes the same
// NeedsPermissionError.
func (s *Service) do(ctx context.Context, p auth.Principal, repositoryID int64, repo string,
	call func(installation int64, owner, name string) error) error {
	owner, name, ok := strings.Cut(repo, "/")
	if !ok || owner == "" || name == "" {
		return fmt.Errorf("%q is not owner/name", repo)
	}
	inst, err := s.Installation(ctx, repositoryID)
	if err != nil || inst == 0 {
		return ErrNotServed
	}
	needs := func() error {
		v, gerr := s.Grants.Grant(ctx, p, repos.GrantInput{Needs: []string{github.ActionsWrite}, InstallationID: inst})
		if gerr != nil {
			return gerr
		}
		return &NeedsPermissionError{Permission: "actions_write", Grant: v}
	}
	v, err := s.Grants.Grant(ctx, p, repos.GrantInput{Needs: []string{github.ActionsWrite}, InstallationID: inst})
	if err != nil {
		return err
	}
	if !v.Ready {
		return &NeedsPermissionError{Permission: "actions_write", Grant: v}
	}
	err = call(inst, owner, name)
	if errors.Is(err, github.ErrRerunNeedsWrite) || errors.Is(err, github.ErrCancelNeedsWrite) {
		return needs()
	}
	return err
}

func (s *Service) record(ctx context.Context, actor audit.Actor, action string, target audit.Target, details map[string]any) {
	if s.Audit == nil {
		return
	}
	_ = s.Audit.Record(ctx, actor, action, target, details)
}
