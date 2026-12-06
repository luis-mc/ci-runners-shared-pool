package elsewhere

import (
	"context"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
)

var now = time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)

type src []insights.JobFact

func (s src) JobsBetween(_ context.Context, w insights.Window, _ int64) ([]insights.JobFact, error) {
	var out []insights.JobFact
	for _, j := range s {
		if !j.CreatedAt.Before(w.From) && j.CreatedAt.Before(w.To) {
			out = append(out, j)
		}
	}
	return out, nil
}

func job(name string, repo int64, o insights.Origin, labels, runner []string, mins float64, ago time.Duration) insights.JobFact {
	end := now.Add(-ago)
	return insights.JobFact{JobName: name, RepositoryID: repo, Repository: "o/r", Origin: o, Labels: labels, RunnerLabels: runner, Result: "success",
		CreatedAt: end.Add(-time.Hour), StartedAt: end.Add(-time.Duration(mins * float64(time.Minute))), CompletedAt: end}
}

func TestWhyAndCost(t *testing.T) {
	jobs := src{
		job("pool", 1, insights.OriginCrsp, []string{"crsp-pool"}, nil, 5, time.Hour),
		job("plain", 1, insights.OriginHosted, []string{"ubuntu-latest"}, []string{"ubuntu-latest"}, 4.2, 2*time.Hour),
		job("overflow", 1, insights.OriginHosted, []string{"crsp-pool", "linux"}, []string{"GitHub Actions", "Linux"}, 9.5, 3*time.Hour),
		job("mine", 1, insights.OriginOther, []string{"my-box"}, []string{"my-box"}, 3, 4*time.Hour),
		job("fresh", 2, insights.OriginHosted, []string{"macos-latest"}, []string{"macOS", "ARM64"}, 1, 5*time.Hour),
	}
	rd := NewReader(jobs, Options{Now: func() time.Time { return now },
		PerMinute: func(_ context.Context, os string) (float64, bool) {
			return map[string]float64{"linux": 0.01, "macos": 0.1}[os], os != "windows"
		},
		Known: func(_ context.Context, id int64) bool { return id == 1 }})
	rep, err := rd.Elsewhere(context.Background(), 14)
	if err != nil {
		t.Fatal(err)
	}
	if len(rep.Items) != 4 {
		t.Fatalf("items %+v", rep.Items)
	}
	want := []struct {
		name string
		why  Why
		cost float64
		has  bool
	}{
		{"plain", Labels, 0.05, true}, {"overflow", Cloud, 0.10, true}, {"mine", Labels, 0, false}, {"fresh", New, 0.1, true},
	}
	for i, w := range want {
		g := rep.Items[i]
		if g.JobName != w.name || g.Why != w.why || (g.CostUSD != nil) != w.has || (w.has && (*g.CostUSD-w.cost > 1e-9 || w.cost-*g.CostUSD > 1e-9)) {
			t.Errorf("item %d = %+v want %+v", i, g, w)
		}
	}
	if rep.TotalCost < 0.2499 || rep.TotalCost > 0.2501 {
		t.Errorf("total %v", rep.TotalCost)
	}
	if rep.CoveredDays != 0 && rep.CoveredDays > 14 {
		t.Errorf("covered %d", rep.CoveredDays)
	}
}

func TestBadDays(t *testing.T) {
	if _, err := NewReader(src{}, Options{}).Elsewhere(context.Background(), 3); err == nil {
		t.Fatal("want error")
	}
}
