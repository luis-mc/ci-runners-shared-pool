package api

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/joblog"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// searchLog is a JobLog that also searches: per job, the hits to give and the error.
type searchLog struct {
	fakeJobLog
	per   map[int64]joblog.SearchResult
	errs  map[int64]error
	asked []joblog.SearchQuery
	ids   []int64
}

func (f *searchLog) Search(_ context.Context, id int64, q joblog.SearchQuery) (joblog.SearchResult, error) {
	f.ids = append(f.ids, id)
	f.asked = append(f.asked, q)
	if err := f.errs[id]; err != nil {
		return joblog.SearchResult{}, err
	}
	res := f.per[id]
	// Like the service: never more than MaxHits.
	if len(res.Hits) > q.MaxHits {
		res.Hits, res.Capped = res.Hits[:q.MaxHits], true
	}
	return res, nil
}

func hitsOf(step, n int) joblog.SearchResult {
	r := joblog.SearchResult{Available: true}
	for i := 1; i <= n; i++ {
		r.Hits = append(r.Hits, joblog.Hit{Step: step, StepName: "Test", Line: i, Text: "a FAIL b", Start: 2, End: 6})
	}
	return r
}

func runData(jobs ...jobsdata.Job) *fakeData {
	return &fakeData{runInfo: map[int64]jobsdata.RunDetail{55: {RunRow: jobsdata.RunRow{RunID: 55, Attempt: 1}, Jobs: jobs}}}
}

func searchMux(d jobsdata.Reader, jl JobLogService, role auth.Role) *http.ServeMux {
	mux := http.NewServeMux()
	opts := Options{Version: "t", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), JobsData: d, JobLog: jl, Now: func() time.Time { return testNow }}
	if role != "" {
		opts.Authn = asRole(role)
	}
	Register(mux, opts)
	return mux
}

func searchGet(t *testing.T, mux *http.ServeMux, q string) *httptest.ResponseRecorder {
	t.Helper()
	return get(t, mux, "/api/v1/runs/55/log-search?q="+url.QueryEscape(q))
}

func job(id int64, name string, st jobsdata.State) jobsdata.Job {
	return jobsdata.Job{ID: id, Name: name, RunID: 55, Attempt: 1, State: st}
}

func TestRunLogSearchHitsAndShape(t *testing.T) {
	sl := &searchLog{per: map[int64]joblog.SearchResult{1: hitsOf(3, 2), 2: hitsOf(4, 1)}}
	mux := searchMux(runData(job(1, "build", jobsdata.Done), job(2, "test (linux)", jobsdata.Done)), sl, auth.RoleViewer)
	rec := searchGet(t, mux, "  fail ")
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d %s", rec.Code, rec.Body)
	}
	got := decode[gen.RunLogSearch](t, rec)
	if got.Query != "fail" || got.Truncated || len(got.Hits) != 3 || len(got.Jobs) != 2 {
		t.Fatalf("%+v", got)
	}
	h := got.Hits[2]
	if h.JobId != 2 || h.JobName != "test (linux)" || h.StepNumber != 4 || h.StepName != "Test" || h.Line != 1 || h.MatchStart != 2 || h.MatchEnd != 6 || h.Text != "a FAIL b" {
		t.Fatalf("hit %+v", h)
	}
	if got.Jobs[0].Hits != 2 || got.Jobs[0].State != gen.RunLogSearchJobStateSearched {
		t.Fatalf("job row %+v", got.Jobs[0])
	}
	if sl.asked[0].Text != "fail" || sl.asked[0].MaxHits != maxRunLogJobHits {
		t.Fatalf("asked %+v", sl.asked)
	}
}

func TestRunLogSearchCapsPerJobAndTotal(t *testing.T) {
	per := map[int64]joblog.SearchResult{}
	var jobs []jobsdata.Job
	for i := int64(1); i <= 7; i++ { // 7 jobs of 30 matching lines each
		per[i] = hitsOf(2, 30)
		jobs = append(jobs, job(i, "j", jobsdata.Done))
	}
	sl := &searchLog{per: per}
	got := decode[gen.RunLogSearch](t, searchGet(t, searchMux(runData(jobs...), sl, auth.RoleViewer), "fail"))
	if len(got.Hits) != maxRunLogHits || !got.Truncated {
		t.Fatalf("hits %d truncated %v", len(got.Hits), got.Truncated)
	}
	// 5 jobs of 20 fill the 100; the last two are not asked.
	if len(sl.ids) != 5 || got.Jobs[4].State != gen.RunLogSearchJobStateSearched || got.Jobs[5].State != gen.RunLogSearchJobStateSkipped || got.Jobs[6].State != gen.RunLogSearchJobStateSkipped {
		t.Fatalf("asked %v jobs %+v", sl.ids, got.Jobs)
	}
	if got.Jobs[0].Hits != maxRunLogJobHits || got.Jobs[0].Capped == nil || !*got.Jobs[0].Capped {
		t.Fatalf("per-job cap %+v", got.Jobs[0])
	}
}

func TestRunLogSearchLastJobGetsTheRemainder(t *testing.T) {
	sl := &searchLog{per: map[int64]joblog.SearchResult{1: hitsOf(2, 20), 2: hitsOf(2, 20), 3: hitsOf(2, 20), 4: hitsOf(2, 20), 5: hitsOf(2, 20), 6: hitsOf(2, 5)}}
	var jobs []jobsdata.Job
	for i := int64(1); i <= 6; i++ {
		jobs = append(jobs, job(i, "j", jobsdata.Done))
	}
	got := decode[gen.RunLogSearch](t, searchGet(t, searchMux(runData(jobs...), sl, auth.RoleViewer), "x"))
	if len(got.Hits) != 100 || got.Jobs[5].State != gen.RunLogSearchJobStateSkipped || !got.Truncated {
		t.Fatalf("%d %+v", len(got.Hits), got.Jobs[5])
	}
}

func TestRunLogSearchJobStates(t *testing.T) {
	cut := hitsOf(2, 1)
	cut.LogCut = true
	sl := &searchLog{
		per: map[int64]joblog.SearchResult{
			1: cut,
			3: {Reason: joblog.ReasonExpired},
		},
		errs: map[int64]error{4: errors.New("github down")},
	}
	mux := searchMux(runData(job(1, "a", jobsdata.Done), job(2, "b", jobsdata.Running), job(3, "c", jobsdata.Done), job(4, "d", jobsdata.Done)), sl, auth.RoleViewer)
	got := decode[gen.RunLogSearch](t, searchGet(t, mux, "x"))
	want := []gen.RunLogSearchJobState{gen.RunLogSearchJobStateSearched, gen.RunLogSearchJobStateRunning, gen.RunLogSearchJobStateExpired, gen.RunLogSearchJobStateFailed}
	for i, w := range want {
		if got.Jobs[i].State != w {
			t.Errorf("job %d state %s, want %s", i+1, got.Jobs[i].State, w)
		}
	}
	if !got.Truncated || got.Jobs[0].LogCut == nil || !*got.Jobs[0].LogCut {
		t.Fatalf("log cut: %+v", got)
	}
	for _, id := range sl.ids {
		if id == 2 {
			t.Fatal("a running job must not be searched")
		}
	}
}

func TestRunLogSearchRefusesBadQuery(t *testing.T) {
	mux := searchMux(runData(), &searchLog{}, auth.RoleViewer)
	for name, q := range map[string]string{"empty": "", "spaces": "   ", "long": strings.Repeat("a", 201)} {
		if rec := searchGet(t, mux, q); rec.Code != http.StatusBadRequest {
			t.Errorf("%s: status %d, want 400", name, rec.Code)
		}
	}
	if rec := get(t, mux, "/api/v1/runs/55/log-search"); rec.Code != http.StatusBadRequest {
		t.Errorf("no q: status %d, want 400", rec.Code)
	}
	if rec := get(t, mux, "/api/v1/runs/55/log-search?q=x&attempt=0"); rec.Code != http.StatusBadRequest {
		t.Errorf("attempt 0: status %d, want 400", rec.Code)
	}
	if rec := searchGet(t, mux, strings.Repeat("é", 200)); rec.Code != http.StatusOK {
		t.Errorf("200 characters: status %d, want 200", rec.Code)
	}
}

func TestRunLogSearchUnknownRun(t *testing.T) {
	mux := searchMux(runData(), &searchLog{}, auth.RoleViewer)
	if rec := get(t, mux, "/api/v1/runs/999/log-search?q=x"); rec.Code != http.StatusNotFound {
		t.Fatalf("status %d", rec.Code)
	}
	if rec := get(t, mux, "/api/v1/runs/55/log-search?q=x&attempt=2"); rec.Code != http.StatusNotFound {
		t.Fatalf("other attempt: status %d", rec.Code)
	}
}

func TestRunLogSearchRoles(t *testing.T) {
	sl := &searchLog{per: map[int64]joblog.SearchResult{1: hitsOf(2, 1)}}
	for _, role := range []auth.Role{auth.RoleViewer, auth.RoleAdmin, auth.RoleOwner} {
		mux := searchMux(runData(job(1, "a", jobsdata.Done)), sl, role)
		if rec := searchGet(t, mux, "x"); rec.Code != http.StatusOK {
			t.Errorf("%s: status %d", role, rec.Code)
		}
	}
	if rec := searchGet(t, searchMux(runData(), sl, ""), "x"); rec.Code != http.StatusUnauthorized {
		t.Errorf("signed out: status %d", rec.Code)
	}
}

func TestRunLogSearchNotWired(t *testing.T) {
	if rec := searchGet(t, searchMux(runData(), nil, auth.RoleViewer), "x"); rec.Code != http.StatusNotImplemented {
		t.Errorf("no JobLog: status %d", rec.Code)
	}
	// A JobLog that cannot search.
	if rec := searchGet(t, searchMux(runData(), &fakeJobLog{}, auth.RoleViewer), "x"); rec.Code != http.StatusNotImplemented {
		t.Errorf("JobLog without search: status %d", rec.Code)
	}
}

func TestRunLogSearchNeedsPermission(t *testing.T) {
	sl := &searchLog{errs: map[int64]error{1: &joblog.NeedsPermissionError{Permission: "actions_read", Grant: repos.GrantView{Next: "ask"}}}}
	rec := searchGet(t, searchMux(runData(job(1, "a", jobsdata.Done)), sl, auth.RoleViewer), "x")
	if rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), "needs_permission") {
		t.Fatalf("status %d %s", rec.Code, rec.Body)
	}
	sl = &searchLog{errs: map[int64]error{1: joblog.ErrNotServed}}
	if rec := searchGet(t, searchMux(runData(job(1, "a", jobsdata.Done)), sl, auth.RoleViewer), "x"); rec.Code != http.StatusConflict {
		t.Fatalf("not served: status %d", rec.Code)
	}
}

func TestRunLogSearchTimeLimitSkipsTheRest(t *testing.T) {
	sl := &searchLog{errs: map[int64]error{1: context.DeadlineExceeded}}
	mux := searchMux(runData(job(1, "a", jobsdata.Done), job(2, "b", jobsdata.Done)), sl, auth.RoleViewer)
	got := decode[gen.RunLogSearch](t, searchGet(t, mux, "x"))
	if !got.Truncated || got.Jobs[0].State != gen.RunLogSearchJobStateSkipped {
		t.Fatalf("%+v", got)
	}
}
