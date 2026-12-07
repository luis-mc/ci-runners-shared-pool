package store

import (
	"context"
	"fmt"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

// This file is the CRSP730 reader: jobsdata.RecommendationReader. Every read is bounded: machine_load by its
// (machine_id, sampled_at) key per machine, finished jobs by the completed_at index with a row cap, and the
// runners table (one row per runner) with one jobs_runner lookup per idle persistent runner.

var _ jobsdata.RecommendationReader = (*JobsStore)(nil)

// PoolFacts implements jobsdata.RecommendationReader.
func (s *JobsStore) PoolFacts(ctx context.Context, q jobsdata.PoolFactsQuery) (jobsdata.PoolFacts, error) {
	ctx, cancel := withDeadline(ctx)
	defer cancel()
	var out jobsdata.PoolFacts

	// Machines that are in the pool, with how many load samples in the window were over the busy line.
	err := s.eachRow(ctx, `SELECT m.id, m.name, m.online, COALESCE(m.last_seen_at, ''),
			(SELECT count(*) FROM machine_load l WHERE l.machine_id = m.id AND l.sampled_at >= ?1),
			(SELECT count(*) FROM machine_load l WHERE l.machine_id = m.id AND l.sampled_at >= ?1
				AND (l.cpu_pct >= ?2 OR l.memory_pct >= ?3))
		FROM machines m WHERE m.removed_at IS NULL AND m.state = 'active' ORDER BY m.name`,
		[]any{fmtTime(q.LoadSince), q.BusyCPUPct, q.BusyMemPct}, func(sc scanner) error {
			var f jobsdata.MachineFact
			var online int
			var seen string
			if err := sc.Scan(&f.ID, &f.Name, &online, &seen, &f.Samples, &f.BusySamples); err != nil {
				return err
			}
			f.Online, f.LastSeen = online == 1, parseTimeOpt(seen)
			out.Machines = append(out.Machines, f)
			return nil
		})
	if err != nil {
		return out, fmt.Errorf("recommend machines: %w", err)
	}

	// Waits: queued (or created) to started of the newest finished jobs of the window.
	byRepo := map[int64]*jobsdata.RepoWaitFact{}
	err = s.eachRow(ctx, `SELECT repository_id, repository, COALESCE(NULLIF(queued_at, ''), created_at), started_at FROM jobs
		WHERE state = 'done' AND completed_at >= ? AND started_at <> '' AND (queued_at <> '' OR created_at <> '')
		ORDER BY completed_at DESC LIMIT ?`, []any{fmtTime(q.WaitSince), jobsdata.WaitRowsKept}, func(sc scanner) error {
		var id int64
		var name, queued, started string
		if err := sc.Scan(&id, &name, &queued, &started); err != nil {
			return err
		}
		qt, st := parseTimeOpt(queued), parseTimeOpt(started)
		if qt.IsZero() || st.IsZero() || st.Before(qt) {
			return nil
		}
		f := byRepo[id]
		if f == nil {
			f = &jobsdata.RepoWaitFact{RepositoryID: id, Repository: name}
			byRepo[id] = f
		}
		f.Waits = append(f.Waits, st.Sub(qt).Seconds())
		return nil
	})
	if err != nil {
		return out, fmt.Errorf("recommend waits: %w", err)
	}
	for _, f := range byRepo {
		out.Waits = append(out.Waits, *f)
	}

	// Persistent idle runners made before the cutoff; their last finished job is one indexed lookup each.
	err = s.eachRow(ctx, `SELECT r.id, r.name, r.machine_id, COALESCE(m.name, ''), r.created_at,
			COALESCE((SELECT max(j.completed_at) FROM jobs j WHERE j.runner_name = r.name AND j.machine_id = r.machine_id
				AND j.state = 'done'), '')
		FROM runners r LEFT JOIN machines m ON m.id = r.machine_id
		WHERE r.kind = 'persistent' AND r.managed = 1 AND r.state = 'idle' AND r.created_at < ?
		ORDER BY r.name`, []any{fmtTime(q.RunnerIdleBefore)}, func(sc scanner) error {
		var f jobsdata.RunnerFact
		var created, last string
		if err := sc.Scan(&f.ID, &f.Name, &f.MachineID, &f.MachineName, &created, &last); err != nil {
			return err
		}
		f.Created, f.LastJob = parseTimeOpt(created), parseTimeOpt(last)
		out.Runners = append(out.Runners, f)
		return nil
	})
	if err != nil {
		return out, fmt.Errorf("recommend runners: %w", err)
	}
	return out, nil
}
