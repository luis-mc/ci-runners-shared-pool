package queueorder

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler/slots"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/settings"
)

func TestPlaceOf(t *testing.T) {
	for name, c := range map[string]struct {
		order []string
		want  slots.ShortestPlace
	}{
		"default":   {[]string{"priority", "event_class", "fair_share", "queued_at"}, slots.ShortestOff},
		"before":    {[]string{"priority", "event_class", "fair_share", "shortest_first", "queued_at"}, slots.ShortestBeforeOldest},
		"after":     {[]string{"priority", "event_class", "fair_share", "queued_at", "shortest_first"}, slots.ShortestAfterOldest},
		"no oldest": {[]string{"shortest_first"}, slots.ShortestBeforeOldest},
		"empty":     {nil, slots.ShortestOff},
	} {
		if got := PlaceOf(c.order); got != c.want {
			t.Errorf("%s: %v, want %v", name, got, c.want)
		}
	}
}

func TestMedianOf(t *testing.T) {
	s := func(secs ...float64) (out []jobsdata.Sample) {
		for _, x := range secs {
			out = append(out, jobsdata.Sample{Seconds: x})
		}
		return
	}
	if _, ok := MedianOf(nil); ok {
		t.Fatal("no samples has no median")
	}
	if d, _ := MedianOf(s(30, 10, 20)); d != 20*time.Second {
		t.Fatalf("odd: %v", d)
	}
	if d, _ := MedianOf(s(10, 20, 30, 100)); d != 25*time.Second {
		t.Fatalf("even: %v", d)
	}
}

type fakeData struct {
	jobsdata.Reader
	jobs    map[int64]jobsdata.Job
	samples map[string][]jobsdata.Sample
	reads   int
	fail    bool
}

func (f *fakeData) GetJob(_ context.Context, id int64) (jobsdata.JobDetail, bool, error) {
	j, ok := f.jobs[id]
	return jobsdata.JobDetail{Job: j}, ok, nil
}

func (f *fakeData) Samples(_ context.Context, q jobsdata.SampleQuery) ([]jobsdata.Sample, error) {
	f.reads++
	if f.fail {
		return nil, errors.New("down")
	}
	return f.samples[q.JobKey], nil
}

// The median is by repository, workflow and job name (the job key), is kept between polls, and a job crsp does not
// know, or without samples, has no median.
func TestMedianByJobKey(t *testing.T) {
	now := time.Date(2026, 12, 4, 10, 0, 0, 0, time.UTC)
	key := jobsdata.MakeKey("o/a", ".github/workflows/ci.yml", "test")
	f := &fakeData{
		jobs:    map[int64]jobsdata.Job{1: {ID: 1, RepositoryID: 9, JobKey: key}, 2: {ID: 2, RepositoryID: 9, JobKey: "o/a / x / lint"}},
		samples: map[string][]jobsdata.Sample{key: {{Seconds: 60}, {Seconds: 120}, {Seconds: 90}}},
	}
	src := &Source{Data: f, Now: func() time.Time { return now }}
	if d, ok := src.Median(slots.Job{GitHubJobID: 1}); !ok || d != 90*time.Second {
		t.Fatalf("%v %v", d, ok)
	}
	src.Median(slots.Job{GitHubJobID: 1})
	if f.reads != 1 {
		t.Fatalf("read %d times, want once", f.reads)
	}
	if _, ok := src.Median(slots.Job{GitHubJobID: 2}); ok {
		t.Fatal("a job without samples has no median")
	}
	if _, ok := src.Median(slots.Job{GitHubJobID: 99}); ok {
		t.Fatal("an unknown job has no median")
	}
	if _, ok := src.Median(slots.Job{}); ok {
		t.Fatal("a ticket without a GitHub job id has no median")
	}
	now = now.Add(medianTTL + time.Second)
	f.fail = true
	if _, ok := src.Median(slots.Job{GitHubJobID: 1}); ok {
		t.Fatal("a failed read answers no history")
	}
}

type fakeQueue struct {
	order []string
	err   error
}

func (f *fakeQueue) GetQueue(context.Context) (settings.QueueSettings, error) {
	return settings.QueueSettings{Order: f.order}, f.err
}

func TestOptionsFollowTheSettings(t *testing.T) {
	now := time.Date(2026, 12, 4, 10, 0, 0, 0, time.UTC)
	q := &fakeQueue{order: []string{"priority", "event_class", "fair_share", "queued_at"}}
	src := &Source{Queue: q, Data: &fakeData{}, Now: func() time.Time { return now }}
	if o := src.Options(); o.Shortest != slots.ShortestOff || o.Median != nil {
		t.Fatalf("default is off: %+v", o)
	}
	q.order = []string{"priority", "event_class", "fair_share", "shortest_first", "queued_at"}
	if o := src.Options(); o.Shortest != slots.ShortestOff {
		t.Fatal("the answer is kept for a few seconds")
	}
	now = now.Add(settingsTTL + time.Second)
	if o := src.Options(); o.Shortest != slots.ShortestBeforeOldest || o.Median == nil {
		t.Fatalf("on: %+v", o)
	}
	q.err = errors.New("db down")
	now = now.Add(settingsTTL + time.Second)
	if o := src.Options(); o.Shortest != slots.ShortestBeforeOldest {
		t.Fatal("a failed read keeps the last answer")
	}
}

func TestOptionsLeaveFairShareOutForOldestAndShortest(t *testing.T) {
	now := time.Date(2026, 12, 4, 10, 0, 0, 0, time.UTC)
	q := &fakeQueue{order: []string{"priority", "event_class", "queued_at"}}
	src := &Source{Queue: q, Data: &fakeData{}, Now: func() time.Time { return now }}
	if o := src.Options(); !o.NoFairShare || o.Shortest != slots.ShortestOff {
		t.Fatalf("oldest first: %+v", o)
	}
	q.order = []string{"priority", "event_class", "shortest_first", "queued_at"}
	now = now.Add(settingsTTL + time.Second)
	if o := src.Options(); !o.NoFairShare || o.Shortest != slots.ShortestBeforeOldest {
		t.Fatalf("shortest first: %+v", o)
	}
	q.order = []string{"priority", "event_class", "fair_share", "queued_at"}
	now = now.Add(settingsTTL + time.Second)
	if o := src.Options(); o.NoFairShare {
		t.Fatalf("fair share: %+v", o)
	}
}
