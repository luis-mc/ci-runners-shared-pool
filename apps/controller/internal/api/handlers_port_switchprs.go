// Console port contract (LOOK438, port T8): the pull requests of Turn on and Merge them for me (D779, D805).
// Each operation answers 501 until port task T8 builds it in this file; the file is T8's alone.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// GetRepositorySwitchPr implements GET /api/v1/repositories/{repositoryId}/switch-pr. Not built yet (T8).
func (s *server) GetRepositorySwitchPr(_ context.Context, _ gen.GetRepositorySwitchPrRequestObject) (gen.GetRepositorySwitchPrResponseObject, error) {
	return gen.GetRepositorySwitchPrdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// MergeSwitchPrs implements POST /api/v1/switch-prs/merge. Not built yet (T8).
func (s *server) MergeSwitchPrs(_ context.Context, _ gen.MergeSwitchPrsRequestObject) (gen.MergeSwitchPrsResponseObject, error) {
	return gen.MergeSwitchPrsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
