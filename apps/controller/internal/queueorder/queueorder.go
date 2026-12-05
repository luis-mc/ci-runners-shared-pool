// Package queueorder feeds the scheduler's order of service with the queue
// settings and the median duration of a job, for "Shortest first" (owner
// decision D182, Part 4 port CRSP610). The gate asks it on every poll, so both
// answers are kept for a short time and a read that fails answers "no history":
// the order then falls back to oldest first.
package queueorder

import (
	"context"
	"sort"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler/slots"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/settings"
)

const (
	settingsTTL = 5 * time.Second
	medianTTL   = 5 * time.Minute
	// window is how far back past runs count, and sampleCap how many of them.
	window    = 30 * 24 * time.Hour
	sampleCap = 25
	// minSamples is how many past runs a job needs before its median counts.
	minSamples = 1
	// cacheCap bounds the remembered medians and job ids.
	cacheCap = 4096
)

// Queue reads the queue settings: *settings.Service.
type Queue interface {
	GetQueue(ctx context.Context) (settings.QueueSettings, error)
}

// Source gives the scheduler its OrderOptions.
type Source struct {
	Queue Queue
	Data  jobsdata.Reader
	// Now is the clock; nil uses time.Now.
	Now func() time.Time

	mu       sync.Mutex
	place    slots.ShortestPlace
	noFair   bool
	placeAt  time.Time
	medians  map[string]cachedMedian
	jobsKeys map[int64]jobRef
}

type cachedMedian struct {
	d   time.Duration
	ok  bool
	end time.Time
}

type jobRef struct {
	repositoryID int64
	key          string
}

func (s *Source) now() time.Time {
	if s.Now != nil {
		return s.Now()
	}
	return time.Now()
}

// Options is the function to give scheduler.WithOrder.
func (s *Source) Options() slots.OrderOptions {
	p, noFair := s.queueKeys()
	if p == slots.ShortestOff {
		return slots.OrderOptions{NoFairShare: noFair}
	}
	return slots.OrderOptions{Shortest: p, NoFairShare: noFair, Median: s.Median}
}

// FairShareOn says whether the saved order lists the fair-share key. Oldest first and Shortest first leave it out.
func FairShareOn(order []string) bool {
	for _, k := range order {
		if k == "fair_share" {
			return true
		}
	}
	return false
}

// PlaceOf says where shortest first sits in an order: off when it is not listed, before the oldest-first key
// when it is listed ahead of queued_at (or queued_at is not listed), after it otherwise.
func PlaceOf(order []string) slots.ShortestPlace {
	short, oldest := -1, -1
	for i, k := range order {
		switch k {
		case settings.QueueShortestFirst:
			short = i
		case "queued_at":
			oldest = i
		}
	}
	switch {
	case short < 0:
		return slots.ShortestOff
	case oldest < 0 || short < oldest:
		return slots.ShortestBeforeOldest
	}
	return slots.ShortestAfterOldest
}

func (s *Source) queueKeys() (slots.ShortestPlace, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.placeAt.IsZero() && s.now().Sub(s.placeAt) < settingsTTL {
		return s.place, s.noFair
	}
	// A failed read keeps the last answer.
	if s.Queue != nil {
		if q, err := s.Queue.GetQueue(context.Background()); err == nil {
			s.place = PlaceOf(q.Order)
			s.noFair = !FairShareOn(q.Order)
		}
	}
	s.placeAt = s.now()
	return s.place, s.noFair
}

// Median is the median duration of the past successful runs of the job, by repository, workflow and job name.
// ok is false for a job with no history or one crsp has not recorded yet.
func (s *Source) Median(j slots.Job) (time.Duration, bool) {
	if s.Data == nil || j.GitHubJobID == 0 {
		return 0, false
	}
	ctx := context.Background()
	ref, ok := s.jobRef(ctx, j.GitHubJobID)
	if !ok {
		return 0, false
	}
	cacheKey := ref.key
	s.mu.Lock()
	if c, hit := s.medians[cacheKey]; hit && s.now().Before(c.end) {
		s.mu.Unlock()
		return c.d, c.ok
	}
	s.mu.Unlock()
	samples, err := s.Data.Samples(ctx, jobsdata.SampleQuery{RepositoryID: ref.repositoryID, JobKey: ref.key,
		Since: s.now().Add(-window), Limit: sampleCap})
	if err != nil {
		return 0, false
	}
	d, ok := MedianOf(samples)
	s.mu.Lock()
	if s.medians == nil || len(s.medians) >= cacheCap {
		s.medians = map[string]cachedMedian{}
	}
	s.medians[cacheKey] = cachedMedian{d: d, ok: ok, end: s.now().Add(medianTTL)}
	s.mu.Unlock()
	return d, ok
}

func (s *Source) jobRef(ctx context.Context, id int64) (jobRef, bool) {
	s.mu.Lock()
	r, hit := s.jobsKeys[id]
	s.mu.Unlock()
	if hit {
		return r, true
	}
	d, ok, err := s.Data.GetJob(ctx, id)
	if err != nil || !ok || d.JobKey == "" {
		return jobRef{}, false
	}
	r = jobRef{repositoryID: d.RepositoryID, key: d.JobKey}
	s.mu.Lock()
	if s.jobsKeys == nil || len(s.jobsKeys) >= cacheCap {
		s.jobsKeys = map[int64]jobRef{}
	}
	s.jobsKeys[id] = r
	s.mu.Unlock()
	return r, true
}

// MedianOf is the median of the sample durations (the mean of the middle two for an even count).
func MedianOf(samples []jobsdata.Sample) (time.Duration, bool) {
	if len(samples) < minSamples {
		return 0, false
	}
	secs := make([]float64, 0, len(samples))
	for _, x := range samples {
		secs = append(secs, x.Seconds)
	}
	sort.Float64s(secs)
	n := len(secs)
	m := secs[n/2]
	if n%2 == 0 {
		m = (secs[n/2-1] + secs[n/2]) / 2
	}
	return time.Duration(m * float64(time.Second)), true
}
