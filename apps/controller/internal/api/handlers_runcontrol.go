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
	RerunJob(ctx context.Context, p auth.Principal, actor audit.Actor, jobID int64, debug bool) (runctl.Result, error)
	CancelRun(ctx context.Context, p auth.Principal, actor audit.Actor, runID int64) (runctl.Result, error)
	Rerun(ctx context.Context, p auth.Principal, actor audit.Actor, runID int64, scope string, jobID int64, debug bool) (runctl.Result, error)
	ForceCancelRun(ctx context.Context, p auth.Principal, actor audit.Actor, runID int64) (runctl.Result, error)
	Checks(ctx context.Context, sha, repository string) (runctl.CommitChecks, error)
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
	case errors.Is(err, runctl.ErrInvalid):
		return http.StatusBadRequest, errBody(CodeBadRequest, err.Error())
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
	debug := req.Body != nil && req.Body.Debug != nil && *req.Body.Debug
	res, err := s.opts.RunControl.RerunJob(ctx, p, publicActor(ctx, p), req.JobId, debug)
	var need *runctl.NeedsPermissionError
	switch {
	case errors.As(err, &need):
		return gen.RerunJob409JSONResponse(needsPermissionBody(need)), nil
	case err != nil:
		code, body := s.runControlFailure(err, "job")
		return gen.RerunJobdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.RerunJob202JSONResponse(rerunResult(res)), nil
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
	return gen.CancelRun202JSONResponse(rerunResult(res)), nil
}

// rerunResult makes the answer of an accepted call; the attempt is left out when GitHub did not say.
func rerunResult(res runctl.Result) gen.RerunResult {
	out := gen.RerunResult{Accepted: true, RunId: &res.RunID}
	if res.JobID != 0 {
		out.JobId = &res.JobID
	}
	if res.Attempt > 0 {
		out.Attempt = &res.Attempt
	}
	return out
}

// parseRunID reads the run id of a path.
func parseRunID(raw string) (int64, bool) {
	id, err := strconv.ParseInt(raw, 10, 64)
	return id, err == nil && id >= 1
}

// RerunRun implements POST /api/v1/runs/{runId}/rerun: the failed jobs, every job or one job run again (port P7).
func (s *server) RerunRun(ctx context.Context, req gen.RerunRunRequestObject) (gen.RerunRunResponseObject, error) {
	if s.opts.RunControl == nil {
		return gen.RerunRundefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	bad := func(msg string) (gen.RerunRunResponseObject, error) {
		return gen.RerunRundefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, msg)}, nil
	}
	runID, ok := parseRunID(req.RunId)
	if !ok {
		return bad("the run id is not a number")
	}
	if req.Body == nil {
		return bad("say which jobs to re-run: scope failed, all or job")
	}
	var jobID int64
	if req.Body.JobId != nil {
		jobID = *req.Body.JobId
	}
	debug := req.Body.Debug != nil && *req.Body.Debug
	p := s.principal(ctx)
	res, err := s.opts.RunControl.Rerun(ctx, p, publicActor(ctx, p), runID, req.Body.Scope, jobID, debug)
	var need *runctl.NeedsPermissionError
	switch {
	case errors.As(err, &need):
		return gen.RerunRun409JSONResponse(needsPermissionBody(need)), nil
	case err != nil:
		code, body := s.runControlFailure(err, "run")
		return gen.RerunRundefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.RerunRun202JSONResponse(rerunResult(res)), nil
}

// ForceCancelRun implements POST /api/v1/runs/{runId}/force-cancel (port P7).
func (s *server) ForceCancelRun(ctx context.Context, req gen.ForceCancelRunRequestObject) (gen.ForceCancelRunResponseObject, error) {
	if s.opts.RunControl == nil {
		return gen.ForceCancelRundefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	runID, ok := parseRunID(req.RunId)
	if !ok {
		return gen.ForceCancelRundefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, "the run id is not a number")}, nil
	}
	p := s.principal(ctx)
	res, err := s.opts.RunControl.ForceCancelRun(ctx, p, publicActor(ctx, p), runID)
	var need *runctl.NeedsPermissionError
	switch {
	case errors.As(err, &need):
		return gen.ForceCancelRun409JSONResponse(needsPermissionBody(need)), nil
	case err != nil:
		code, body := s.runControlFailure(err, "run")
		return gen.ForceCancelRundefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.ForceCancelRun202JSONResponse(rerunResult(res)), nil
}
