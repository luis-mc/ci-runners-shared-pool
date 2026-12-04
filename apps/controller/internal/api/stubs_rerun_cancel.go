package api

// Stubs of the job re-run and run cancel routes (Part 4 port, CRSP602); they need the optional actions:write permission.

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// RerunJob is not built yet; the backend task replaces this stub and deletes it here.
func (s *server) RerunJob(_ context.Context, _ gen.RerunJobRequestObject) (gen.RerunJobResponseObject, error) {
	return gen.RerunJobdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// CancelRun is not built yet; the backend task replaces this stub and deletes it here.
func (s *server) CancelRun(_ context.Context, _ gen.CancelRunRequestObject) (gen.CancelRunResponseObject, error) {
	return gen.CancelRundefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
