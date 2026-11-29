package main

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	joblive "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata/live"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

// CRSP410: the console's list reads measured on a seeded month of use (store.SeedScale): thousands of finished jobs,
// 7 repositories, 4 machines, dozens of jobs open. The tests run at a size that keeps `go test` quick and pin what
// must hold at any size (a fixed number of statements, the reader reached); the benchmarks run at the owner's scale of
// 20 000 jobs (CRSP_PERF_JOBS changes it): go test ./apps/controller/cmd/crsp -run xxx -bench Scale -benchtime 20x

type fourMachines struct{ api.MachinesService }

func (fourMachines) List(context.Context) ([]machines.View, error) {
	var out []machines.View
	for _, id := range []string{"m1", "m2", "m3", "m4"} {
		out = append(out, machines.View{Machine: machines.Machine{ID: id, Name: "machine-" + id}, Settings: machines.Settings{JobSlots: 3}})
	}
	return out, nil
}

// hidingStore is what the live view was before CRSP410: it embeds the Store interface, so a type check finds none of
// the optional readers of the store under it.
type hidingStore struct{ jobsdata.Store }

type scaled struct {
	mux *http.ServeMux
	qc  *store.QueryCount
	now time.Time
}

// scaledPair seeds one database and serves it twice: through the live view (fast) and through a view that hides the
// optional readers (slow), so a comparison costs one seed.
func scaledPair(tb testing.TB, jobs int) (fast, slow scaled) {
	tb.Helper()
	now := time.Now().UTC()
	db, qc, err := store.OpenCounted(context.Background(), tb.TempDir())
	if err != nil {
		tb.Fatal(err)
	}
	tb.Cleanup(func() { _ = db.Close() })
	p := store.DefaultScaleSeed(now)
	p.Jobs = jobs
	p.NoHistory = testing.Short() || !isBenchmark(tb)
	if _, err := db.SeedScale(context.Background(), p); err != nil {
		tb.Fatal(err)
	}
	live := func() jobsdata.Store {
		lv := joblive.New(joblive.Options{Store: db.Jobs(), Log: slog.New(slog.NewTextHandler(io.Discard, nil))})
		tb.Cleanup(lv.Close)
		return lv
	}
	serve := func(js jobsdata.Store) scaled {
		mux := http.NewServeMux()
		api.Register(mux, api.Options{Version: "t", DB: okDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), JobsData: js,
			Machines: fourMachines{}, Authn: ownerAuthn{}, Now: func() time.Time { return now }})
		return scaled{mux, qc, now}
	}
	return serve(live()), serve(hidingStore{live()})
}

func isBenchmark(tb testing.TB) bool { _, ok := tb.(*testing.B); return ok }

func (s scaled) get(tb testing.TB, target string) *httptest.ResponseRecorder {
	tb.Helper()
	rec := httptest.NewRecorder()
	s.mux.ServeHTTP(rec, httptest.NewRequestWithContext(s.qc.Counted(context.Background()), http.MethodGet, target, nil))
	if rec.Code != http.StatusOK {
		tb.Fatalf("%s: %d %s", target, rec.Code, rec.Body)
	}
	return rec
}

func TestListReadsAtScaleUseAFixedNumberOfStatements(t *testing.T) {
	if testing.Short() {
		t.Skip("seeds 800 jobs")
	}
	s, _ := scaledPair(t, 800)
	cases := []struct {
		target string
		max    int64
	}{
		{"/api/v1/timeline", 10},
		{"/api/v1/timeline?machine_id=m1", 10},
		{"/api/v1/runs?limit=50", 12},
		{"/api/v1/jobs?limit=50", 12},
		{"/api/v1/jobs?state=done&limit=100", 12},
		{"/api/v1/jobs?state=running&limit=100", 12},
		{"/api/v1/jobs?state=queued&limit=100", 14},
	}
	for _, c := range cases {
		s.qc.Reset()
		rec := s.get(t, c.target)
		t.Logf("%s: %d statements, %d bytes", c.target, s.qc.Load(), rec.Body.Len())
		if got := s.qc.Load(); got > c.max {
			t.Errorf("%s ran %d statements, want at most %d", c.target, got, c.max)
		}
	}
}

// The timeline of the live view (the one the controller serves) reads its window, not 48 hours of jobs a page at a time.
func TestTimelineThroughTheLiveViewReadsOneWindow(t *testing.T) {
	if testing.Short() {
		t.Skip("seeds 800 jobs")
	}
	fast, slow := scaledPair(t, 800)
	// The two views share one database and so one counter: read each count before the other view runs.
	fast.qc.Reset()
	fast.get(t, "/api/v1/timeline")
	fastN := fast.qc.Load()
	slow.qc.Reset()
	slow.get(t, "/api/v1/timeline")
	slowN := slow.qc.Load()
	t.Logf("timeline statements: live view %d, hidden readers %d", fastN, slowN)
	if fastN >= slowN {
		t.Errorf("the live view ran %d statements and a view that hides the readers %d: the optional readers are not reached", fastN, slowN)
	}
}

var (
	benchOnce  sync.Once
	benchFast  scaled
	benchSlow  scaled
	benchBuilt bool
)

func benchScale(b *testing.B) (fast, slow scaled) {
	b.Helper()
	jobs := 20000
	if v, err := strconv.Atoi(os.Getenv("CRSP_PERF_JOBS")); err == nil && v > 0 {
		jobs = v
	}
	benchOnce.Do(func() {
		benchFast, benchSlow = scaledPair(b, jobs)
		benchBuilt = true
	})
	if !benchBuilt {
		b.Skip("seed failed")
	}
	return benchFast, benchSlow
}

func BenchmarkScaleReads(b *testing.B) {
	fast, slow := benchScale(b)
	for _, c := range []struct {
		name, target string
		s            scaled
	}{
		{"timeline", "/api/v1/timeline", fast},
		{"timeline_readers_hidden", "/api/v1/timeline", slow},
		{"timeline_machine", "/api/v1/timeline?machine_id=m1", fast},
		{"timeline_machine_readers_hidden", "/api/v1/timeline?machine_id=m1", slow},
		{"runs", "/api/v1/runs?limit=50", fast},
		{"runs_readers_hidden", "/api/v1/runs?limit=50", slow},
		{"jobs_done", "/api/v1/jobs?state=done&limit=100", fast},
		{"jobs_running", "/api/v1/jobs?state=running&limit=100", fast},
		{"jobs_queued", "/api/v1/jobs?state=queued&limit=100", fast},
		{"jobs_queued_readers_hidden", "/api/v1/jobs?state=queued&limit=100", slow},
	} {
		b.Run(c.name, func(b *testing.B) {
			b.ReportAllocs()
			for range b.N {
				c.s.get(b, c.target)
			}
		})
	}
}
