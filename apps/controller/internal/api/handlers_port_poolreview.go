// Console port contract (LOOK438, port T7): the Review of Turn on: placement, ready, KVM, interim machine, spare (D781, D807, D808).
// Each operation answers 501 until port task T7 builds it in this file; the file is T7's alone.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// GetRepositoryPoolReview implements GET /api/v1/repositories/{repositoryId}/pool-review. Not built yet (T7).
func (s *server) GetRepositoryPoolReview(_ context.Context, _ gen.GetRepositoryPoolReviewRequestObject) (gen.GetRepositoryPoolReviewResponseObject, error) {
	return gen.GetRepositoryPoolReviewdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// PutRepositoryPoolReviewChoices implements PUT /api/v1/repositories/{repositoryId}/pool-review/choices. Not built yet (T7).
func (s *server) PutRepositoryPoolReviewChoices(_ context.Context, _ gen.PutRepositoryPoolReviewChoicesRequestObject) (gen.PutRepositoryPoolReviewChoicesResponseObject, error) {
	return gen.PutRepositoryPoolReviewChoicesdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
