package api

import (
	"encoding/json"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

// CRSP441: a stats answer at the forecast cap (300 points, 30 days, a full hour grid) stays under 50 KB.
func TestJobStatsAtTheCapFitsThePayloadBudget(t *testing.T) {
	st := jobsdata.Stats{ForecastTotal: 6000, ForecastSampled: true}
	for i := 0; i < jobsdata.MaxForecastPoints; i++ {
		st.ForecastPoints = append(st.ForecastPoints, jobsdata.ForecastPoint{JobID: 1000000 + int64(i), ForecastS: 123.456, ActualS: 130.25, LoS: 90.5, HiS: 200.75, Basis: "own"})
	}
	for d := 0; d < 30; d++ {
		st.Days = append(st.Days, jobsdata.Day{Day: "2026-11-01", Jobs: 170, Failed: 17, WaitP50: 12.5, WaitP90: 40.5, RunP50: 100.25, RunP90: 300.75})
	}
	for h := 0; h < 7*24; h++ {
		st.Hours = append(st.Hours, jobsdata.HourCount{Weekday: h / 24, Hour: h % 24, Count: 40})
	}
	out := toJobStats(st)
	body, err := json.Marshal(out)
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("stats response at the cap: %d bytes", len(body))
	if len(body) > 50<<10 {
		t.Fatalf("stats response is %d bytes, over 50 KB", len(body))
	}
	if out.ForecastSampled == nil || !*out.ForecastSampled || out.ForecastTotal == nil || *out.ForecastTotal != 6000 {
		t.Fatalf("the response does not say it is sampled: %+v %+v", out.ForecastSampled, out.ForecastTotal)
	}
}
