// Console port contract (LOOK438, port T5): join links, the no-sign-in join page and the join plan (D708, D780, D807).
// Each operation answers 501 until port task T5 builds it in this file; the file is T5's alone.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// GetJoinPlan implements GET /api/v1/join-plan. Not built yet (T5).
func (s *server) GetJoinPlan(_ context.Context, _ gen.GetJoinPlanRequestObject) (gen.GetJoinPlanResponseObject, error) {
	return gen.GetJoinPlandefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// CreateJoinLink implements POST /api/v1/join-links. Not built yet (T5).
func (s *server) CreateJoinLink(_ context.Context, _ gen.CreateJoinLinkRequestObject) (gen.CreateJoinLinkResponseObject, error) {
	return gen.CreateJoinLinkdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// GetJoinLink implements GET /api/v1/join-links/{joinLinkId}. Not built yet (T5).
func (s *server) GetJoinLink(_ context.Context, _ gen.GetJoinLinkRequestObject) (gen.GetJoinLinkResponseObject, error) {
	return gen.GetJoinLinkdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// GetJoinPage implements GET /api/v1/join-pages/{code}. Not built yet (T5).
func (s *server) GetJoinPage(_ context.Context, _ gen.GetJoinPageRequestObject) (gen.GetJoinPageResponseObject, error) {
	return gen.GetJoinPagedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
