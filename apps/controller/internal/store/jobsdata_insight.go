package store

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

// This file is the CRSP728 reader half of the Jobs section store: jobsdata.ActivityReader.

var _ jobsdata.ActivityReader = (*JobsStore)(nil)

// RepositoryActivity implements jobsdata.ActivityReader. Open jobs come from the (state, id) index, finished jobs
// of the window from the completed_at index, and each repository's last runs from the (repository_id,
// created_at) index with LIMIT 10, so the cost follows the open work and the repositories shown, not the history.
func (s *JobsStore) RepositoryActivity(ctx context.Context, since time.Time, repositoryID int64, limit int) ([]jobsdata.RepoActivity, int, error) {
	ctx, cancel := withDeadline(ctx)
	defer cancel()
	byRepo := map[int64]*jobsdata.RepoActivity{}
	get := func(id int64, name string) *jobsdata.RepoActivity {
		a := byRepo[id]
		if a == nil {
			a = &jobsdata.RepoActivity{RepositoryID: id}
			byRepo[id] = a
		}
		if a.Repository == "" {
			a.Repository = name
		}
		return a
	}

	// Repositories with runs, so an idle repository still shows its strip of results.
	args := []any{}
	where := ""
	if repositoryID != 0 {
		where, args = " WHERE repository_id = ?", append(args, repositoryID)
	}
	rs, err := s.rdb.QueryContext(ctx, `SELECT repository_id, max(repository) FROM runs`+where+` GROUP BY repository_id`, args...)
	if err != nil {
		return nil, 0, fmt.Errorf("activity repositories: %w", err)
	}
	for rs.Next() {
		var id int64
		var name string
		if err := rs.Scan(&id, &name); err != nil {
			_ = rs.Close()
			return nil, 0, fmt.Errorf("scan activity repository: %w", err)
		}
		get(id, name)
	}
	if err := rs.Err(); err != nil {
		_ = rs.Close()
		return nil, 0, fmt.Errorf("activity repositories: %w", err)
	}
	_ = rs.Close()

	// Open jobs, grouped by run, to count the runs that run and the runs that only wait.
	oargs := []any{}
	ow := ""
	if repositoryID != 0 {
		ow, oargs = " AND repository_id = ?", append(oargs, repositoryID)
	}
	oq, err := s.rdb.QueryContext(ctx, `SELECT repository_id, repository, run_id, run_attempt, COALESCE(sum(state = 'running'), 0), COALESCE(sum(state = 'queued'), 0)
		FROM jobs WHERE state IN ('queued', 'running')`+ow+` GROUP BY repository_id, run_id, run_attempt`, oargs...)
	if err != nil {
		return nil, 0, fmt.Errorf("activity open jobs: %w", err)
	}
	for oq.Next() {
		var id, run int64
		var name string
		var attempt, running, queued int
		if err := oq.Scan(&id, &name, &run, &attempt, &running, &queued); err != nil {
			_ = oq.Close()
			return nil, 0, fmt.Errorf("scan activity open jobs: %w", err)
		}
		a := get(id, name)
		a.JobsRunning += running
		a.JobsWaiting += queued
		switch {
		case running > 0:
			a.RunsActive++
		case queued > 0:
			a.RunsWaiting++
		}
	}
	if err := oq.Err(); err != nil {
		_ = oq.Close()
		return nil, 0, fmt.Errorf("activity open jobs: %w", err)
	}
	_ = oq.Close()

	// Jobs finished in the window.
	fargs := []any{fmtTime(since)}
	fw := ""
	if repositoryID != 0 {
		fw, fargs = " AND repository_id = ?", append(fargs, repositoryID)
	}
	fq, err := s.rdb.QueryContext(ctx, `SELECT repository_id, max(repository), count(*),
		COALESCE(sum(result IN ('failure', 'timed_out', 'lost')), 0)
		FROM jobs WHERE state = 'done' AND completed_at >= ?`+fw+` GROUP BY repository_id`, fargs...)
	if err != nil {
		return nil, 0, fmt.Errorf("activity finished jobs: %w", err)
	}
	for fq.Next() {
		var id int64
		var name string
		var n, failed int
		if err := fq.Scan(&id, &name, &n, &failed); err != nil {
			_ = fq.Close()
			return nil, 0, fmt.Errorf("scan activity finished jobs: %w", err)
		}
		a := get(id, name)
		a.JobsFinished, a.JobsFailed = n, failed
	}
	if err := fq.Err(); err != nil {
		_ = fq.Close()
		return nil, 0, fmt.Errorf("activity finished jobs: %w", err)
	}
	_ = fq.Close()

	all := make([]*jobsdata.RepoActivity, 0, len(byRepo))
	for _, a := range byRepo {
		all = append(all, a)
	}
	sort.Slice(all, func(i, j int) bool {
		a, b := all[i], all[j]
		switch {
		case a.RunsActive != b.RunsActive:
			return a.RunsActive > b.RunsActive
		case a.JobsWaiting != b.JobsWaiting:
			return a.JobsWaiting > b.JobsWaiting
		case a.JobsFinished != b.JobsFinished:
			return a.JobsFinished > b.JobsFinished
		}
		return strings.ToLower(a.Repository) < strings.ToLower(b.Repository)
	})
	total := len(all)
	if limit > 0 && len(all) > limit {
		all = all[:limit]
	}
	out := make([]jobsdata.RepoActivity, 0, len(all))
	for _, a := range all {
		lq, err := s.rdb.QueryContext(ctx, `SELECT run_id, run_attempt, conclusion, created_at FROM runs
			WHERE repository_id = ? AND conclusion <> '' ORDER BY created_at DESC, run_id DESC, run_attempt DESC LIMIT ?`, a.RepositoryID, jobsdata.LastRunsKept)
		if err != nil {
			return nil, 0, fmt.Errorf("activity last runs: %w", err)
		}
		for lq.Next() {
			var l jobsdata.LastRun
			var res, created string
			if err := lq.Scan(&l.RunID, &l.Attempt, &res, &created); err != nil {
				_ = lq.Close()
				return nil, 0, fmt.Errorf("scan activity last runs: %w", err)
			}
			l.Result, l.CreatedAt = jobsdata.Result(res), parseTimeOpt(created)
			a.Last = append(a.Last, l)
		}
		if err := lq.Err(); err != nil {
			_ = lq.Close()
			return nil, 0, fmt.Errorf("activity last runs: %w", err)
		}
		_ = lq.Close()
		out = append(out, *a)
	}
	return out, total, nil
}
