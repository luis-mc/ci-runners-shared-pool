package api

// Port round 1, task P9: a contract test per endpoint and field P9 serves.

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backup"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights/elsewhere"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights/guardrails"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights/tests"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights/trends"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights/waits"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

var p9Now = time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)

type p9Src []insights.JobFact

func (s p9Src) JobsBetween(_ context.Context, w insights.Window, _ int64) ([]insights.JobFact, error) {
	var out []insights.JobFact
	for _, j := range s {
		if !j.CreatedAt.Before(w.From) && j.CreatedAt.Before(w.To) {
			out = append(out, j)
		}
	}
	return out, nil
}

func p9Job(id, run int64, sha, result string, ago time.Duration) insights.JobFact {
	end := p9Now.Add(-ago)
	return insights.JobFact{ID: id, RepositoryID: 1, Repository: "o/r", RunID: run, RunAttempt: 1, Workflow: "ci.yml", JobIdent: "o/r ci build", JobName: "build",
		HeadSHA: sha, Result: result, CreatedAt: end.Add(-2 * time.Minute), StartedAt: end.Add(-time.Minute), CompletedAt: end}
}

func p9Area() *InsightsArea {
	jobs := p9Src{
		p9Job(1, 1, "a", "failure", 72*time.Hour), p9Job(2, 2, "a", "success", 48*time.Hour), p9Job(3, 3, "b", "failure", 24*time.Hour),
		func() insights.JobFact {
			j := p9Job(4, 4, "c", "success", 5*time.Hour)
			j.Origin, j.Workflow, j.JobName, j.RunnerLabels = insights.OriginHosted, "other.yml", "lint", []string{"Linux", "X64"}
			j.Labels = []string{"crsp-pool"}
			return j
		}(),
	}
	return &InsightsArea{
		Trends: trends.NewReader(jobs, func() time.Time { return p9Now }),
		Elsewhere: elsewhere.NewReader(jobs, elsewhere.Options{Now: func() time.Time { return p9Now },
			PerMinute: func(context.Context, string) (float64, bool) { return 0.01, true }}),
		Now: func() time.Time { return p9Now },
	}
}

func p9Mux(role auth.Role, a *InsightsArea, extra func(*Options)) *http.ServeMux {
	mux := http.NewServeMux()
	o := Options{Version: "t", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Authn: asRole(role), Insights: a, Now: func() time.Time { return p9Now }}
	if extra != nil {
		extra(&o)
	}
	Register(mux, o)
	return mux
}

func TestP9WorkflowFailures(t *testing.T) {
	mux := p9Mux(auth.RoleViewer, p9Area(), nil)
	rec := do(mux, "GET", "/api/v1/insights/workflow-failures?days=7", "")
	if rec.Code != 200 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	out := decode[gen.WorkflowFailures](t, rec)
	if out.Days != 7 || len(out.Items) != 2 || out.Items[0].Workflow != "ci.yml" {
		t.Fatalf("%+v", out)
	}
	ci := out.Items[0]
	if ci.Runs != 3 || ci.Failed != 2 || ci.Flaky != 1 || ci.LatestFailedRunId == nil || *ci.LatestFailedRunId != 3 {
		t.Fatalf("%+v", ci)
	}
	if out.FlakeTrend == nil || len(*out.FlakeTrend) != 8 {
		t.Fatalf("trend %+v", out.FlakeTrend)
	}
	if rec := do(mux, "GET", "/api/v1/insights/workflow-failures", ""); rec.Code != 200 || decode[gen.WorkflowFailures](t, rec).Days != 14 {
		t.Fatalf("default days: %d", rec.Code)
	}
	if rec := do(mux, "GET", "/api/v1/insights/workflow-failures?days=5", ""); rec.Code != 400 {
		t.Fatalf("bad days: %d", rec.Code)
	}
	if rec := do(p9Mux(auth.RoleViewer, &InsightsArea{}, nil), "GET", "/api/v1/insights/workflow-failures", ""); rec.Code != 501 {
		t.Fatalf("no reader: %d", rec.Code)
	}
}

func TestP9Elsewhere(t *testing.T) {
	mux := p9Mux(auth.RoleViewer, p9Area(), nil)
	rec := do(mux, "GET", "/api/v1/insights/elsewhere?days=7", "")
	if rec.Code != 200 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	out := decode[gen.ElsewhereReport](t, rec)
	if out.Days != 7 || len(out.Items) != 1 {
		t.Fatalf("%+v", out)
	}
	it := out.Items[0]
	if it.JobName != "lint" || it.Why != gen.ElsewhereJobWhyCloud || it.CostUsd == nil || *it.CostUsd < 0.0099 || *it.CostUsd > 0.0101 || it.TookSeconds != 60 || it.RunnerLabels[0] != "Linux" {
		t.Fatalf("%+v", it)
	}
	if out.TotalCostUsd < 0.0099 {
		t.Fatalf("total %v", out.TotalCostUsd)
	}
	if rec := do(mux, "GET", "/api/v1/insights/elsewhere?days=2", ""); rec.Code != 400 {
		t.Fatalf("bad days: %d", rec.Code)
	}
	if rec := do(p9Mux(auth.RoleViewer, &InsightsArea{}, nil), "GET", "/api/v1/insights/elsewhere", ""); rec.Code != 501 {
		t.Fatalf("no reader: %d", rec.Code)
	}
}

type p9Findings struct {
	fakeFindings
	hidden map[int64]bool
}

type p9Unhider struct{ f *p9Findings }

func (u p9Unhider) Unhide(_ context.Context, id int64, _ time.Time) error {
	if _, err := u.f.Get(context.Background(), id); err != nil {
		return insights.ErrNotFound
	}
	if !u.f.hidden[id] {
		return insights.ErrNotHidden
	}
	delete(u.f.hidden, id)
	return nil
}

func TestP9UnhideAndHiddenList(t *testing.T) {
	db, err := backup.OpenDBForTests(context.Background(), t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	log := audit.New(db)
	ff := &p9Findings{fakeFindings: fakeFindings{items: []insights.StoredFinding{{ID: 7, Finding: insights.Finding{Kind: insights.KindPoolSize, Scope: insights.ScopePool,
		Area: insights.AreaPool, Title: "t", Fix: "f"}, FirstSeen: p9Now, LastSeen: p9Now}}}, hidden: map[int64]bool{7: true}}
	area := &InsightsArea{Findings: ff, Unhide: p9Unhider{ff}, Now: func() time.Time { return p9Now }}
	mux := p9Mux(auth.RoleAdmin, area, func(o *Options) { o.Audit = log })

	if rec := do(mux, "GET", "/api/v1/insights/findings?state=hidden", ""); rec.Code != 200 || !ff.got.Hidden || ff.got.Resolved {
		t.Fatalf("hidden list: %d %+v", rec.Code, ff.got)
	}
	if rec := do(mux, "GET", "/api/v1/insights/findings?state=nope", ""); rec.Code != 400 {
		t.Fatalf("bad state: %d", rec.Code)
	}
	if rec := do(mux, "POST", "/api/v1/insights/findings/99/unhide", ""); rec.Code != 404 {
		t.Fatalf("missing: %d", rec.Code)
	}
	rec := do(mux, "POST", "/api/v1/insights/findings/7/unhide", "")
	if rec.Code != 200 || decode[gen.InsightFinding](t, rec).Id != 7 {
		t.Fatalf("unhide: %d %s", rec.Code, rec.Body)
	}
	if rec := do(mux, "POST", "/api/v1/insights/findings/7/unhide", ""); rec.Code != 409 {
		t.Fatalf("not hidden: %d", rec.Code)
	}
	page, err := log.List(context.Background(), audit.Filter{Action: "insight.unhide"})
	if err != nil || len(page.Items) != 1 || page.Items[0].TargetID != "7" {
		t.Fatalf("audit rows: %+v %v", page, err)
	}
	if s := audit.Sentence(audit.WordsInput{Action: "insight.unhide", Actor: "tester"}); !strings.Contains(s, "hidden finding") {
		t.Fatalf("sentence %q", s)
	}
	if rec := do(p9Mux(auth.RoleViewer, area, nil), "POST", "/api/v1/insights/findings/7/unhide", ""); rec.Code != 403 {
		t.Fatalf("viewer: %d", rec.Code)
	}
	if rec := do(p9Mux(auth.RoleAdmin, &InsightsArea{Findings: ff}, nil), "POST", "/api/v1/insights/findings/7/unhide", ""); rec.Code != 501 {
		t.Fatalf("no unhider: %d", rec.Code)
	}
}

type p9Waits struct{ group waits.Group }

func (w *p9Waits) SplitBy(_ context.Context, _ int, g waits.Group, _ int64, _ time.Duration) ([]waits.Row, error) {
	w.group = g
	return []waits.Row{{Key: "macos-arm64", Jobs: 2}}, nil
}

func TestP9WaitSplitOSArch(t *testing.T) {
	w := &p9Waits{}
	mux := p9Mux(auth.RoleViewer, &InsightsArea{Waits: w}, nil)
	rec := do(mux, "GET", "/api/v1/insights/waits?group=os_arch&days=30", "")
	if rec.Code != 200 || w.group != waits.ByOSArch {
		t.Fatalf("%d %s group=%q", rec.Code, rec.Body, w.group)
	}
	if rows := insightBody(t, rec)["rows"].([]any); rows[0].(map[string]any)["key"] != "macos-arm64" {
		t.Fatalf("%v", rows)
	}
	if rec := do(mux, "GET", "/api/v1/insights/waits?group=nope", ""); rec.Code != 400 {
		t.Fatalf("bad group: %d", rec.Code)
	}
}

type p9Tests struct{}

func (p9Tests) Tests(context.Context, tests.View, int64, int, int, string) ([]tests.Insight, int, string, bool, error) {
	return []tests.Insight{{TestID: "t1", Name: "dup", Repository: "o/r", Runs: 3, Copies: 2, Files: []string{"a_test.go", "b_test.go"}}}, 1, "", true, nil
}

type p9Guards struct{}

func (p9Guards) SaveReport(context.Context, int64, int64, string, guardrails.Report, time.Time) error {
	return nil
}
func (p9Guards) SaveOwn(context.Context, int64, guardrails.Entry, time.Time) error { return nil }
func (p9Guards) Status(context.Context, int64) ([]guardrails.Status, error) {
	total, weeks := guardrails.BreakWeeks8([]time.Time{p9Now.Add(-24 * time.Hour), p9Now.Add(-48 * time.Hour)}, p9Now)
	return []guardrails.Status{{RepositoryID: 1, Repository: "o/r", Guardrails: []guardrails.StatusEntry{
		{Entry: guardrails.Entry{Guardrail: insights.Guardrail("G1"), State: guardrails.Broken, Count: 2}, Source: guardrails.FromGuardReport, Breaks8Weeks: total, BreaksByWeek: weeks},
		{Entry: guardrails.Entry{Guardrail: insights.Guardrail("G2"), State: guardrails.Pass}, Source: guardrails.FromGuardReport},
	}}}, nil
}

func TestP9TestsAndGuardrails(t *testing.T) {
	mux := p9Mux(auth.RoleViewer, &InsightsArea{Tests: p9Tests{}, Guardrails: p9Guards{}}, nil)
	rec := do(mux, "GET", "/api/v1/insights/tests?view=duplicated", "")
	if rec.Code != 200 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	it := decode[gen.TestInsightList](t, rec).Items[0]
	if it.Copies == nil || *it.Copies != 2 || it.Files == nil || len(*it.Files) != 2 {
		t.Fatalf("%+v", it)
	}
	rec = do(mux, "GET", "/api/v1/insights/guardrails", "")
	if rec.Code != 200 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	gs := decode[gen.GuardrailStatusList](t, rec).Items[0].Guardrails
	if gs[0].Breaks == nil || *gs[0].Breaks != 2 || gs[0].BreaksByWeek == nil || len(*gs[0].BreaksByWeek) != 8 {
		t.Fatalf("%+v", gs[0])
	}
	if gs[1].Breaks != nil || gs[1].BreaksByWeek != nil {
		t.Fatalf("a guardrail with no history says nothing: %+v", gs[1])
	}
}

type p9Machines struct {
	MachinesService
	pts map[string][]machines.LoadPoint
}

func (m p9Machines) List(context.Context) ([]machines.View, error) {
	var out []machines.View
	for id := range m.pts {
		out = append(out, machines.View{Machine: machines.Machine{ID: id}})
	}
	return out, nil
}

func (m p9Machines) LoadHistory(_ context.Context, id string, _, _ time.Time) ([]machines.LoadPoint, error) {
	return m.pts[id], nil
}

func f64(v float64) *float64 { return &v }

func TestP9JobStatsDayFigures(t *testing.T) {
	// 28 days of 10 jobs a day, so every day after the third has a forecast.
	st := jobsdata.Stats{}
	for i := 0; i < 14; i++ {
		d := p9Now.AddDate(0, 0, -13+i)
		st.Days = append(st.Days, jobsdata.Day{Day: d.Format("2006-01-02"), Jobs: 10})
	}
	data := &fakeData{stats: st}
	at := p9Now.Add(-time.Hour)
	area := p9Area()
	mux := p9Mux(auth.RoleViewer, area, func(o *Options) {
		o.JobsData = data
		o.Machines = p9Machines{pts: map[string][]machines.LoadPoint{
			"m1": {{At: at, CPUPct: f64(40), MemoryPct: f64(50)}, {At: at.Add(time.Minute), CPUPct: f64(60)}},
			"m2": {{At: at, CPUPct: f64(20)}},
		}}
	})
	rec := do(mux, "GET", "/api/v1/jobs/stats?days=14", "")
	if rec.Code != 200 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	out := decode[gen.JobStats](t, rec)
	last := out.Days[len(out.Days)-1]
	if last.CpuPct == nil || *last.CpuPct != 40 || last.MemPct == nil || *last.MemPct != 50 {
		t.Fatalf("load of the last day: %+v", last)
	}
	if last.JobsForecast == nil || *last.JobsForecast != 10 {
		t.Fatalf("forecast of the last day: %+v", last.JobsForecast)
	}
	if first := out.Days[0]; first.JobsForecast != nil || first.CpuPct != nil {
		t.Fatalf("the first day has no forecast and no load: %+v", first)
	}
	if last.Flaky == nil {
		t.Fatalf("flaky is there when the trends reader is")
	}
	var flaky int
	for _, d := range out.Days {
		if d.Flaky != nil {
			flaky += *d.Flaky
		}
	}
	if flaky != 1 {
		t.Fatalf("flaky failures = %d", flaky)
	}
	if out.ForecastNext == nil || len(*out.ForecastNext) != 7 {
		t.Fatalf("forecast_next %+v", out.ForecastNext)
	}
	n := (*out.ForecastNext)[0]
	if n.Jobs != 10 || n.Lo > n.Jobs || n.Hi < n.Jobs || n.Day.Format("2006-01-02") != "2026-12-05" {
		t.Fatalf("%+v", n)
	}
	// Without the extra sources the route still answers and leaves the fields out.
	plain := p9Mux(auth.RoleViewer, &InsightsArea{}, func(o *Options) { o.JobsData = &fakeData{stats: st} })
	rec = do(plain, "GET", "/api/v1/jobs/stats?days=14", "")
	if rec.Code != 200 {
		t.Fatalf("%d", rec.Code)
	}
	var raw struct {
		Days []map[string]any `json:"days"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &raw); err != nil {
		t.Fatal(err)
	}
	if _, has := raw.Days[13]["cpu_pct"]; has {
		t.Fatalf("cpu_pct without a machines service: %v", raw.Days[13])
	}
	if _, has := raw.Days[13]["flaky"]; has {
		t.Fatalf("flaky without a trends reader: %v", raw.Days[13])
	}
}

func TestP9ExtraSourcesFailingDoNotFailTheRoute(t *testing.T) {
	st := jobsdata.Stats{Days: []jobsdata.Day{{Day: "2026-12-03", Jobs: 4}}}
	mux := p9Mux(auth.RoleViewer, &InsightsArea{Trends: p9BadTrends{}}, func(o *Options) { o.JobsData = &fakeData{stats: st}; o.Machines = p9BadMachines{} })
	if rec := do(mux, "GET", "/api/v1/jobs/stats", ""); rec.Code != 200 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
}

type p9BadTrends struct{ trends.Reader }

func (p9BadTrends) FlakyByDay(context.Context, int) (map[string]int, error) {
	return nil, errors.New("boom")
}

type p9BadMachines struct{ MachinesService }

func (p9BadMachines) List(context.Context) ([]machines.View, error) { return nil, errors.New("boom") }

var _ = httptest.NewRecorder
