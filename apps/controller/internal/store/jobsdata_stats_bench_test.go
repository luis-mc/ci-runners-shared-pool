package store

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

// CRSP441: Groups and Stats answer in under 200 ms on a database of 15,000 finished jobs, and the stats
// payload stays under 50 KB.
const (
	statsCallLimit    = 200 * time.Millisecond
	statsPayloadLimit = 50 << 10
	statsBenchJobs    = 15000
)

// seedStats writes n finished jobs over the last 29 days straight in SQL: 40 repositories, 10 runners, 5 machines,
// a failure in ten, a forecast on every second job (6,000 successes with one).
func seedStats(tb testing.TB, s *Store, n int) {
	tb.Helper()
	withoutIndexes(tb, s, func() { seedStatsRows(tb, s, n) })
}

func seedStatsRows(tb testing.TB, s *Store, n int) {
	tb.Helper()
	_, err := s.db.ExecContext(context.Background(), `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?)
		INSERT INTO jobs (repository_id, repository, run_id, run_attempt, workflow, name, job_ident, branch, state, result, job_type, light,
			machine_id, machine_name, runner_name, runner_kind, backend, created_at, started_at, completed_at, fc_lo_ms, fc_mid_ms, fc_hi_ms, fc_basis, fc_samples)
		SELECT i % 40, 'o/r' || (i % 40), i, 1, 'ci.yml', 'job' || i, 'k' || i, 'b', 'done',
			CASE WHEN i % 10 = 0 THEN 'failure' ELSE 'success' END, 'type' || (i % 6), i % 3 = 0,
			'm' || (i % 5), 'Machine ' || (i % 5), 'runner' || (i % 10), CASE WHEN i % 2 = 0 THEN 'persistent' ELSE 'ephemeral' END, 'docker',
			strftime('%Y-%m-%dT%H:%M:%fZ', t, 'unixepoch'), strftime('%Y-%m-%dT%H:%M:%fZ', t + 5 + i % 40, 'unixepoch'),
			strftime('%Y-%m-%dT%H:%M:%fZ', t + 5 + i % 40 + 30 + i % 300, 'unixepoch'),
			CASE WHEN i % 2 = 0 THEN 20000 ELSE 0 END, CASE WHEN i % 2 = 0 THEN 30000 ELSE 0 END, CASE WHEN i % 2 = 0 THEN 60000 ELSE 0 END,
			CASE WHEN i % 2 = 0 THEN 'own' ELSE '' END, 5
		FROM (SELECT i, CAST(strftime('%s', 'now') AS INTEGER) - 3600 - (i * 2500000 / ?) AS t FROM n)`, n, n)
	if err != nil {
		tb.Fatal(err)
	}
}

func statsStore(tb testing.TB, n int) *JobsStore {
	tb.Helper()
	s, err := OpenForTests(context.Background(), tb.TempDir())
	if err != nil {
		tb.Fatal(err)
	}
	tb.Cleanup(func() { _ = s.Close() })
	seedStats(tb, s, n)
	return s.Jobs()
}

func TestStatsAndGroupsFitTheBudget(t *testing.T) {
	if raceOn {
		t.Skip("timings mean nothing under the race detector")
	}
	js := statsStore(t, statsBenchJobs)
	ctx := context.Background()
	var st jobsdata.Stats
	cases := map[string]func() error{
		"stats": func() (err error) { st, err = js.Stats(ctx, 30, jobsdata.JobFilter{}); return },
		"groups by repository": func() error {
			g, err := js.Groups(ctx, jobsdata.ByRepository)
			if err == nil && len(g) != 40 {
				t.Fatalf("groups = %d", len(g))
			}
			return err
		},
		"groups by runner":   func() error { _, err := js.Groups(ctx, jobsdata.ByRunner); return err },
		"groups by job type": func() error { _, err := js.Groups(ctx, jobsdata.ByJobType); return err },
	}
	for name, fn := range cases {
		var d []time.Duration
		for range 10 {
			start := time.Now()
			if err := fn(); err != nil {
				t.Fatalf("%s: %v", name, err)
			}
			d = append(d, time.Since(start))
		}
		t.Logf("%s: p95 %v", name, p95(d))
		if got := p95(d); got > statsCallLimit {
			t.Errorf("%s: p95 %v over %v", name, got, statsCallLimit)
		}
	}
	// The forecast points are capped, newest kept whole, the older ones one real job a day.
	n := len(st.ForecastPoints)
	if n > jobsdata.MaxForecastPoints || !st.ForecastSampled || st.ForecastTotal != 6000 {
		t.Fatalf("points = %d, sampled = %v, total = %d", n, st.ForecastSampled, st.ForecastTotal)
	}
	// Job ids fall as time goes on in this data (job 1 is the newest), and points come oldest first.
	if st.ForecastPoints[n-1].JobID > 10 {
		t.Fatalf("the newest point is job %d, want one of the newest jobs (ids 1 to 10)", st.ForecastPoints[n-1].JobID)
	}
	for i := 1; i < n; i++ {
		if st.ForecastPoints[i].JobID >= st.ForecastPoints[i-1].JobID {
			t.Fatalf("points are not in time order at %d", i)
		}
	}
	body, err := json.Marshal(st)
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("stats: %d of %d forecast points, %d bytes as store JSON", n, st.ForecastTotal, len(body))
	if len(body) > statsPayloadLimit {
		t.Errorf("stats payload %d bytes over %d", len(body), statsPayloadLimit)
	}
}

// A stats answer under the cap is left whole; above it the newest stay and each older day gives one real job.
func TestSampleForecastKeepsNewestAndOneJobPerOlderDay(t *testing.T) {
	// Day 0, 1, 2 hold 200 points each, oldest first, as the scan reads them.
	ordered := make([]jobsdata.ForecastPoint, 0, 600)
	odays := make([]int, 0, 600)
	for d := 0; d < 3; d++ {
		for i := 0; i < 200; i++ {
			ordered = append(ordered, jobsdata.ForecastPoint{JobID: int64(d*1000 + i)})
			odays = append(odays, d)
		}
	}
	if got, sampled := sampleForecast(ordered[:jobsdata.MaxForecastPoints], odays[:jobsdata.MaxForecastPoints], 3); sampled || len(got) != jobsdata.MaxForecastPoints {
		t.Fatalf("at the cap: %d points, sampled %v", len(got), sampled)
	}
	got, sampled := sampleForecast(ordered, odays, 3)
	if !sampled || len(got) > jobsdata.MaxForecastPoints {
		t.Fatalf("%d points, sampled %v", len(got), sampled)
	}
	keep := jobsdata.MaxForecastPoints - 3
	if got[len(got)-1] != ordered[len(ordered)-1] || got[len(got)-keep] != ordered[len(ordered)-keep] {
		t.Fatal("the newest points are not kept whole")
	}
	// 600 points: the last 297 stay whole (cut at index 303). Day 0 is whole in the older part, its middle job is 100;
	// day 1 is cut at 103 points (indices 200 to 302), its middle job is 1051.
	if got[0].JobID != 100 || got[1].JobID != 1051 {
		t.Fatalf("older days give their middle job: %d, %d, want 100 and 1051", got[0].JobID, got[1].JobID)
	}
}
