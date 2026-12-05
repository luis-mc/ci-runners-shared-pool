package api

// Doctor fix engine routes (Part 4 port, CRSP608): POST /doctor/fixes, GET /doctor/fixes/{fixId}
// and the pool-wide POST /doctor/leftovers/remove. The auth layer has checked the admin role.

import (
	"context"
	"errors"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/fixes"
)

// DoctorFixService is what the fix routes need. *fixes.Engine implements it.
type DoctorFixService interface {
	Start(ctx context.Context, actor audit.Actor, req fixes.Request) (fixes.Fix, error)
	Get(id string) (fixes.Fix, error)
	RemoveLeftovers(ctx context.Context, actor audit.Actor, items []fixes.LeftoverItem, confirm bool) (fixes.Fix, error)
}

var _ DoctorFixService = (*fixes.Engine)(nil)

func fixToAPI(f fixes.Fix) gen.DoctorFix {
	return gen.DoctorFix{Id: f.ID, State: gen.DoctorFixState(f.State), Message: f.Message,
		Progress: gen.DoctorFixProgress{Done: f.Done, Total: f.Total}}
}

func fixFail(err error) (int, gen.ErrorEnvelope) {
	var nc *fixes.NeedsConfirmationError
	switch {
	case errors.As(err, &nc):
		details := make([]gen.ErrorDetail, 0, len(nc.Names))
		for _, n := range nc.Names {
			details = append(details, gen.ErrorDetail{Kind: "item", Text: n})
		}
		e := errEnvelope(CodeNeedsConfirmation, nc.Message)
		e.Error.Details = &details
		return http.StatusConflict, e
	case errors.Is(err, fixes.ErrStale):
		return http.StatusConflict, errEnvelope(CodeConflict, fixes.StaleWords)
	case errors.Is(err, fixes.ErrFixNotFound):
		return http.StatusNotFound, errEnvelope(CodeNotFound, "no such fix")
	case errors.Is(err, fixes.ErrNotLatest), errors.Is(err, fixes.ErrNotAllowed), errors.Is(err, fixes.ErrBusy):
		return http.StatusConflict, errEnvelope(CodeConflict, err.Error())
	case errors.Is(err, fixes.ErrRateLimited):
		return http.StatusTooManyRequests, errEnvelope(CodeRateLimited, err.Error())
	case errors.Is(err, fixes.ErrInvalid):
		return http.StatusBadRequest, errEnvelope(CodeBadRequest, err.Error())
	}
	return http.StatusInternalServerError, errEnvelope(CodeInternal, "the fix could not start")
}

func (s *server) fixActor(ctx context.Context) audit.Actor {
	a := audit.ActorFrom(ctx)
	if a.Login == audit.System.Login {
		if l := actorFrom(ctx); l != "unknown" {
			a.Login = l
		}
	}
	return a
}

// StartDoctorFix implements POST /api/v1/doctor/fixes.
func (s *server) StartDoctorFix(ctx context.Context, r gen.StartDoctorFixRequestObject) (gen.StartDoctorFixResponseObject, error) {
	if s.opts.DoctorFixes == nil {
		return gen.StartDoctorFixdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	if r.Body == nil {
		return gen.StartDoctorFixdefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errEnvelope(CodeBadRequest, "a body is needed")}, nil
	}
	req := fixes.Request{FindingID: r.Body.FindingId, ActionID: string(r.Body.ActionId)}
	if r.Body.Confirm != nil {
		req.Confirm = *r.Body.Confirm
	}
	fx, err := s.opts.DoctorFixes.Start(ctx, s.fixActor(ctx), req)
	if err != nil {
		code, body := fixFail(err)
		if code == http.StatusInternalServerError {
			s.opts.Logger.Error("doctor fix", "err", err)
		}
		return gen.StartDoctorFixdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.StartDoctorFix202JSONResponse(fixToAPI(fx)), nil
}

// GetDoctorFix implements GET /api/v1/doctor/fixes/{fixId}.
func (s *server) GetDoctorFix(_ context.Context, r gen.GetDoctorFixRequestObject) (gen.GetDoctorFixResponseObject, error) {
	if s.opts.DoctorFixes == nil {
		return gen.GetDoctorFixdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	fx, err := s.opts.DoctorFixes.Get(r.FixId)
	if err != nil {
		code, body := fixFail(err)
		return gen.GetDoctorFixdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.GetDoctorFix200JSONResponse(fixToAPI(fx)), nil
}

// RemoveDoctorLeftovers implements POST /api/v1/doctor/leftovers/remove.
func (s *server) RemoveDoctorLeftovers(ctx context.Context, r gen.RemoveDoctorLeftoversRequestObject) (gen.RemoveDoctorLeftoversResponseObject, error) {
	if s.opts.DoctorFixes == nil {
		return gen.RemoveDoctorLeftoversdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	if r.Body == nil {
		return gen.RemoveDoctorLeftoversdefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errEnvelope(CodeBadRequest, "a body is needed")}, nil
	}
	items := make([]fixes.LeftoverItem, 0, len(r.Body.Items))
	for _, it := range r.Body.Items {
		items = append(items, fixes.LeftoverItem{MachineID: it.MachineId, Kind: string(it.Kind), Name: it.Name})
	}
	confirm := r.Params.Confirm != nil && *r.Params.Confirm
	fx, err := s.opts.DoctorFixes.RemoveLeftovers(ctx, s.fixActor(ctx), items, confirm)
	if err != nil {
		code, body := fixFail(err)
		if code == http.StatusInternalServerError {
			s.opts.Logger.Error("doctor leftovers", "err", err)
		}
		return gen.RemoveDoctorLeftoversdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.RemoveDoctorLeftovers202JSONResponse(fixToAPI(fx)), nil
}
