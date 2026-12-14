package main

import (
	"context"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

type fakeJobList struct {
	jobs  []jobsdata.Job
	calls []jobsdata.JobFilter
}

func (f *fakeJobList) ListJobs(_ context.Context, flt jobsdata.JobFilter) ([]jobsdata.Job, int, error) {
	f.calls = append(f.calls, flt)
	// Honour From, Label, After and Limit like the store: ids descend, up to Limit+1 rows.
	var out []jobsdata.Job
	for _, j := range f.jobs {
		if flt.After != 0 && j.ID >= flt.After {
			continue
		}
		if !flt.From.IsZero() && j.CreatedAt.Before(flt.From) {
			continue
		}
		if flt.Label != "" && !hasLabel(j.Labels, flt.Label) {
			continue
		}
		out = append(out, j)
		if len(out) == flt.Limit+1 {
			break
		}
	}
	return out, 0, nil
}

func TestJobPeakCountsTheSystemAndPoolOverSevenDays(t *testing.T) {
	now := time.Date(2026, 12, 14, 12, 0, 0, 0, time.UTC)
	at := func(m int) time.Time { return now.Add(-time.Duration(m) * time.Minute) }
	f := &fakeJobList{jobs: []jobsdata.Job{
		{ID: 9, Labels: []string{"self-hosted", "Linux", "pool-a"}, CreatedAt: at(50), CompletedAt: at(10)},
		{ID: 8, Labels: []string{"self-hosted", "linux", "pool-a"}, CreatedAt: at(40), CompletedAt: at(20)},
		{ID: 7, Labels: []string{"self-hosted", "linux", "pool-a"}, CreatedAt: at(30), CompletedAt: at(25)},
		{ID: 6, Labels: []string{"self-hosted", "windows", "pool-a"}, CreatedAt: at(45), CompletedAt: at(15)},
		{ID: 5, Labels: []string{"self-hosted", "linux", "other"}, CreatedAt: at(45), CompletedAt: at(15)},
		{ID: 4, Labels: []string{"self-hosted", "linux", "pool-a"}, CreatedAt: at(500), CompletedAt: at(490)},
	}}
	got, err := jobPeak(context.Background(), f, "linux", "pool-a", now)
	if err != nil {
		t.Fatal(err)
	}
	if got != 3 {
		t.Fatalf("peak %d, want 3 (three linux pool jobs at once; windows, other pool and the lone old one do not add)", got)
	}
	if c := f.calls[0]; !c.From.Equal(now.Add(-7*24*time.Hour)) || c.Label != "pool-a" || !c.NoCount {
		t.Fatalf("filter %+v", c)
	}
	// No pool name: no label filter, every job of the system counts.
	got, _ = jobPeak(context.Background(), f, "linux", "", now)
	if got != 4 {
		t.Fatalf("peak %d, want 4", got)
	}
}

func TestJobPeakWalksEveryPageAndStopsAtTheCap(t *testing.T) {
	now := time.Date(2026, 12, 14, 12, 0, 0, 0, time.UTC)
	f := &fakeJobList{}
	for i := 0; i < fitPageSize*2+5; i++ {
		f.jobs = append(f.jobs, jobsdata.Job{ID: int64(10000 - i), Labels: []string{"linux"}, CreatedAt: now.Add(-time.Hour), CompletedAt: now.Add(-time.Minute)})
	}
	got, err := jobPeak(context.Background(), f, "linux", "", now)
	if err != nil || got != fitPageSize*2+5 {
		t.Fatalf("peak %d err %v", got, err)
	}
	if len(f.calls) != 3 {
		t.Fatalf("%d pages", len(f.calls))
	}
}
