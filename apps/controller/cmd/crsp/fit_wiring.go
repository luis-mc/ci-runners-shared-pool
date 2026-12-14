package main

import (
	"context"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerfit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// fitWindow is how far back the job history for the recommended runner count
// reaches (CRSP812).
const fitWindow = 7 * 24 * time.Hour

// fitPageSize and fitMaxPages bound the walk over the jobs of the window.
const (
	fitPageSize = 500
	fitMaxPages = 40
)

type jobLister interface {
	ListJobs(ctx context.Context, f jobsdata.JobFilter) ([]jobsdata.Job, int, error)
}

// fitSource gives the runners service what the room answer reads that its own
// records do not hold: the saved size table, the machine's budget and the job
// history of the pool (CRSP812).
type fitSource struct {
	fleet   *machines.Service
	classes runners.ClassStore
	jobs    jobLister // nil: no job history
	pool    func() string
	now     func() time.Time
}

// FitFacts implements runners.FitSource.
func (f fitSource) FitFacts(ctx context.Context, m runners.Machine, os string) (runners.FitFacts, error) {
	var out runners.FitFacts
	for _, s := range f.classes.ClassSizes(ctx).List() {
		out.Table = append(out.Table, runnerfit.Class{Name: string(s.Class), CPUs: s.CPUs, MemoryGiB: float64(s.MemoryGiB)})
	}
	b, err := f.fleet.RunnerBudget(ctx, m.ID)
	if err != nil {
		return out, err
	}
	out.Budget = runnerfit.Budget{Known: b.Known, CPUs: b.CPUs, MemoryGiB: b.MemoryGiB, Basis: b.Basis, DockerMemoryGiB: b.DockerMemoryGiB}
	if f.jobs != nil {
		now := time.Now()
		if f.now != nil {
			now = f.now()
		}
		peak, err := jobPeak(ctx, f.jobs, os, f.pool(), now)
		if err != nil {
			return out, err
		}
		out.Jobs = runnerfit.History{PeakJobs: peak}
	}
	return out, nil
}

// jobPeak is the most jobs for a system, on the pool, that waited or ran at the
// same time over the last 7 days. A job counts from when GitHub created it to
// when it completed (to now while it has not).
func jobPeak(ctx context.Context, l jobLister, os, pool string, now time.Time) (int, error) {
	flt := jobsdata.JobFilter{From: now.Add(-fitWindow), Label: pool, Limit: fitPageSize, NoCount: true}
	var spans []runnerfit.Span
	for range fitMaxPages {
		rows, _, err := l.ListJobs(ctx, flt)
		if err != nil {
			return 0, err
		}
		page := rows[:min(len(rows), fitPageSize)]
		for _, j := range page {
			if hasLabel(j.Labels, os) {
				spans = append(spans, runnerfit.Span{Start: j.CreatedAt, End: j.CompletedAt})
			}
		}
		if len(rows) <= fitPageSize {
			break
		}
		flt.After = page[len(page)-1].ID
	}
	return runnerfit.PeakOverlap(spans, now), nil
}

func hasLabel(labels []string, want string) bool {
	for _, l := range labels {
		if strings.EqualFold(l, want) {
			return true
		}
	}
	return false
}
