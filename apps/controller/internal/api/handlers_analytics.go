package api

import (
	"context"
	"errors"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/analytics"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
)

// AnalyticsService is what the Analytics routes need (CRSP752). analytics.Service implements it.
type AnalyticsService interface {
	Suggestions(ctx context.Context, days int) (analytics.SuggestionList, error)
	Apply(ctx context.Context, id string) (analytics.Suggestion, error)
	Hide(ctx context.Context, id string) (analytics.Suggestion, error)
	Show(ctx context.Context, id string) (analytics.Suggestion, error)
	RunElsewhere(ctx context.Context, days int) (analytics.ElsewhereList, error)
	FailureCauses(ctx context.Context, days int) (analytics.Causes, error)
}

func (s *server) analyticsFail(op string, err error) (int, gen.ErrorEnvelope) {
	switch {
	case errors.Is(err, analytics.ErrBadDays):
		return http.StatusBadRequest, errBody(CodeBadRequest, err.Error())
	case errors.Is(err, analytics.ErrNotFound):
		return http.StatusNotFound, errBody(CodeNotFound, err.Error())
	case errors.Is(err, analytics.ErrConflict):
		return http.StatusConflict, errBody(CodeConflict, err.Error())
	}
	s.opts.Logger.Error("analytics request failed", "op", op, "err", err)
	return http.StatusInternalServerError, errBody(CodeInternal, "internal error")
}

func optInt(v int) *int {
	if v <= 0 {
		return nil
	}
	return &v
}

func toGenSuggestion(x analytics.Suggestion) gen.AnalyticsSuggestion {
	out := gen.AnalyticsSuggestion{Id: x.ID, Kind: gen.AnalyticsSuggestionKind(x.Kind), Title: x.Title, Why: x.Why,
		Confidence: gen.AnalyticsSuggestionConfidence(x.Confidence), FirstSeen: x.FirstSeen, LastSeen: x.LastSeen}
	out.Saving.MinutesWeek = x.MinutesWeek
	out.Basis.Jobs, out.Basis.From, out.Basis.To = x.Jobs, x.From, x.To
	out.Basis.Text = basisText(x)
	if x.Repository != "" {
		out.Target.Repository = &x.Repository
	}
	if x.Subject != "" {
		out.Target.Subject = &x.Subject
	}
	if x.FindingID > 0 {
		id := x.FindingID
		out.FindingId = &id
	}
	if x.Action != "" {
		out.Apply = &struct {
			Action    gen.AnalyticsSuggestionApplyAction `json:"action"`
			FindingId int64                              `json:"finding_id"`
		}{Action: gen.AnalyticsSuggestionApplyAction(x.Action), FindingId: x.FindingID}
	}
	out.State = gen.AnalyticsSuggestionState{State: gen.AnalyticsSuggestionStateState(x.State), HiddenUntil: optTime(x.HiddenUntil), AppliedAt: optTime(x.AppliedAt)}
	return out
}

func basisText(x analytics.Suggestion) string {
	if x.Jobs == 0 {
		return "Measured from the job history of the pool."
	}
	return "Measured from the finished jobs of the range."
}

// ListAnalyticsSuggestions implements GET /api/v1/analytics/suggestions.
func (s *server) ListAnalyticsSuggestions(ctx context.Context, req gen.ListAnalyticsSuggestionsRequestObject) (gen.ListAnalyticsSuggestionsResponseObject, error) {
	fail := func(status int, body gen.ErrorEnvelope) (gen.ListAnalyticsSuggestionsResponseObject, error) {
		return gen.ListAnalyticsSuggestionsdefaultJSONResponse{StatusCode: status, Body: body}, nil
	}
	if s.opts.Analytics == nil {
		return fail(http.StatusNotImplemented, notImplemented())
	}
	l, err := s.opts.Analytics.Suggestions(ctx, daysOf(req.Params.Days))
	if err != nil {
		return fail(s.analyticsFail("listAnalyticsSuggestions", err))
	}
	out := gen.AnalyticsSuggestionList{Items: make([]gen.AnalyticsSuggestion, 0, len(l.Items)), OpenCount: l.OpenCount,
		OpenMinutesWeek: l.OpenMinutes, EnoughData: l.EnoughData, GeneratedAt: l.Generated}
	for _, x := range l.Items {
		out.Items = append(out.Items, toGenSuggestion(x))
	}
	return gen.ListAnalyticsSuggestions200JSONResponse(out), nil
}

func (s *server) analyticsChange(ctx context.Context, op, event, id string, do func(context.Context, string) (analytics.Suggestion, error)) (gen.AnalyticsSuggestion, int, gen.ErrorEnvelope, bool) {
	if s.opts.Analytics == nil {
		return gen.AnalyticsSuggestion{}, http.StatusNotImplemented, notImplemented(), false
	}
	x, err := do(ctx, id)
	if err != nil {
		st, body := s.analyticsFail(op, err)
		return gen.AnalyticsSuggestion{}, st, body, false
	}
	if s.opts.Audit != nil {
		_ = s.opts.Audit.Record(ctx, audit.ActorFrom(ctx), event, audit.Target{Type: "analytics_suggestion", ID: id}, nil)
	}
	return toGenSuggestion(x), 0, gen.ErrorEnvelope{}, true
}

// ApplyAnalyticsSuggestion implements POST /api/v1/analytics/suggestions/{suggestionId}/apply.
func (s *server) ApplyAnalyticsSuggestion(ctx context.Context, req gen.ApplyAnalyticsSuggestionRequestObject) (gen.ApplyAnalyticsSuggestionResponseObject, error) {
	x, st, body, ok := s.analyticsChange(ctx, "applyAnalyticsSuggestion", "analytics.suggestion_apply", req.SuggestionId, s.analyticsOp(func(a AnalyticsService) func(context.Context, string) (analytics.Suggestion, error) { return a.Apply }))
	if !ok {
		return gen.ApplyAnalyticsSuggestiondefaultJSONResponse{StatusCode: st, Body: body}, nil
	}
	return gen.ApplyAnalyticsSuggestion200JSONResponse(x), nil
}

// HideAnalyticsSuggestion implements POST /api/v1/analytics/suggestions/{suggestionId}/hide.
func (s *server) HideAnalyticsSuggestion(ctx context.Context, req gen.HideAnalyticsSuggestionRequestObject) (gen.HideAnalyticsSuggestionResponseObject, error) {
	x, st, body, ok := s.analyticsChange(ctx, "hideAnalyticsSuggestion", "analytics.suggestion_hide", req.SuggestionId, s.analyticsOp(func(a AnalyticsService) func(context.Context, string) (analytics.Suggestion, error) { return a.Hide }))
	if !ok {
		return gen.HideAnalyticsSuggestiondefaultJSONResponse{StatusCode: st, Body: body}, nil
	}
	return gen.HideAnalyticsSuggestion200JSONResponse(x), nil
}

// ShowAnalyticsSuggestion implements POST /api/v1/analytics/suggestions/{suggestionId}/show.
func (s *server) ShowAnalyticsSuggestion(ctx context.Context, req gen.ShowAnalyticsSuggestionRequestObject) (gen.ShowAnalyticsSuggestionResponseObject, error) {
	x, st, body, ok := s.analyticsChange(ctx, "showAnalyticsSuggestion", "analytics.suggestion_show", req.SuggestionId, s.analyticsOp(func(a AnalyticsService) func(context.Context, string) (analytics.Suggestion, error) { return a.Show }))
	if !ok {
		return gen.ShowAnalyticsSuggestiondefaultJSONResponse{StatusCode: st, Body: body}, nil
	}
	return gen.ShowAnalyticsSuggestion200JSONResponse(x), nil
}

// analyticsOp picks one method of the service; with no service it returns a function that is never called
// (analyticsChange answers 501 first).
func (s *server) analyticsOp(pick func(AnalyticsService) func(context.Context, string) (analytics.Suggestion, error)) func(context.Context, string) (analytics.Suggestion, error) {
	if s.opts.Analytics == nil {
		return nil
	}
	return pick(s.opts.Analytics)
}

// ListAnalyticsRunElsewhere implements GET /api/v1/analytics/run-elsewhere.
func (s *server) ListAnalyticsRunElsewhere(ctx context.Context, req gen.ListAnalyticsRunElsewhereRequestObject) (gen.ListAnalyticsRunElsewhereResponseObject, error) {
	fail := func(status int, body gen.ErrorEnvelope) (gen.ListAnalyticsRunElsewhereResponseObject, error) {
		return gen.ListAnalyticsRunElsewheredefaultJSONResponse{StatusCode: status, Body: body}, nil
	}
	if s.opts.Analytics == nil {
		return fail(http.StatusNotImplemented, notImplemented())
	}
	l, err := s.opts.Analytics.RunElsewhere(ctx, daysOf(req.Params.Days))
	if err != nil {
		return fail(s.analyticsFail("listAnalyticsRunElsewhere", err))
	}
	out := gen.AnalyticsRunElsewhereList{Items: make([]gen.AnalyticsRunElsewhereItem, 0, len(l.Items)), Days: l.Days, GeneratedAt: l.Generated}
	for _, it := range l.Items {
		g := gen.AnalyticsRunElsewhereItem{Repository: it.Repository, Job: it.Job, Known: it.Known, Candidates: make([]gen.AnalyticsCandidate, 0, len(it.Candidates)),
			RanOn: gen.AnalyticsRanOn{Kind: gen.AnalyticsRanOnKind(it.RanOn.Kind), Label: it.RanOn.Label, Runs: it.RanOn.Runs,
				RunP50Seconds: optInt(it.RanOn.P50Seconds), WaitP50Seconds: optInt(it.RanOn.WaitSeconds)}}
		if it.RanOn.CostWeek != nil {
			g.RanOn.CostWeek = fl32p(*it.RanOn.CostWeek)
		}
		if it.UnknownReason != "" {
			r := gen.AnalyticsRunElsewhereItemUnknownReason(it.UnknownReason)
			g.UnknownReason = &r
		}
		for _, c := range it.Candidates {
			gc := gen.AnalyticsCandidate{MachineId: c.MachineID, Machine: c.Machine, Os: c.OS, Arch: c.Arch, Online: c.Online, Runs: c.Runs,
				ExpectedWaitSeconds: c.WaitSeconds, ExpectedRunSeconds: c.RunSeconds, ChangeSeconds: c.ChangeSeconds}
			if c.ChangeMoneyWeek != nil {
				gc.ChangeMoneyWeek = fl32p(*c.ChangeMoneyWeek)
			}
			g.Candidates = append(g.Candidates, gc)
		}
		out.Items = append(out.Items, g)
	}
	return gen.ListAnalyticsRunElsewhere200JSONResponse(out), nil
}

// GetAnalyticsFailureCauses implements GET /api/v1/analytics/failure-causes.
func (s *server) GetAnalyticsFailureCauses(ctx context.Context, req gen.GetAnalyticsFailureCausesRequestObject) (gen.GetAnalyticsFailureCausesResponseObject, error) {
	fail := func(status int, body gen.ErrorEnvelope) (gen.GetAnalyticsFailureCausesResponseObject, error) {
		return gen.GetAnalyticsFailureCausesdefaultJSONResponse{StatusCode: status, Body: body}, nil
	}
	if s.opts.Analytics == nil {
		return fail(http.StatusNotImplemented, notImplemented())
	}
	c, err := s.opts.Analytics.FailureCauses(ctx, daysOf(req.Params.Days))
	if err != nil {
		return fail(s.analyticsFail("getAnalyticsFailureCauses", err))
	}
	out := gen.AnalyticsFailureCauses{Days: c.Days, TotalFailed: c.TotalFailed, GeneratedAt: c.Generated,
		Causes: make([]gen.AnalyticsCauseRow, 0, len(c.Causes)), ByRepository: make([]gen.AnalyticsRepoCauses, 0, len(c.ByRepo))}
	for _, r := range c.Causes {
		row := gen.AnalyticsCauseRow{Cause: gen.AnalyticsCauseRowCause(r.Cause), Jobs: r.Jobs, Share: fl32(r.Share)}
		row.Reruns.FailedRerun, row.Reruns.RerunPassed = r.Reruns.Failed, r.Reruns.Passed
		if r.Reruns.LastResult != "" {
			res, at := r.Reruns.LastResult, r.Reruns.LastAt
			row.Reruns.LastResult = &res
			if !at.IsZero() {
				row.Reruns.LastAt = &at
			}
		}
		if len(r.Detail) > 0 {
			d := make([]struct {
				Jobs   int                               `json:"jobs"`
				Reason gen.AnalyticsCauseRowDetailReason `json:"reason"`
			}, 0, len(r.Detail))
			for _, x := range r.Detail {
				d = append(d, struct {
					Jobs   int                               `json:"jobs"`
					Reason gen.AnalyticsCauseRowDetailReason `json:"reason"`
				}{Jobs: x.Jobs, Reason: gen.AnalyticsCauseRowDetailReason(x.Reason)})
			}
			row.Detail = &d
		}
		out.Causes = append(out.Causes, row)
	}
	for _, r := range c.ByRepo {
		out.ByRepository = append(out.ByRepository, gen.AnalyticsRepoCauses{Repository: r.Repository, Code: r.Code, Flaky: r.Flaky, Runner: r.Runner, Cancelled: r.Cancelled})
	}
	return gen.GetAnalyticsFailureCauses200JSONResponse(out), nil
}

// daysOf is the range of a request: the default when absent. The service checks the value.
func daysOf[T ~int](p *T) int {
	if p == nil {
		return insights.DefaultDays
	}
	return int(*p)
}
