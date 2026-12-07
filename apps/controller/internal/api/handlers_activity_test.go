package api

import (
	"context"
	"net/http"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

// activityFake is a Reader that also reads repository activity.
type activityFake struct {
	*fakeData
	rows  []jobsdata.RepoActivity
	total int
	since time.Time
	repo  int64
	limit int
}

func (a *activityFake) RepositoryActivity(_ context.Context, since time.Time, repo int64, limit int) ([]jobsdata.RepoActivity, int, error) {
	a.since, a.repo, a.limit = since, repo, limit
	return a.rows, a.total, nil
}

func TestRepositoryActivityMapsRowsAndParams(t *testing.T) {
	fd := &activityFake{fakeData: &fakeData{}, total: 5}
	fd.rows = []jobsdata.RepoActivity{
		{RepositoryID: 1, Repository: "o/busy", RunsActive: 1, JobsRunning: 2, JobsWaiting: 1, JobsFinished: 5, JobsFailed: 1,
			Last: []jobsdata.LastRun{{RunID: 9, Attempt: 1, Result: jobsdata.Success, CreatedAt: testNow}, {RunID: 8, Attempt: 1, Result: jobsdata.Failure, CreatedAt: testNow}}},
		{RepositoryID: 2, Repository: "o/wait", RunsWaiting: 1, JobsWaiting: 3},
		{RepositoryID: 3, Repository: "o/idle"},
	}
	mux := dataMux(fd, auth.RoleViewer, nil)
	rec := get(t, mux, "/api/v1/repositories/activity?window_hours=6&limit=2&repository_id=0")
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d %s", rec.Code, rec.Body)
	}
	out := decode[gen.RepositoryActivityList](t, rec)
	if fd.limit != 2 || !fd.since.Equal(testNow.Add(-6*time.Hour)) || fd.repo != 0 {
		t.Fatalf("asked since=%v repo=%d limit=%d", fd.since, fd.repo, fd.limit)
	}
	if out.WindowHours != 6 || out.Total != 5 || !out.Truncated || len(out.Items) != 3 {
		t.Fatalf("list %+v", out)
	}
	if got := []gen.RepositoryActivityState{out.Items[0].State, out.Items[1].State, out.Items[2].State}; got[0] != "active" || got[1] != "waiting" || got[2] != "idle" {
		t.Fatalf("states %v", got)
	}
	if r := out.Items[0]; r.PassRate == nil || *r.PassRate != 0.5 || len(r.LastRuns) != 2 || r.LastRuns[1].Result != gen.JobResultFailure || r.JobsFailed != 1 {
		t.Fatalf("busy %+v", r)
	}
	if out.Items[2].PassRate != nil || out.Items[2].LastRuns == nil {
		t.Fatalf("idle must have no rate and an empty strip, got %+v", out.Items[2])
	}
}

func TestRepositoryActivityDefaultsAndLimits(t *testing.T) {
	fd := &activityFake{fakeData: &fakeData{}}
	mux := dataMux(fd, auth.RoleViewer, nil)
	if rec := get(t, mux, "/api/v1/repositories/activity?repository_id=42"); rec.Code != http.StatusOK {
		t.Fatalf("status %d", rec.Code)
	}
	if fd.limit != 100 || fd.repo != 42 || !fd.since.Equal(testNow.Add(-24*time.Hour)) {
		t.Fatalf("defaults since=%v repo=%d limit=%d", fd.since, fd.repo, fd.limit)
	}
	for _, q := range []string{"window_hours=0", "window_hours=169", "limit=0", "limit=201", "repository_id=-1"} {
		if rec := get(t, mux, "/api/v1/repositories/activity?"+q); rec.Code != http.StatusBadRequest {
			t.Errorf("%s: status %d, want 400", q, rec.Code)
		}
	}
}

func TestRepositoryActivityRolesAndMissingReader(t *testing.T) {
	fd := &activityFake{fakeData: &fakeData{}}
	for _, role := range []auth.Role{auth.RoleViewer, auth.RoleAdmin} {
		if rec := get(t, dataMux(fd, role, nil), "/api/v1/repositories/activity"); rec.Code != http.StatusOK {
			t.Errorf("%s: status %d", role, rec.Code)
		}
	}
	if rec := get(t, dataMux(fd, "", nil), "/api/v1/repositories/activity"); rec.Code != http.StatusUnauthorized {
		t.Errorf("signed out: status %d", rec.Code)
	}
	// A reader without the optional half answers 501.
	if rec := get(t, dataMux(&fakeData{}, auth.RoleViewer, nil), "/api/v1/repositories/activity"); rec.Code != http.StatusNotImplemented {
		t.Errorf("no reader: status %d", rec.Code)
	}
}

type usageFake struct {
	*fakeData
	usage map[int64]jobsdata.JobUsage
}

func (u *usageFake) GetJobUsage(_ context.Context, id int64) (jobsdata.JobUsage, bool, error) {
	x, ok := u.usage[id]
	return x, ok, nil
}

func TestJobUsageFacts(t *testing.T) {
	slot := testNow.Add(-time.Minute)
	disk, cpu := int64(123456), 37.5
	fd := &usageFake{fakeData: &fakeData{detail: map[int64]jobsdata.JobDetail{
		1: {Job: jobsdata.Job{ID: 1, SlotAt: slot, StartedAt: slot.Add(7 * time.Second), RunnerKind: jobsdata.Ephemeral}},
		2: {Job: jobsdata.Job{ID: 2}},
		3: {Job: jobsdata.Job{ID: 3, SlotAt: slot, StartedAt: slot.Add(-time.Second), RunnerKind: jobsdata.Persistent}},
	}}, usage: map[int64]jobsdata.JobUsage{1: {DiskWrittenBytes: &disk, Load: &jobsdata.LoadAtStart{CPUPct: &cpu, At: slot}}}}
	mux := dataMux(fd, auth.RoleViewer, nil)

	full := decode[gen.JobUsageFacts](t, get(t, mux, "/api/v1/jobs/1/usage-facts"))
	if full.DiskWrittenBytes == nil || *full.DiskWrittenBytes != disk || full.MachineLoadAtStart == nil || *full.MachineLoadAtStart.CpuPct != 37.5 ||
		full.MachineLoadAtStart.MemoryPct != nil || full.RunnerPrepared == nil || *full.RunnerPrepared.Seconds != 7 || *full.RunnerPrepared.Kind != gen.Fresh {
		t.Fatalf("full %+v", full)
	}
	// An older job: nothing recorded, every fact absent (never 0).
	old := decode[gen.JobUsageFacts](t, get(t, mux, "/api/v1/jobs/2/usage-facts"))
	if old.JobId != 2 || old.DiskWrittenBytes != nil || old.MachineLoadAtStart != nil || old.RunnerPrepared != nil {
		t.Fatalf("old %+v", old)
	}
	// Started before the slot: no prepared time.
	if odd := decode[gen.JobUsageFacts](t, get(t, mux, "/api/v1/jobs/3/usage-facts")); odd.RunnerPrepared != nil {
		t.Fatalf("odd %+v", odd)
	}
	if rec := get(t, mux, "/api/v1/jobs/99/usage-facts"); rec.Code != http.StatusNotFound {
		t.Fatalf("missing job: %d", rec.Code)
	}
	if rec := get(t, dataMux(fd, "", nil), "/api/v1/jobs/1/usage-facts"); rec.Code != http.StatusUnauthorized {
		t.Fatalf("signed out: %d", rec.Code)
	}
	if rec := get(t, dataMux(&fakeData{}, auth.RoleViewer, nil), "/api/v1/jobs/1/usage-facts"); rec.Code != http.StatusNotImplemented {
		t.Fatalf("no reader: %d", rec.Code)
	}
}
