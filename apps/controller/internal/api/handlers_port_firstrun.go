// Console port contract (LOOK438, port T5): the first run consents and the end of Add machines (D802, D804, D807).
// Each operation answers 501 until port task T5 builds it in this file; the file is T5's alone.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// GetSetupConsents implements GET /api/v1/setup/consents. Not built yet (T5).
func (s *server) GetSetupConsents(_ context.Context, _ gen.GetSetupConsentsRequestObject) (gen.GetSetupConsentsResponseObject, error) {
	return gen.GetSetupConsentsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// PutSetupConsents implements PUT /api/v1/setup/consents. Not built yet (T5).
func (s *server) PutSetupConsents(_ context.Context, _ gen.PutSetupConsentsRequestObject) (gen.PutSetupConsentsResponseObject, error) {
	return gen.PutSetupConsentsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// FinishSetupMachines implements POST /api/v1/setup/machines-done. Not built yet (T5).
func (s *server) FinishSetupMachines(_ context.Context, _ gen.FinishSetupMachinesRequestObject) (gen.FinishSetupMachinesResponseObject, error) {
	return gen.FinishSetupMachinesdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
