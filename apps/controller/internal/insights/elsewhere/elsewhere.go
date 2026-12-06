// Package elsewhere lists the jobs of the range that did not run on the pool, why, and what they cost (port
// P9, GET /insights/elsewhere).
//
// Why a job left the pool, first rule that fits:
//
//  1. new: the repository is not on crsp (the Known func says so).
//  2. cloud: the job asked for a crsp label, and a GitHub-hosted runner ran it (cloud overflow sent it).
//  3. labels: any other job a runner outside the pool ran: its runs-on has no crsp label.
//
// Cost is the minutes of the job, rounded up to whole minutes, times the per-minute rate of the system the job
// ran on. Only a GitHub-hosted job has a cost (a job on another self-hosted runner costs nothing here), and
// only when a rate is known.
package elsewhere

import (
	"context"
	"fmt"
	"math"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights/waits"
)

// Why is the reason a job left the pool.
type Why string

// Reasons.
const (
	Labels Why = "labels"
	Cloud  Why = "cloud"
	New    Why = "new"
)

// Job is one job that ran elsewhere.
type Job struct {
	Repository   string
	JobName      string
	RunnerName   string
	RunnerLabels []string
	Took         time.Duration
	Result       string
	Why          Why
	CostUSD      *float64 // nil when the job has no price
	Finished     time.Time
}

// Report is the answer of Reader.
type Report struct {
	Days        int
	CoveredDays int
	Items       []Job
	TotalCost   float64
}

// Reader answers getElsewhere.
type Reader interface {
	Elsewhere(ctx context.Context, days int) (Report, error)
}

// Options are the reader's inputs; every one may be nil.
type Options struct {
	// Now is the clock.
	Now func() time.Time
	// PerMinute is the price of one billed minute of a GitHub-hosted runner of the system ("linux", "windows",
	// "macos"); ok is false when there is none.
	PerMinute func(ctx context.Context, os string) (rate float64, ok bool)
	// Known says whether crsp serves the repository; nil treats every repository as known.
	Known func(ctx context.Context, repositoryID int64) bool
	// Max caps the items (the newest are kept); 0 is 200.
	Max int
}

type reader struct {
	src insights.JobSource
	o   Options
}

// NewReader returns the Reader over a JobSource.
func NewReader(src insights.JobSource, o Options) Reader { return reader{src: src, o: o} }

func hasCrspLabel(labels []string) bool {
	for _, l := range labels {
		if strings.HasPrefix(strings.ToLower(l), "crsp-") {
			return true
		}
	}
	return false
}

// osOf is the system name of a job for the rate table.
func osOf(j insights.JobFact) string {
	k := waits.OSArchOf(j)
	if i := strings.IndexByte(k, '-'); i > 0 {
		k = k[:i]
	}
	switch k {
	case "linux", "windows", "macos":
		return k
	}
	return "linux" // GitHub-hosted runners the labels do not name (ubuntu-latest) are Linux
}

func (r reader) Elsewhere(ctx context.Context, days int) (Report, error) {
	if !insights.ValidDays(days) {
		return Report{}, fmt.Errorf("elsewhere: days must be 1, 7, 14, 30 or 90, got %d", days)
	}
	now := time.Now().UTC()
	if r.o.Now != nil {
		now = r.o.Now().UTC()
	}
	from := now.Add(-time.Duration(days) * 24 * time.Hour)
	jobs, err := r.src.JobsBetween(ctx, insights.Window{From: from, To: now}, 0)
	if err != nil {
		return Report{}, fmt.Errorf("elsewhere: read jobs: %w", err)
	}
	oldest := time.Time{}
	if o, ok := r.src.(interface {
		OldestJob(context.Context) (time.Time, error)
	}); ok {
		if oldest, err = o.OldestJob(ctx); err != nil {
			return Report{}, fmt.Errorf("elsewhere: oldest job: %w", err)
		}
	} else {
		for _, j := range jobs {
			if !j.CreatedAt.IsZero() && (oldest.IsZero() || j.CreatedAt.Before(oldest)) {
				oldest = j.CreatedAt
			}
		}
	}
	out := Report{Days: days, CoveredDays: coveredDays(days, now, oldest), Items: []Job{}}
	known := map[int64]bool{}
	for _, j := range jobs {
		if j.Origin != insights.OriginOther && j.Origin != insights.OriginHosted {
			continue
		}
		it := Job{Repository: j.Repository, JobName: j.JobName, RunnerName: j.RunnerName, RunnerLabels: append([]string{}, j.RunnerLabels...),
			Result: j.Result, Finished: j.CompletedAt}
		if !j.StartedAt.IsZero() && !j.CompletedAt.IsZero() && !j.CompletedAt.Before(j.StartedAt) {
			it.Took = j.CompletedAt.Sub(j.StartedAt)
		}
		k, seen := known[j.RepositoryID]
		if !seen {
			k = r.o.Known == nil || r.o.Known(ctx, j.RepositoryID)
			known[j.RepositoryID] = k
		}
		switch {
		case !k:
			it.Why = New
		case j.Origin == insights.OriginHosted && hasCrspLabel(j.Labels):
			it.Why = Cloud
		default:
			it.Why = Labels
		}
		if j.Origin == insights.OriginHosted && it.Took > 0 && r.o.PerMinute != nil {
			if rate, ok := r.o.PerMinute(ctx, osOf(j)); ok {
				c := math.Ceil(it.Took.Minutes()) * rate
				it.CostUSD = &c
				out.TotalCost += c
			}
		}
		out.Items = append(out.Items, it)
	}
	sort.SliceStable(out.Items, func(i, k int) bool { return out.Items[i].Finished.After(out.Items[k].Finished) })
	max := r.o.Max
	if max <= 0 {
		max = 200
	}
	if len(out.Items) > max {
		out.Items = out.Items[:max]
	}
	return out, nil
}

func coveredDays(days int, now, oldest time.Time) int {
	if oldest.IsZero() {
		return 0
	}
	d := int(now.Sub(oldest) / (24 * time.Hour))
	return min(max(d, 0), days)
}
