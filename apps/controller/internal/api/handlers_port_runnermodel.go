// Console port contract (LOOK438, port T7): persistent runner recycling and Linux containers per machine (D87, D91, D95).
// Each operation answers 501 until port task T7 builds it in this file; the file is T7's alone.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// GetKeptRunnerSettings implements GET /api/v1/settings/kept-runners. Not built yet (T7).
func (s *server) GetKeptRunnerSettings(_ context.Context, _ gen.GetKeptRunnerSettingsRequestObject) (gen.GetKeptRunnerSettingsResponseObject, error) {
	return gen.GetKeptRunnerSettingsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// PutKeptRunnerSettings implements PUT /api/v1/settings/kept-runners. Not built yet (T7).
func (s *server) PutKeptRunnerSettings(_ context.Context, _ gen.PutKeptRunnerSettingsRequestObject) (gen.PutKeptRunnerSettingsResponseObject, error) {
	return gen.PutKeptRunnerSettingsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// SetMachineLinuxContainers implements PUT /api/v1/machines/{machineId}/linux-containers. Not built yet (T7).
func (s *server) SetMachineLinuxContainers(_ context.Context, _ gen.SetMachineLinuxContainersRequestObject) (gen.SetMachineLinuxContainersResponseObject, error) {
	return gen.SetMachineLinuxContainersdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
