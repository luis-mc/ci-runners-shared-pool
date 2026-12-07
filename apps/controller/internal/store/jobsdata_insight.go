package store

import (
	"context"
	"database/sql"
	"errors"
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
	var args []any
	where := ""
	if repositoryID != 0 {
		where, args = " WHERE repository_id = ?", []any{repositoryID}
	}
	err := s.eachRow(ctx, `SELECT repository_id, max(repository) FROM runs`+where+` GROUP BY repository_id`, args, func(sc scanner) error {
		var id int64
		var name string
		if err := sc.Scan(&id, &name); err != nil {
			return err
		}
		get(id, name)
		return nil
	})
	if err != nil {
		return nil, 0, fmt.Errorf("activity repositories: %w", err)
	}

	// Open jobs, grouped by run, to count the runs that run and the runs that only wait.
	var oargs []any
	ow := ""
	if repositoryID != 0 {
		ow, oargs = " AND repository_id = ?", []any{repositoryID}
	}
	err = s.eachRow(ctx, `SELECT repository_id, max(repository), run_id, run_attempt, COALESCE(sum(state = 'running'), 0), COALESCE(sum(state = 'queued'), 0)
		FROM jobs WHERE state IN ('queued', 'running')`+ow+` GROUP BY repository_id, run_id, run_attempt`, oargs, func(sc scanner) error {
		var id, run int64
		var name string
		var attempt, running, queued int
		if err := sc.Scan(&id, &name, &run, &attempt, &running, &queued); err != nil {
			return err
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
		return nil
	})
	if err != nil {
		return nil, 0, fmt.Errorf("activity open jobs: %w", err)
	}

	// Jobs finished in the window.
	fargs := []any{fmtTime(since)}
	fw := ""
	if repositoryID != 0 {
		fw, fargs = " AND repository_id = ?", append(fargs, repositoryID)
	}
	err = s.eachRow(ctx, `SELECT repository_id, max(repository), count(*), COALESCE(sum(result IN ('failure', 'timed_out', 'lost')), 0)
		FROM jobs WHERE state = 'done' AND completed_at >= ?`+fw+` GROUP BY repository_id`, fargs, func(sc scanner) error {
		var id int64
		var name string
		var n, failed int
		if err := sc.Scan(&id, &name, &n, &failed); err != nil {
			return err
		}
		a := get(id, name)
		a.JobsFinished, a.JobsFailed = n, failed
		return nil
	})
	if err != nil {
		return nil, 0, fmt.Errorf("activity finished jobs: %w", err)
	}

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
		err := s.eachRow(ctx, `SELECT run_id, run_attempt, conclusion, created_at FROM runs
			WHERE repository_id = ? AND conclusion <> '' ORDER BY created_at DESC, run_id DESC, run_attempt DESC LIMIT ?`,
			[]any{a.RepositoryID, jobsdata.LastRunsKept}, func(sc scanner) error {
				var l jobsdata.LastRun
				var res, created string
				if err := sc.Scan(&l.RunID, &l.Attempt, &res, &created); err != nil {
					return err
				}
				l.Result, l.CreatedAt = jobsdata.Result(res), parseTimeOpt(created)
				a.Last = append(a.Last, l)
				return nil
			})
		if err != nil {
			return nil, 0, fmt.Errorf("activity last runs: %w", err)
		}
		out = append(out, *a)
	}
	return out, total, nil
}

// eachRow runs a read and calls fn for every row; it closes the rows and returns the scan, iteration and query errors.
func (s *JobsStore) eachRow(ctx context.Context, query string, args []any, fn func(scanner) error) error {
	rows, err := s.rdb.QueryContext(ctx, query, args...)
	if err != nil {
		return err
	}
	defer func() { _ = rows.Close() }()
	for rows.Next() {
		if err := fn(rows); err != nil {
			return err
		}
	}
	return rows.Err()
}

type runCond struct {
	sql  string
	args []any
}

// runMetaConds are the CRSP728 text filters of the runs list. The workflow and the actor match exactly and use the
// workflow_name and run_meta(actor) indexes; free text is matched word by word (every word must be found in one of
// the columns) and narrows the rows the other filters already left, so give it with a repository or a time range
// on a big history. The run's words live in run_meta, read by its primary key per candidate row.
func runMetaConds(m jobsdata.FilterMeta) []runCond {
	var out []runCond
	meta := func(col string) string {
		return `(SELECT m.` + col + ` FROM run_meta m WHERE m.repository_id = r.repository_id AND m.run_id = r.run_id)`
	}
	if m.WorkflowName != "" {
		out = append(out, runCond{`r.workflow_name = ? COLLATE NOCASE`, []any{m.WorkflowName}})
	}
	if m.Actor != "" {
		out = append(out, runCond{`EXISTS (SELECT 1 FROM run_meta m WHERE m.repository_id = r.repository_id AND m.run_id = r.run_id AND m.actor = ? COLLATE NOCASE)`, []any{m.Actor}})
	}
	for _, word := range strings.Fields(m.Q) {
		esc := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(strings.ToLower(word))
		pat := "%" + esc + "%"
		var parts []string
		var args []any
		for _, col := range []string{"r.repository", "r.workflow_name", "r.head_branch", "r.head_sha", meta("title"), meta("actor"), meta("pull_request_title")} {
			parts = append(parts, `lower(`+col+`) LIKE ? ESCAPE '\'`)
			args = append(args, pat)
		}
		out = append(out, runCond{"(" + strings.Join(parts, " OR ") + ")", args})
	}
	return out
}

var (
	_ jobsdata.UsageWriter = (*JobsStore)(nil)
	_ jobsdata.UsageReader = (*JobsStore)(nil)
)

// SetJobUsage implements jobsdata.UsageWriter: a field that is nil keeps what is stored.
func (s *JobsStore) SetJobUsage(ctx context.Context, jobID int64, u jobsdata.JobUsage) error {
	return s.setJobUsage(ctx, jobID, u)
}

func (s *Store) setJobUsage(ctx context.Context, jobID int64, u jobsdata.JobUsage) error {
	var cpu, mem *float64
	var at string
	if u.Load != nil {
		cpu, mem, at = u.Load.CPUPct, u.Load.MemoryPct, fmtTimeOpt(u.Load.At)
	}
	// The load is the load at the first slot: a later write for the same job (a retried slot) keeps the first.
	_, err := s.db.ExecContext(ctx, `INSERT INTO job_usage (job_id, load_cpu_pct, load_memory_pct, load_at, disk_written_bytes, updated_at)
		VALUES (?, ?, ?, ?, ?, ?)
		ON CONFLICT (job_id) DO UPDATE SET
			load_cpu_pct = CASE WHEN job_usage.load_at = '' THEN excluded.load_cpu_pct ELSE job_usage.load_cpu_pct END,
			load_memory_pct = CASE WHEN job_usage.load_at = '' THEN excluded.load_memory_pct ELSE job_usage.load_memory_pct END,
			load_at = CASE WHEN job_usage.load_at = '' THEN excluded.load_at ELSE job_usage.load_at END,
			disk_written_bytes = COALESCE(excluded.disk_written_bytes, job_usage.disk_written_bytes),
			updated_at = excluded.updated_at`,
		jobID, cpu, mem, at, u.DiskWrittenBytes, fmtTime(time.Now()))
	if err != nil {
		return fmt.Errorf("set job usage: %w", err)
	}
	return nil
}

// GetJobUsage implements jobsdata.UsageReader.
func (s *JobsStore) GetJobUsage(ctx context.Context, jobID int64) (jobsdata.JobUsage, bool, error) {
	ctx, cancel := withDeadline(ctx)
	defer cancel()
	var u jobsdata.JobUsage
	var cpu, mem sql.NullFloat64
	var disk sql.NullInt64
	var at string
	err := s.rdb.QueryRowContext(ctx, `SELECT load_cpu_pct, load_memory_pct, load_at, disk_written_bytes FROM job_usage WHERE job_id = ?`, jobID).
		Scan(&cpu, &mem, &at, &disk)
	if errors.Is(err, sql.ErrNoRows) {
		return u, false, nil
	}
	if err != nil {
		return u, false, fmt.Errorf("get job usage: %w", err)
	}
	if at != "" || cpu.Valid || mem.Valid {
		l := &jobsdata.LoadAtStart{At: parseTimeOpt(at)}
		if cpu.Valid {
			l.CPUPct = &cpu.Float64
		}
		if mem.Valid {
			l.MemoryPct = &mem.Float64
		}
		u.Load = l
	}
	if disk.Valid {
		u.DiskWrittenBytes = &disk.Int64
	}
	return u, true, nil
}
