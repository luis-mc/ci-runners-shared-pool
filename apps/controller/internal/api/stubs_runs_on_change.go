package api

// Stub of the repository runs-on change route (Part 4 port, CRSP602).

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// SetRepositoryRunsOnChange is not built yet; the backend task replaces this stub and deletes it here.
func (s *server) SetRepositoryRunsOnChange(_ context.Context, _ gen.SetRepositoryRunsOnChangeRequestObject) (gen.SetRepositoryRunsOnChangeResponseObject, error) {
	return gen.SetRepositoryRunsOnChangedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
