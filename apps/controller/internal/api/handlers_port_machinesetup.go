// Console port contract (LOOK438, port T5): Get ready and Check of a joined machine (D706, D707, D801).
// Each operation answers 501 until port task T5 builds it in this file; the file is T5's alone.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// CreateMachineSetup implements POST /api/v1/machine-setups. Not built yet (T5).
func (s *server) CreateMachineSetup(_ context.Context, _ gen.CreateMachineSetupRequestObject) (gen.CreateMachineSetupResponseObject, error) {
	return gen.CreateMachineSetupdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// GetMachineSetup implements GET /api/v1/machine-setups/{setupId}. Not built yet (T5).
func (s *server) GetMachineSetup(_ context.Context, _ gen.GetMachineSetupRequestObject) (gen.GetMachineSetupResponseObject, error) {
	return gen.GetMachineSetupdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// ActOnMachineSetup implements POST /api/v1/machine-setups/{setupId}/{setupAction}. Not built yet (T5).
func (s *server) ActOnMachineSetup(_ context.Context, _ gen.ActOnMachineSetupRequestObject) (gen.ActOnMachineSetupResponseObject, error) {
	return gen.ActOnMachineSetupdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// CreateMachineCheck implements POST /api/v1/machine-checks. Not built yet (T5).
func (s *server) CreateMachineCheck(_ context.Context, _ gen.CreateMachineCheckRequestObject) (gen.CreateMachineCheckResponseObject, error) {
	return gen.CreateMachineCheckdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// GetMachineCheck implements GET /api/v1/machine-checks/{checkId}. Not built yet (T5).
func (s *server) GetMachineCheck(_ context.Context, _ gen.GetMachineCheckRequestObject) (gen.GetMachineCheckResponseObject, error) {
	return gen.GetMachineCheckdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// RetryMachineCheck implements POST /api/v1/machine-checks/{checkId}/retry. Not built yet (T5).
func (s *server) RetryMachineCheck(_ context.Context, _ gen.RetryMachineCheckRequestObject) (gen.RetryMachineCheckResponseObject, error) {
	return gen.RetryMachineCheckdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
