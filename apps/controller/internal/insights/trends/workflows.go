package trends

import (
	"context"
	"fmt"
	"sort"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
)

// WorkflowRow is one workflow's runs of the range (P9, getWorkflowFailures).
type WorkflowRow struct {
	Repository        string
	Workflow          string
	Runs              int // run attempts that ended (cancelled ones are not counted as runs)
	Failed            int // run attempts with at least one failed job
	Flaky             int // failed run attempts whose every failed job passed on a later attempt of the same commit
	LatestFailedRunID int64
}

// WorkflowReport is the answer of WorkflowFailures.
type WorkflowReport struct {
	Days        int
	CoveredDays int
	Rows        []WorkflowRow
	// FlakeByDay is the share of failed runs that were flaky, per UTC day of the range, 0 to 1; a day with no
	// failed run is 0. Oldest first, every day present.
	FlakeByDay []DayShare
}

// DayShare is one day's value.
type DayShare struct {
	Day   time.Time
	Value float64
}

// WorkflowReader is the optional second reader of a trends Reader (a reader built by NewReader has it).
type WorkflowReader interface {
	WorkflowFailures(ctx context.Context, days int) (WorkflowReport, error)
}

type runKey struct {
	repo    int64
	run     int64
	attempt int
}

type runAcc struct {
	repository, workflow string
	failed, flaky, other bool // other: a failed job that is not flaky
	cancelled            bool
	day                  time.Time
	runID                int64
}

// WorkflowFailures implements WorkflowReader. A failure is flaky by the rule of Classify, the one of
// getInsightFailureCauses; a run attempt is flaky when every failed job of it is.
func (r reader) WorkflowFailures(ctx context.Context, days int) (WorkflowReport, error) {
	if !insights.ValidDays(days) {
		return WorkflowReport{}, fmt.Errorf("trends: days must be 1, 7, 14, 30 or 90, got %d", days)
	}
	now := r.now().UTC()
	from := now.Add(-time.Duration(days) * 24 * time.Hour)
	jobs, err := r.src.JobsBetween(ctx, insights.Window{From: from, To: now}, 0)
	if err != nil {
		return WorkflowReport{}, fmt.Errorf("trends: read jobs: %w", err)
	}
	cov, err := r.covered(ctx, days, now, jobs)
	if err != nil {
		return WorkflowReport{}, err
	}
	cause := map[int64]map[int]string{} // job id -> attempt -> cause
	for _, c := range Classify(jobs) {
		if cause[c.Job.ID] == nil {
			cause[c.Job.ID] = map[int]string{}
		}
		cause[c.Job.ID][c.Job.RunAttempt] = c.Cause
	}
	runs := map[runKey]*runAcc{}
	var order []runKey
	for _, j := range jobs {
		if j.RunID == 0 || j.Workflow == "" {
			continue
		}
		k := runKey{j.RepositoryID, j.RunID, j.RunAttempt}
		a := runs[k]
		if a == nil {
			a = &runAcc{repository: j.Repository, workflow: j.Workflow, runID: j.RunID, day: day(j.CreatedAt)}
			runs[k] = a
			order = append(order, k)
		}
		if a.day.IsZero() || (!j.CreatedAt.IsZero() && day(j.CreatedAt).Before(a.day)) {
			a.day = day(j.CreatedAt)
		}
		if !failed(j) {
			continue
		}
		switch cause[j.ID][j.RunAttempt] {
		case CauseCancelled:
			a.cancelled = true
		case CauseFlaky:
			a.failed, a.flaky = true, true
		default:
			a.failed, a.other = true, true
		}
	}
	type wk struct{ repo, wf string }
	rows := map[wk]*WorkflowRow{}
	flakeFailed := map[time.Time]int{}
	flakeFlaky := map[time.Time]int{}
	for _, k := range order {
		a := runs[k]
		if a.cancelled && !a.failed {
			continue
		}
		row := rows[wk{a.repository, a.workflow}]
		if row == nil {
			row = &WorkflowRow{Repository: a.repository, Workflow: a.workflow}
			rows[wk{a.repository, a.workflow}] = row
		}
		row.Runs++
		if !a.failed {
			continue
		}
		row.Failed++
		if a.runID > row.LatestFailedRunID {
			row.LatestFailedRunID = a.runID
		}
		flakeFailed[a.day]++
		if a.flaky && !a.other {
			row.Flaky++
			flakeFlaky[a.day]++
		}
	}
	out := WorkflowReport{Days: days, CoveredDays: cov, Rows: make([]WorkflowRow, 0, len(rows))}
	for _, row := range rows {
		out.Rows = append(out.Rows, *row)
	}
	// Most failed share first, then most failures, then name: the page ranks by the share of runs that failed.
	sort.Slice(out.Rows, func(i, j int) bool {
		a, b := out.Rows[i], out.Rows[j]
		if l, r := a.Failed*b.Runs, b.Failed*a.Runs; l != r {
			return l > r
		}
		if a.Failed != b.Failed {
			return a.Failed > b.Failed
		}
		if a.Repository != b.Repository {
			return a.Repository < b.Repository
		}
		return a.Workflow < b.Workflow
	})
	for d := day(from); !d.After(day(now)); d = d.AddDate(0, 0, 1) {
		v := 0.0
		if n := flakeFailed[d]; n > 0 {
			v = float64(flakeFlaky[d]) / float64(n)
		}
		out.FlakeByDay = append(out.FlakeByDay, DayShare{Day: d, Value: v})
	}
	return out, nil
}

func day(t time.Time) time.Time {
	if t.IsZero() {
		return time.Time{}
	}
	u := t.UTC()
	return time.Date(u.Year(), u.Month(), u.Day(), 0, 0, 0, 0, time.UTC)
}

// DayFlakyReader is the optional third reader of a trends Reader (a reader built by NewReader has it): the
// failed jobs of each UTC day of the range that passed on a later attempt of the same commit, by the day the
// job finished. A day with none is absent.
type DayFlakyReader interface {
	FlakyByDay(ctx context.Context, days int) (map[string]int, error)
}

// FlakyByDay implements DayFlakyReader.
func (r reader) FlakyByDay(ctx context.Context, days int) (map[string]int, error) {
	if !insights.ValidDays(days) {
		return nil, fmt.Errorf("trends: days must be 1, 7, 14, 30 or 90, got %d", days)
	}
	now := r.now().UTC()
	from := now.Add(-time.Duration(days) * 24 * time.Hour)
	jobs, err := r.src.JobsBetween(ctx, insights.Window{From: from, To: now}, 0)
	if err != nil {
		return nil, fmt.Errorf("trends: read jobs: %w", err)
	}
	out := map[string]int{}
	for _, c := range Classify(jobs) {
		if c.Cause != CauseFlaky {
			continue
		}
		t := c.Job.CompletedAt
		if t.IsZero() {
			t = c.Job.CreatedAt
		}
		out[day(t).Format("2006-01-02")]++
	}
	return out, nil
}
