// Port round 1 (LOOK146 plan), task P6: job log service.
// P6 replaces this file.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// GetJobLog is not built yet. P6 replaces this file.
func (s *server) GetJobLog(_ context.Context, _ gen.GetJobLogRequestObject) (gen.GetJobLogResponseObject, error) {
	return gen.GetJobLogdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
