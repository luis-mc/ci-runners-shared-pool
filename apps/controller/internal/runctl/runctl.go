// Package runctl re-runs a run (its failed jobs, every job or one job), cancels and force-cancels a run, and reads the checks of a commit through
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

// ErrInvalid says the request does not make sense, for example scope job with no job of the run.
var ErrInvalid = errors.New("invalid request")

// Scopes of a re-run (port P7).
const (
	ScopeFailed = "failed"
	ScopeAll    = "all"
	ScopeJob    = "job"
)

// Runs is the part of the GitHub client the service calls.
type Runs interface {
	RerunAllJobs(ctx context.Context, installationID int64, owner, repo string, runID int64, o github.RerunOptions) error
	RerunFailedJobsWith(ctx context.Context, installationID int64, owner, repo string, runID int64, o github.RerunOptions) error
	RerunJob(ctx context.Context, installationID int64, owner, repo string, jobID int64, o github.RerunOptions) error
	CancelWorkflowRun(ctx context.Context, installationID int64, owner, repo string, runID int64) error
	ForceCancelWorkflowRun(ctx context.Context, installationID int64, owner, repo string, runID int64) error
	RunAttempt(ctx context.Context, installationID int64, owner, repo string, runID int64) (int, error)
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
	// Attempt is the attempt GitHub started, 0 when it did not say.
	Attempt int
}

// RerunJob re-runs the failed jobs of the run the job belongs to, with debug logging when asked.
func (s *Service) RerunJob(ctx context.Context, p auth.Principal, actor audit.Actor, jobID int64, debug bool) (Result, error) {
	j, ok, err := s.Data.GetJob(ctx, jobID)
	if err != nil {
		return Result{}, err
	}
	if !ok {
		return Result{}, ErrNotFound
	}
	res, err := s.rerun(ctx, p, actor, j.Job.RepositoryID, j.Job.Repository, j.Job.RunID, j.Job.Attempt, ScopeFailed, 0, debug)
	if err != nil {
		return Result{}, err
	}
	res.JobID = jobID
	return res, nil
}

// Rerun re-runs a run: its failed jobs, every job, or one job and the jobs that need it (port P7).
func (s *Service) Rerun(ctx context.Context, p auth.Principal, actor audit.Actor, runID int64, scope string, jobID int64, debug bool) (Result, error) {
	switch scope {
	case ScopeFailed, ScopeAll, ScopeJob:
	default:
		return Result{}, fmt.Errorf("%w: the scope is failed, all or job", ErrInvalid)
	}
	d, ok, err := s.Data.GetRun(ctx, runID, 0)
	if err != nil {
		return Result{}, err
	}
	if !ok {
		return Result{}, ErrNotFound
	}
	if scope == ScopeJob {
		if jobID < 1 {
			return Result{}, fmt.Errorf("%w: name the job to re-run", ErrInvalid)
		}
		found := false
		for _, j := range d.Jobs {
			found = found || j.ID == jobID
		}
		if !found {
			return Result{}, fmt.Errorf("%w: that job is not part of this run", ErrInvalid)
		}
	}
	return s.rerun(ctx, p, actor, d.RepositoryID, d.Repository, runID, d.Attempt, scope, jobID, debug)
}

func (s *Service) rerun(ctx context.Context, p auth.Principal, actor audit.Actor, repositoryID int64, repository string,
	runID int64, attempt int, scope string, jobID int64, debug bool) (Result, error) {
	o := github.RerunOptions{Debug: debug}
	var started int
	err := s.do(ctx, p, repositoryID, repository, func(inst int64, owner, name string) error {
		var err error
		switch scope {
		case ScopeAll:
			err = s.GH.RerunAllJobs(ctx, inst, owner, name, runID, o)
		case ScopeJob:
			err = s.GH.RerunJob(ctx, inst, owner, name, jobID, o)
		default:
			err = s.GH.RerunFailedJobsWith(ctx, inst, owner, name, runID, o)
		}
		if err != nil {
			return err
		}
		// The attempt GitHub started: read it back; when that fails the next number is the best answer.
		if a, aerr := s.GH.RunAttempt(ctx, inst, owner, name, runID); aerr == nil && a > 0 {
			started = a
		}
		return nil
	})
	if err != nil {
		return Result{}, err
	}
	if started == 0 && attempt > 0 {
		started = attempt + 1
	}
	note := map[string]string{ScopeFailed: "re-ran the failed jobs", ScopeAll: "re-ran every job", ScopeJob: "re-ran one job"}[scope]
	target := audit.Target{Type: "run", ID: fmt.Sprintf("%s#%d", repository, runID)}
	details := map[string]any{"repository": repository, "run_id": runID, "scope": scope, "debug": debug, "attempt": started, "note": note}
	if jobID > 0 {
		details["job_id"] = jobID
	}
	s.record(ctx, actor, "run.rerun", target, details)
	return Result{RunID: runID, JobID: jobID, Attempt: started}, nil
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

// ForceCancelRun cancels a run that does not stop, without waiting for its jobs to clean up (port P7).
func (s *Service) ForceCancelRun(ctx context.Context, p auth.Principal, actor audit.Actor, runID int64) (Result, error) {
	d, ok, err := s.Data.GetRun(ctx, runID, 0)
	if err != nil {
		return Result{}, err
	}
	if !ok {
		return Result{}, ErrNotFound
	}
	err = s.do(ctx, p, d.RepositoryID, d.Repository, func(inst int64, owner, name string) error {
		return s.GH.ForceCancelWorkflowRun(ctx, inst, owner, name, runID)
	})
	if err != nil {
		return Result{}, err
	}
	target := audit.Target{Type: "run", ID: fmt.Sprintf("%s#%d", d.Repository, runID)}
	s.record(ctx, actor, "run.force_cancel", target, map[string]any{"repository": d.Repository, "run_id": runID,
		"note": "force-cancelled the run"})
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
