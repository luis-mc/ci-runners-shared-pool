package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// RegistrationsService is the part of the runner service the registrations list
// needs (CRSP837, LOOK509). *runners.Service implements it. It is separate from
// RunnersService so a fake of the runner operations need not carry it.
type RegistrationsService interface {
	ListRegistrations(ctx context.Context) ([]runners.Registration, error)
	RemoveRegistrationByID(ctx context.Context, id string, confirm bool, actor string) error
}

var _ RegistrationsService = (*runners.Service)(nil)

func toGenRegistration(g runners.Registration) gen.RunnerRegistration {
	out := gen.RunnerRegistration{
		Id: g.ID, Name: g.Name, MachineId: g.MachineID, MachineName: g.MachineName, Os: gen.OS(g.OS),
		State: gen.RunnerRegistrationState(g.State), Labels: append([]string{}, g.Labels...), LastJob: g.LastJob, MadeByCrsp: g.MadeByCrsp,
	}
	if g.Repository != "" {
		v := g.Repository
		out.Repository = &v
	}
	if g.SlotID != "" {
		v := g.SlotID
		out.SlotId = &v
	}
	if g.Why != "" {
		v := g.Why
		out.Why = &v
	}
	if g.Fix != "" {
		v := gen.RunnerRegistrationFix(g.Fix)
		out.Fix = &v
	}
	return out
}

// ListRunnerRegistrations implements GET /api/v1/runner-registrations.
func (s *server) ListRunnerRegistrations(ctx context.Context, _ gen.ListRunnerRegistrationsRequestObject) (gen.ListRunnerRegistrationsResponseObject, error) {
	rs, ok := s.opts.Runners.(RegistrationsService)
	if !ok || s.opts.Runners == nil {
		return gen.ListRunnerRegistrationsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	list, err := rs.ListRegistrations(ctx)
	if err != nil {
		code, body := runnerFail(err)
		return gen.ListRunnerRegistrationsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	items := make([]gen.RunnerRegistration, 0, len(list))
	for _, g := range list {
		items = append(items, toGenRegistration(g))
	}
	return gen.ListRunnerRegistrations200JSONResponse{Items: items}, nil
}

// RemoveRunnerRegistration implements POST /api/v1/runner-registrations/{registrationId}/remove.
func (s *server) RemoveRunnerRegistration(ctx context.Context, req gen.RemoveRunnerRegistrationRequestObject) (gen.RemoveRunnerRegistrationResponseObject, error) {
	rs, ok := s.opts.Runners.(RegistrationsService)
	if !ok || s.opts.Runners == nil {
		return gen.RemoveRunnerRegistrationdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	confirm := req.Params.Confirm != nil && *req.Params.Confirm
	if err := rs.RemoveRegistrationByID(ctx, req.RegistrationId, confirm, actorFrom(ctx)); err != nil {
		code, body := runnerFail(err)
		return gen.RemoveRunnerRegistrationdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.RemoveRunnerRegistration200JSONResponse{Id: req.RegistrationId}, nil
}
