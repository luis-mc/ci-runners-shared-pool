package api

// Re-run and cancel through GitHub (Part 4 port, CRSP610). Both need the optional App permission
// actions:write; without it the answer is 409 needs_permission with the grant steps.

import (
	"context"
	"errors"
	"net/http"
	"strconv"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runctl"
)

// RunControlService is what the two routes need: *runctl.Service.
type RunControlService interface {
	RerunJob(ctx context.Context, p auth.Principal, actor audit.Actor, jobID int64) (runctl.Result, error)
	CancelRun(ctx context.Context, p auth.Principal, actor audit.Actor, runID int64) (runctl.Result, error)
}

const needsPermissionCode = "needs_permission"

// needsPermissionBody makes the 409 body: the error and the grant steps.
func needsPermissionBody(e *runctl.NeedsPermissionError) gen.OptionalPermissionGrantError {
	return gen.OptionalPermissionGrantError{
		Error: gen.ErrorBody{Code: needsPermissionCode, Message: "Allow crsp to re-run and cancel runs: the GitHub App needs the Actions permission at write level."},
		Grant: gen.OptionalPermissionGrant{Permission: gen.OptionalPermissionGrantPermission(e.Permission), Grant: grantBody(e.Grant)},
	}
}

// runControlFailure maps a service error to a status, code and message.
func (s *server) runControlFailure(err error, what string) (int, gen.ErrorEnvelope) {
	switch {
	case errors.Is(err, runctl.ErrNotFound):
		return http.StatusNotFound, errBody(CodeNotFound, "no such "+what)
	case errors.Is(err, runctl.ErrNotServed):
		return http.StatusConflict, errBody("not_served", "crsp has no GitHub installation for this repository")
	}
	if st, _, _ := errorFor(err); st != http.StatusInternalServerError {
		return failure(err)
	}
	s.opts.Logger.Error("run control", "what", what, "err", err)
	return http.StatusBadGateway, errBody("github_refused", "GitHub did not accept it")
}

// RerunJob implements POST /api/v1/jobs/{jobId}/rerun: the failed jobs of the job's run run again.
func (s *server) RerunJob(ctx context.Context, req gen.RerunJobRequestObject) (gen.RerunJobResponseObject, error) {
	if s.opts.RunControl == nil {
		return gen.RerunJobdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	p := s.principal(ctx)
	res, err := s.opts.RunControl.RerunJob(ctx, p, publicActor(ctx, p), req.JobId)
	var need *runctl.NeedsPermissionError
	switch {
	case errors.As(err, &need):
		return gen.RerunJob409JSONResponse(needsPermissionBody(need)), nil
	case err != nil:
		code, body := s.runControlFailure(err, "job")
		return gen.RerunJobdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.RerunJob202JSONResponse(gen.RerunResult{Accepted: true, RunId: &res.RunID, JobId: &res.JobID}), nil
}

// CancelRun implements POST /api/v1/runs/{runId}/cancel: GitHub cancels the whole run.
func (s *server) CancelRun(ctx context.Context, req gen.CancelRunRequestObject) (gen.CancelRunResponseObject, error) {
	if s.opts.RunControl == nil {
		return gen.CancelRundefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	runID, perr := strconv.ParseInt(req.RunId, 10, 64)
	if perr != nil || runID < 1 {
		return gen.CancelRundefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, "the run id is not a number")}, nil
	}
	p := s.principal(ctx)
	res, err := s.opts.RunControl.CancelRun(ctx, p, publicActor(ctx, p), runID)
	var need *runctl.NeedsPermissionError
	switch {
	case errors.As(err, &need):
		return gen.CancelRun409JSONResponse(needsPermissionBody(need)), nil
	case err != nil:
		code, body := s.runControlFailure(err, "run")
		return gen.CancelRundefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.CancelRun202JSONResponse(gen.RerunResult{Accepted: true, RunId: &res.RunID}), nil
}
