package api

// Stubs of the runner pause, resume and drain routes (Part 4 port, CRSP602).

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// PauseRunner is not built yet; the backend task replaces this stub and deletes it here.
func (s *server) PauseRunner(_ context.Context, _ gen.PauseRunnerRequestObject) (gen.PauseRunnerResponseObject, error) {
	return gen.PauseRunnerdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// ResumeRunner is not built yet; the backend task replaces this stub and deletes it here.
func (s *server) ResumeRunner(_ context.Context, _ gen.ResumeRunnerRequestObject) (gen.ResumeRunnerResponseObject, error) {
	return gen.ResumeRunnerdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// DrainRunner is not built yet; the backend task replaces this stub and deletes it here.
func (s *server) DrainRunner(_ context.Context, _ gen.DrainRunnerRequestObject) (gen.DrainRunnerResponseObject, error) {
	return gen.DrainRunnerdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
