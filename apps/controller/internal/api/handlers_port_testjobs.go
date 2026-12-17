// Console port contract (LOOK438, port T8): Run a test job now (D800).
// Each operation answers 501 until port task T8 builds it in this file; the file is T8's alone.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// StartTestJobs implements POST /api/v1/test-jobs. Not built yet (T8).
func (s *server) StartTestJobs(_ context.Context, _ gen.StartTestJobsRequestObject) (gen.StartTestJobsResponseObject, error) {
	return gen.StartTestJobsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// ListTestJobs implements GET /api/v1/test-jobs. Not built yet (T8).
func (s *server) ListTestJobs(_ context.Context, _ gen.ListTestJobsRequestObject) (gen.ListTestJobsResponseObject, error) {
	return gen.ListTestJobsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
