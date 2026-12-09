package api

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/analytics"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
)

type fakeAnalytics struct{ err error }

func (f fakeAnalytics) Suggestions(_ context.Context, days int) (analytics.SuggestionList, error) {
	if days == 5 {
		return analytics.SuggestionList{}, analytics.ErrBadDays
	}
	return analytics.SuggestionList{Items: []analytics.Suggestion{{ID: "finding-1", Kind: analytics.KindCache, Title: "Cache", State: analytics.Open, Action: "machine_slots", FindingID: 1}}, OpenCount: 1}, f.err
}
func (f fakeAnalytics) Apply(_ context.Context, id string) (analytics.Suggestion, error) {
	return analytics.Suggestion{ID: id, State: analytics.Applied}, f.err
}
func (f fakeAnalytics) Hide(_ context.Context, id string) (analytics.Suggestion, error) {
	return analytics.Suggestion{ID: id, State: analytics.Hidden, HiddenUntil: time.Now().Add(time.Hour)}, f.err
}
func (f fakeAnalytics) Show(_ context.Context, id string) (analytics.Suggestion, error) {
	return analytics.Suggestion{ID: id, State: analytics.Open}, f.err
}
func (f fakeAnalytics) RunElsewhere(context.Context, int) (analytics.ElsewhereList, error) {
	return analytics.ElsewhereList{Items: []analytics.ElsewhereItem{{Repository: "o/r", Job: "build", UnknownReason: analytics.TooFewRuns}}}, f.err
}
func (f fakeAnalytics) FailureCauses(_ context.Context, days int) (analytics.Causes, error) {
	if days == 3 {
		return analytics.Causes{}, analytics.ErrBadDays
	}
	return analytics.Causes{Causes: []analytics.CauseRow{{Cause: "runner", Jobs: 1, Detail: []analytics.Count{{Reason: analytics.ReasonSetupStep, Jobs: 1}}}}}, f.err
}

func analyticsCall(role auth.Role, svc AnalyticsService, method, target string) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	Register(mux, Options{Version: "test", Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Analytics: svc, Authn: asRole(role)})
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequestWithContext(context.Background(), method, target, nil))
	return rec
}

func TestAnalyticsRoutes(t *testing.T) {
	cases := []struct {
		name   string
		role   auth.Role
		svc    AnalyticsService
		method string
		target string
		status int
	}{
		{"list", auth.RoleViewer, fakeAnalytics{}, "GET", "/api/v1/analytics/suggestions", 200},
		{"list bad days", auth.RoleViewer, fakeAnalytics{}, "GET", "/api/v1/analytics/suggestions?days=5", 400},
		{"list no service", auth.RoleViewer, nil, "GET", "/api/v1/analytics/suggestions", 501},
		{"apply admin", auth.RoleAdmin, fakeAnalytics{}, "POST", "/api/v1/analytics/suggestions/finding-1/apply", 200},
		{"apply viewer", auth.RoleViewer, fakeAnalytics{}, "POST", "/api/v1/analytics/suggestions/finding-1/apply", 403},
		{"hide admin", auth.RoleAdmin, fakeAnalytics{}, "POST", "/api/v1/analytics/suggestions/finding-1/hide", 200},
		{"show admin", auth.RoleAdmin, fakeAnalytics{}, "POST", "/api/v1/analytics/suggestions/finding-1/show", 200},
		{"show conflict", auth.RoleAdmin, fakeAnalytics{err: analytics.ErrConflict}, "POST", "/api/v1/analytics/suggestions/finding-1/show", 409},
		{"hide unknown", auth.RoleAdmin, fakeAnalytics{err: analytics.ErrNotFound}, "POST", "/api/v1/analytics/suggestions/finding-9/hide", 404},
		{"hide no service", auth.RoleAdmin, nil, "POST", "/api/v1/analytics/suggestions/finding-1/hide", 501},
		{"elsewhere", auth.RoleViewer, fakeAnalytics{}, "GET", "/api/v1/analytics/run-elsewhere?days=7", 200},
		{"causes", auth.RoleViewer, fakeAnalytics{}, "GET", "/api/v1/analytics/failure-causes", 200},
		{"causes bad days", auth.RoleViewer, fakeAnalytics{}, "GET", "/api/v1/analytics/failure-causes?days=3", 400},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec := analyticsCall(tc.role, tc.svc, tc.method, tc.target)
			if rec.Code != tc.status {
				t.Fatalf("status %d, want %d: %s", rec.Code, tc.status, rec.Body.String())
			}
		})
	}
}
