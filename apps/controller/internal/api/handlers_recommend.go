package api

// The recommendations route (CRSP730): a small rules-based list from data the controller already stores.

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

// GetRecommendations implements GET /api/v1/insights/recommendations. Viewers may read it.
func (s *server) GetRecommendations(ctx context.Context, _ gen.GetRecommendationsRequestObject) (gen.GetRecommendationsResponseObject, error) {
	fail := func(status int, code, msg string) (gen.GetRecommendationsResponseObject, error) {
		return gen.GetRecommendationsdefaultJSONResponse{StatusCode: status, Body: errBody(code, msg)}, nil
	}
	var rr jobsdata.RecommendationReader
	if s.opts.JobsData != nil {
		rr, _ = jobsdata.As[jobsdata.RecommendationReader](s.opts.JobsData)
	}
	if rr == nil {
		return fail(http.StatusNotImplemented, CodeNotImplemented, "this operation is not built yet")
	}
	now := s.now()
	facts, err := rr.PoolFacts(ctx, recQuery(now))
	if err != nil {
		s.opts.Logger.Error("recommendations", "err", err)
		return fail(http.StatusInternalServerError, CodeInternal, "internal error")
	}
	return gen.GetRecommendations200JSONResponse(gen.RecommendationList{Items: recommend(facts, now), GeneratedAt: now}), nil
}
