// Console port contract (LOOK438, port T7): persistent runner recycling and Linux containers per machine (D87, D91, D95).
// LOOK433 (port T7) builds them over Options.TurnOn; nil answers 501.

package api

import (
	"context"
	"errors"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// turnOnFail is the error answer of a Turn on operation: a refused value is 400, the rest as everywhere.
func turnOnFail(err error) (int, gen.ErrorEnvelope) {
	if errors.Is(err, runners.ErrBadRecycle) {
		return http.StatusBadRequest, gen.ErrorEnvelope{Error: gen.ErrorBody{Code: CodeBadRequest, Message: err.Error()}}
	}
	return failure(err)
}

// GetKeptRunnerSettings implements GET /api/v1/settings/kept-runners (D95, D782).
func (s *server) GetKeptRunnerSettings(ctx context.Context, _ gen.GetKeptRunnerSettingsRequestObject) (gen.GetKeptRunnerSettingsResponseObject, error) {
	if s.opts.TurnOn == nil {
		return gen.GetKeptRunnerSettingsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	v, err := s.opts.TurnOn.KeptRunners(ctx)
	if err != nil {
		code, body := turnOnFail(err)
		return gen.GetKeptRunnerSettingsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.GetKeptRunnerSettings200JSONResponse{RecycleJobs: v.RecycleJobs, RecycleDays: v.RecycleDays}, nil
}

// PutKeptRunnerSettings implements PUT /api/v1/settings/kept-runners (D95). Fields left out keep their value.
func (s *server) PutKeptRunnerSettings(ctx context.Context, r gen.PutKeptRunnerSettingsRequestObject) (gen.PutKeptRunnerSettingsResponseObject, error) {
	if s.opts.TurnOn == nil {
		return gen.PutKeptRunnerSettingsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	var jobs, days *int
	if r.Body != nil {
		jobs, days = r.Body.RecycleJobs, r.Body.RecycleDays
	}
	v, err := s.opts.TurnOn.SetKeptRunners(ctx, jobs, days, s.principal(ctx).Login)
	if err != nil {
		code, body := turnOnFail(err)
		return gen.PutKeptRunnerSettingsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.PutKeptRunnerSettings200JSONResponse{RecycleJobs: v.RecycleJobs, RecycleDays: v.RecycleDays}, nil
}

// SetMachineLinuxContainers implements PUT /api/v1/machines/{machineId}/linux-containers (D87, D91). Off, the
// machine's Linux jobs are no longer placed in fresh containers there.
func (s *server) SetMachineLinuxContainers(ctx context.Context, r gen.SetMachineLinuxContainersRequestObject) (gen.SetMachineLinuxContainersResponseObject, error) {
	if s.opts.TurnOn == nil || s.machinesOff() {
		return gen.SetMachineLinuxContainersdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	if r.Body == nil {
		return gen.SetMachineLinuxContainersdefaultJSONResponse{StatusCode: http.StatusBadRequest,
			Body: gen.ErrorEnvelope{Error: gen.ErrorBody{Code: CodeBadRequest, Message: "the request is not valid"}}}, nil
	}
	if _, err := s.opts.Machines.Get(ctx, r.MachineId); err != nil {
		return fail[gen.SetMachineLinuxContainersdefaultJSONResponse](s, err), nil
	}
	if err := s.opts.TurnOn.SetLinuxContainers(ctx, r.MachineId, r.Body.On, s.principal(ctx).Login); err != nil {
		code, body := turnOnFail(err)
		return gen.SetMachineLinuxContainersdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.SetMachineLinuxContainers200JSONResponse{MachineId: r.MachineId, On: r.Body.On}, nil
}

// SetMachineDesktop implements PUT /api/v1/machines/{machineId}/desktop (LOOK443, D781). On, placement keeps the
// machine light, the same as This PC.
func (s *server) SetMachineDesktop(ctx context.Context, r gen.SetMachineDesktopRequestObject) (gen.SetMachineDesktopResponseObject, error) {
	if s.opts.TurnOn == nil || s.machinesOff() {
		return gen.SetMachineDesktopdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	if r.Body == nil {
		return gen.SetMachineDesktopdefaultJSONResponse{StatusCode: http.StatusBadRequest,
			Body: gen.ErrorEnvelope{Error: gen.ErrorBody{Code: CodeBadRequest, Message: "the request is not valid"}}}, nil
	}
	if _, err := s.opts.Machines.Get(ctx, r.MachineId); err != nil {
		return fail[gen.SetMachineDesktopdefaultJSONResponse](s, err), nil
	}
	if err := s.opts.TurnOn.SetDesktop(ctx, r.MachineId, r.Body.On, s.principal(ctx).Login); err != nil {
		code, body := turnOnFail(err)
		return gen.SetMachineDesktopdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.SetMachineDesktop200JSONResponse{MachineId: r.MachineId, On: r.Body.On}, nil
}
