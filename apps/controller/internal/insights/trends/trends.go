// Package trends answers GET /insights/trends and GET /insights/failure-causes (owner decisions D167, D177,
// D186): the median job duration per repository now against the previous equal period, and the failures of
// the period by cause.
//
// Failure cause classifier (one cause per failed job, first rule that fits):
//
//  1. cancelled: the job ended cancelled.
//  2. runner: the job was lost (result lost), or it timed out before it ever started, or its last wait reason
//     says the runner was offline or lost.
//  3. flaky: the job failed (or timed out) and a later attempt of the same job (same repository, same commit,
//     same job identity) passed.
//  4. code: any other failure, including a timeout after the job started.
package trends

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
)

// Points is how many bars the trend chart has.
const Points = 32

// Causes, in the order the route lists them.
const (
	CauseCode      = "code"
	CauseFlaky     = "flaky"
	CauseRunner    = "runner"
	CauseCancelled = "cancelled"
)

// Causes lists every cause.
var Causes = []string{CauseCode, CauseFlaky, CauseRunner, CauseCancelled}

// Point is one bar of the trend chart: the median duration of the jobs that finished in its slice.
type Point struct {
	At            time.Time
	MedianSeconds int // 0 when no job finished in the slice
	Jobs          int
}

// Repo is one repository's trend.
type Repo struct {
	RepositoryID  int64
	Repository    string
	Jobs          int // finished jobs in the period
	MedianSeconds int // 0 when Jobs is 0
	PreviousJobs  int
	PreviousSecs  int
	ChangePercent *float64 // nil when either period has no finished job
	Flaky         int
	Points        []Point
}

// Report is the answer of Trends.
type Report struct {
	Days        int
	CoveredDays int // days of history that exist, at most Days
	Repos       []Repo
}

// CauseReport is the answer of FailureCauses.
type CauseReport struct {
	Days        int
	CoveredDays int
	Total       int
	Counts      map[string]int
}

// Reader reads both reports.
type Reader interface {
	Trends(ctx context.Context, days int) (Report, error)
	FailureCauses(ctx context.Context, days int) (CauseReport, error)
}

// OldestSource is the optional part of a JobSource that knows the oldest kept job.
type OldestSource interface {
	OldestJob(ctx context.Context) (time.Time, error)
}

type reader struct {
	src insights.JobSource
	now func() time.Time
}

// NewReader returns the Reader over a JobSource. now may be nil (time.Now).
func NewReader(src insights.JobSource, now func() time.Time) Reader {
	if now == nil {
		now = time.Now
	}
	return reader{src: src, now: now}
}

func (r reader) covered(ctx context.Context, days int, now time.Time, seen []insights.JobFact) (int, error) {
	oldest := time.Time{}
	if o, ok := r.src.(OldestSource); ok {
		t, err := o.OldestJob(ctx)
		if err != nil {
			return 0, err
		}
		oldest = t
	} else {
		for _, j := range seen {
			if !j.CreatedAt.IsZero() && (oldest.IsZero() || j.CreatedAt.Before(oldest)) {
				oldest = j.CreatedAt
			}
		}
	}
	return CoveredDays(days, now, oldest), nil
}

// CoveredDays is how many of the days the history reaches back: days when the oldest job is at least that
// old, else the whole days since the oldest job; 0 when there is no job (zero oldest).
func CoveredDays(days int, now, oldest time.Time) int {
	if oldest.IsZero() {
		return 0
	}
	d := int(now.Sub(oldest) / (24 * time.Hour))
	if d >= days {
		return days
	}
	if d < 0 {
		return 0
	}
	return d
}

func duration(j insights.JobFact) (time.Duration, bool) {
	if j.StartedAt.IsZero() || j.CompletedAt.IsZero() || j.CompletedAt.Before(j.StartedAt) {
		return 0, false
	}
	switch j.Result {
	case "skipped", "cancelled", "lost":
		return 0, false
	}
	return j.CompletedAt.Sub(j.StartedAt), true
}

func median(d []time.Duration) int {
	if len(d) == 0 {
		return 0
	}
	sort.Slice(d, func(i, j int) bool { return d[i] < d[j] })
	n := len(d)
	if n%2 == 1 {
		return int(d[n/2] / time.Second)
	}
	return int((d[n/2-1] + d[n/2]) / 2 / time.Second)
}

// Trends implements Reader.
func (r reader) Trends(ctx context.Context, days int) (Report, error) {
	if !insights.ValidDays(days) {
		return Report{}, fmt.Errorf("trends: days must be 1, 7, 14, 30 or 90, got %d", days)
	}
	now := r.now().UTC()
	span := time.Duration(days) * 24 * time.Hour
	from := now.Add(-span)
	jobs, err := r.src.JobsBetween(ctx, insights.Window{From: from.Add(-span), To: now}, 0)
	if err != nil {
		return Report{}, fmt.Errorf("trends: read jobs: %w", err)
	}
	cov, err := r.covered(ctx, days, now, jobs)
	if err != nil {
		return Report{}, err
	}
	type acc struct {
		name        string
		cur, prev   []time.Duration
		slices      [Points][]time.Duration
		allThisRepo []insights.JobFact
	}
	byRepo := map[int64]*acc{}
	sliceLen := span / Points
	for _, j := range jobs {
		a := byRepo[j.RepositoryID]
		if a == nil {
			a = &acc{name: j.Repository}
			byRepo[j.RepositoryID] = a
		}
		a.allThisRepo = append(a.allThisRepo, j)
		d, ok := duration(j)
		if !ok {
			continue
		}
		end := j.CompletedAt
		switch {
		case !end.Before(from) && end.Before(now.Add(time.Nanosecond)):
			a.cur = append(a.cur, d)
			i := int(end.Sub(from) / sliceLen)
			if i >= Points {
				i = Points - 1
			}
			a.slices[i] = append(a.slices[i], d)
		case !end.Before(from.Add(-span)) && end.Before(from):
			a.prev = append(a.prev, d)
		}
	}
	ids := make([]int64, 0, len(byRepo))
	for id := range byRepo {
		ids = append(ids, id)
	}
	sort.Slice(ids, func(i, j int) bool {
		if byRepo[ids[i]].name != byRepo[ids[j]].name {
			return byRepo[ids[i]].name < byRepo[ids[j]].name
		}
		return ids[i] < ids[j]
	})
	out := Report{Days: days, CoveredDays: cov, Repos: []Repo{}}
	for _, id := range ids {
		a := byRepo[id]
		rp := Repo{RepositoryID: id, Repository: a.name, Jobs: len(a.cur), PreviousJobs: len(a.prev),
			MedianSeconds: median(append([]time.Duration(nil), a.cur...)), PreviousSecs: median(append([]time.Duration(nil), a.prev...)),
			Points: make([]Point, Points)}
		if rp.Jobs > 0 && rp.PreviousJobs > 0 && rp.PreviousSecs > 0 {
			c := float64(rp.MedianSeconds-rp.PreviousSecs) / float64(rp.PreviousSecs) * 100
			rp.ChangePercent = &c
		}
		for i := 0; i < Points; i++ {
			rp.Points[i] = Point{At: from.Add(time.Duration(i) * sliceLen), MedianSeconds: median(a.slices[i]), Jobs: len(a.slices[i])}
		}
		for _, j := range Classify(a.allThisRepo) {
			if j.Cause == CauseFlaky && !j.Job.CompletedAt.Before(from) && !j.Job.CompletedAt.After(now) {
				rp.Flaky++
			}
		}
		out.Repos = append(out.Repos, rp)
	}
	return out, nil
}

// Classified is one failed job and its cause.
type Classified struct {
	Job   insights.JobFact
	Cause string
}

func failed(j insights.JobFact) bool {
	switch j.Result {
	case "failure", "timed_out", "lost", "cancelled":
		return true
	}
	return false
}

// Classify returns the cause of every failed job of jobs (see the package comment for the rules). jobs may
// hold the attempts of many repositories.
func Classify(jobs []insights.JobFact) []Classified {
	type key struct {
		repo  int64
		sha   string
		ident string
	}
	passedAt := map[key][]time.Time{}
	for _, j := range jobs {
		if j.Result == "success" && j.HeadSHA != "" {
			k := key{j.RepositoryID, j.HeadSHA, j.JobIdent}
			passedAt[k] = append(passedAt[k], j.CompletedAt)
		}
	}
	var out []Classified
	for _, j := range jobs {
		if !failed(j) {
			continue
		}
		out = append(out, Classified{Job: j, Cause: causeOf(j, passedAt[key{j.RepositoryID, j.HeadSHA, j.JobIdent}])})
	}
	return out
}

func causeOf(j insights.JobFact, passes []time.Time) string {
	wr := strings.ToLower(j.WaitReason)
	switch {
	case j.Result == "cancelled":
		return CauseCancelled
	case j.Result == "lost",
		j.Result == "timed_out" && j.StartedAt.IsZero(),
		strings.Contains(wr, "offline"), strings.Contains(wr, "lost"):
		return CauseRunner
	}
	if j.HeadSHA != "" {
		for _, p := range passes {
			if !p.IsZero() && !p.Before(j.CompletedAt) {
				return CauseFlaky
			}
		}
	}
	return CauseCode
}

// FailureCauses implements Reader.
func (r reader) FailureCauses(ctx context.Context, days int) (CauseReport, error) {
	if !insights.ValidDays(days) {
		return CauseReport{}, fmt.Errorf("trends: days must be 1, 7, 14, 30 or 90, got %d", days)
	}
	now := r.now().UTC()
	from := now.Add(-time.Duration(days) * 24 * time.Hour)
	// Jobs are picked by creation time, so a rerun of the same commit is in the same window.
	jobs, err := r.src.JobsBetween(ctx, insights.Window{From: from, To: now}, 0)
	if err != nil {
		return CauseReport{}, fmt.Errorf("trends: read jobs: %w", err)
	}
	cov, err := r.covered(ctx, days, now, jobs)
	if err != nil {
		return CauseReport{}, err
	}
	out := CauseReport{Days: days, CoveredDays: cov, Counts: map[string]int{}}
	for _, c := range Causes {
		out.Counts[c] = 0
	}
	for _, c := range Classify(jobs) {
		out.Counts[c.Cause]++
		out.Total++
	}
	return out, nil
}
