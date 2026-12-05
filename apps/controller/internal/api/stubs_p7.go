// Port round 1 (LOOK146 plan), task P7: run actions, commit checks, run notices.
// P7 replaces this file.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// RerunRun is not built yet. P7 replaces this file.
func (s *server) RerunRun(_ context.Context, _ gen.RerunRunRequestObject) (gen.RerunRunResponseObject, error) {
	return gen.RerunRundefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// ForceCancelRun is not built yet. P7 replaces this file.
func (s *server) ForceCancelRun(_ context.Context, _ gen.ForceCancelRunRequestObject) (gen.ForceCancelRunResponseObject, error) {
	return gen.ForceCancelRundefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// GetCommitChecks is not built yet. P7 replaces this file.
func (s *server) GetCommitChecks(_ context.Context, _ gen.GetCommitChecksRequestObject) (gen.GetCommitChecksResponseObject, error) {
	return gen.GetCommitChecksdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
