// Port round 1 (LOOK146 plan), task P9: analytics data.
// P9 replaces this file.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// GetWorkflowFailures is not built yet. P9 replaces this file.
func (s *server) GetWorkflowFailures(_ context.Context, _ gen.GetWorkflowFailuresRequestObject) (gen.GetWorkflowFailuresResponseObject, error) {
	return gen.GetWorkflowFailuresdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// GetElsewhere is not built yet. P9 replaces this file.
func (s *server) GetElsewhere(_ context.Context, _ gen.GetElsewhereRequestObject) (gen.GetElsewhereResponseObject, error) {
	return gen.GetElsewheredefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// UnhideInsightFinding is not built yet. P9 replaces this file.
func (s *server) UnhideInsightFinding(_ context.Context, _ gen.UnhideInsightFindingRequestObject) (gen.UnhideInsightFindingResponseObject, error) {
	return gen.UnhideInsightFindingdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
