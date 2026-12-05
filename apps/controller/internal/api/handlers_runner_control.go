package api

// Runner pause, resume and drain (Part 4 port, CRSP606). Admin role is checked
// by the route's x-auth; each action writes one audit row in the service.

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// PauseRunner implements POST /api/v1/runners/{runnerId}/pause.
func (s *server) PauseRunner(ctx context.Context, req gen.PauseRunnerRequestObject) (gen.PauseRunnerResponseObject, error) {
	if s.opts.Runners == nil {
		return gen.PauseRunnerdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	v, err := s.opts.Runners.PauseRunner(ctx, req.RunnerId, actorFrom(ctx))
	if err != nil {
		code, body := runnerFail(err)
		return gen.PauseRunnerdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.PauseRunner200JSONResponse(toGenRunner(v)), nil
}

// ResumeRunner implements POST /api/v1/runners/{runnerId}/resume.
func (s *server) ResumeRunner(ctx context.Context, req gen.ResumeRunnerRequestObject) (gen.ResumeRunnerResponseObject, error) {
	if s.opts.Runners == nil {
		return gen.ResumeRunnerdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	v, err := s.opts.Runners.ResumeRunner(ctx, req.RunnerId, actorFrom(ctx))
	if err != nil {
		code, body := runnerFail(err)
		return gen.ResumeRunnerdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.ResumeRunner200JSONResponse(toGenRunner(v)), nil
}

// DrainRunner implements POST /api/v1/runners/{runnerId}/drain.
func (s *server) DrainRunner(ctx context.Context, req gen.DrainRunnerRequestObject) (gen.DrainRunnerResponseObject, error) {
	if s.opts.Runners == nil {
		return gen.DrainRunnerdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	v, err := s.opts.Runners.DrainRunner(ctx, req.RunnerId, actorFrom(ctx))
	if err != nil {
		code, body := runnerFail(err)
		return gen.DrainRunnerdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.DrainRunner200JSONResponse(toGenRunner(v)), nil
}
