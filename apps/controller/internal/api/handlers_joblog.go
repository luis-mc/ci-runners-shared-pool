package api

// The log of a job, step by step (Port round 1, task P6). A read: no audit row. GitHub's log is complete
// only after the job ends, so a running job answers 200 with available=false and the reason (Q-X6).

import (
	"context"
	"errors"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/joblog"
)

// JobLogService is what the route needs: *joblog.Service.
type JobLogService interface {
	Get(ctx context.Context, jobID int64, q joblog.Query) (joblog.Result, error)
}

// GetJobLog implements GET /api/v1/jobs/{jobId}/log.
func (s *server) GetJobLog(ctx context.Context, req gen.GetJobLogRequestObject) (gen.GetJobLogResponseObject, error) {
	if s.opts.JobLog == nil {
		return gen.GetJobLogdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	q := joblog.Query{Step: req.Params.Step}
	if req.Params.From != nil {
		q.From = *req.Params.From
	}
	if q.From < 0 || (q.Step != nil && *q.Step < 1) {
		return gen.GetJobLogdefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, "step and from must be positive numbers")}, nil
	}
	res, err := s.opts.JobLog.Get(ctx, req.JobId, q)
	var need *joblog.NeedsPermissionError
	switch {
	case errors.As(err, &need):
		return gen.GetJobLog409JSONResponse(jobLogPermissionBody(need)), nil
	case errors.Is(err, joblog.ErrNotFound):
		return gen.GetJobLogdefaultJSONResponse{StatusCode: http.StatusNotFound, Body: errBody(CodeNotFound, "no such job")}, nil
	case errors.Is(err, joblog.ErrNotServed):
		return gen.GetJobLogdefaultJSONResponse{StatusCode: http.StatusConflict, Body: errBody("not_served", "crsp has no GitHub installation for this repository")}, nil
	case errors.Is(err, auth.ErrUnauthenticated), errors.Is(err, auth.ErrGitHubSessionExpired):
		// The session was accepted by the middleware before this handler ran; a 401 raised below it is a
		// controller fault, and a 401 here would make the console sign the user out.
		s.opts.Logger.Error("job log: a service answered unauthenticated for a signed-in user", "job", req.JobId, "err", err)
		return gen.GetJobLogdefaultJSONResponse{StatusCode: http.StatusInternalServerError, Body: errBody(CodeInternal, "the job log could not be read")}, nil
	case err != nil:
		if st, _, _ := errorFor(err); st != http.StatusInternalServerError {
			code, body := failure(err)
			return gen.GetJobLogdefaultJSONResponse{StatusCode: code, Body: body}, nil
		}
		s.opts.Logger.Error("job log", "job", req.JobId, "err", err)
		return gen.GetJobLogdefaultJSONResponse{StatusCode: http.StatusBadGateway, Body: errBody("github_refused", "GitHub did not give the log")}, nil
	}
	return gen.GetJobLog200JSONResponse(jobLogBody(res)), nil
}

// jobLogPermissionBody makes the 409 body. The contract's permission list has no read permission yet, so
// the grant steps carry the real permission name and `permission` names the closest listed one.
func jobLogPermissionBody(e *joblog.NeedsPermissionError) gen.OptionalPermissionGrantError {
	return gen.OptionalPermissionGrantError{
		Error: gen.ErrorBody{Code: needsPermissionCode, Message: "Allow crsp to read job logs: the GitHub App needs the Actions permission."},
		Grant: gen.OptionalPermissionGrant{Permission: gen.ActionsWrite, Grant: grantBody(e.Grant)},
	}
}

func jobLogBody(r joblog.Result) gen.JobLog {
	out := gen.JobLog{Available: r.Available, Step: r.Step, NextFrom: r.NextFrom,
		Lines: make([]gen.JobLogLine, 0, len(r.Lines)), Steps: make([]gen.JobLogStep, 0, len(r.Steps))}
	if r.Reason != "" {
		reason := gen.JobLogReason(r.Reason)
		out.Reason = &reason
	}
	if r.Truncated {
		t := true
		out.Truncated = &t
	}
	for _, st := range r.Steps {
		out.Steps = append(out.Steps, gen.JobLogStep{Number: st.Number, Name: st.Name, State: gen.JobLogStepState(st.State), Lines: st.Lines, Seconds: st.Seconds})
	}
	for _, l := range r.Lines {
		line := gen.JobLogLine{N: l.N, Kind: gen.JobLogLineKind(l.Kind), Text: l.Text}
		if !l.At.IsZero() {
			at := l.At
			line.At = &at
		}
		out.Lines = append(out.Lines, line)
	}
	return out
}
