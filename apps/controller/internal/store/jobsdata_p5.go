package store

import (
	"context"
	"database/sql"
	"fmt"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store/sqlcgen"
)

// Port P5: a run's own words (run_meta), a job's step progress (job_progress), the History search and the
// by=result|day groupings. Beside the main Jobs store files so the generated queries stay untouched.

var _ jobsdata.RunMetaWriter = (*JobsStore)(nil)

// SetRunMeta stores the title, actor, pull request title and run number of a run. A field left empty keeps its stored value.
func (s *JobsStore) SetRunMeta(ctx context.Context, repositoryID, runID int64, m jobsdata.RunMeta) error {
	if repositoryID == 0 || runID == 0 || m == (jobsdata.RunMeta{}) {
		return nil
	}
	return s.inTx(ctx, func(ctx context.Context, tx *sql.Tx, _ *sqlcgen.Queries) error {
		_, err := tx.ExecContext(ctx, `INSERT INTO run_meta (repository_id, run_id, title, actor, pull_request_title, run_number, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT (repository_id, run_id) DO UPDATE SET
				title = CASE WHEN excluded.title <> '' THEN excluded.title ELSE run_meta.title END,
				actor = CASE WHEN excluded.actor <> '' THEN excluded.actor ELSE run_meta.actor END,
				pull_request_title = CASE WHEN excluded.pull_request_title <> '' THEN excluded.pull_request_title ELSE run_meta.pull_request_title END,
				run_number = CASE WHEN excluded.run_number <> 0 THEN excluded.run_number ELSE run_meta.run_number END,
				updated_at = excluded.updated_at`,
			repositoryID, runID, m.Title, m.Actor, m.PullRequestTitle, m.RunNumber, fmtTime(time.Now()))
		if err != nil {
			return fmt.Errorf("set run meta: %w", err)
		}
		return nil
	})
}

// saveProgress writes the step summary of a job from its steps: how many, the running one (else the first one not
// started) and the failed one.
func saveProgress(ctx context.Context, tx *sql.Tx, jobID int64, steps []jobsdata.Step) error {
	if len(steps) == 0 {
		_, err := tx.ExecContext(ctx, `DELETE FROM job_progress WHERE job_id = ?`, jobID)
		return err
	}
	var cur, failed *jobsdata.Step
	for i := range steps {
		st := &steps[i]
		if failed == nil && st.Result == "failure" {
			failed = st
		}
		if cur == nil && st.State == "running" {
			cur = st
		}
	}
	if cur == nil {
		for i := range steps {
			if steps[i].State == "queued" {
				cur = &steps[i]
				break
			}
		}
	}
	var curN, failN, failS int
	var curName, failName string
	if cur != nil {
		curN, curName = cur.Number, cur.Name
	}
	if failed != nil {
		failN, failName = failed.Number, failed.Name
		if !failed.StartedAt.IsZero() && failed.CompletedAt.After(failed.StartedAt) {
			failS = int(failed.CompletedAt.Sub(failed.StartedAt).Seconds())
		}
	}
	_, err := tx.ExecContext(ctx, `INSERT INTO job_progress (job_id, steps_total, current_number, current_name, failed_number, failed_name, failed_seconds)
		VALUES (?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT (job_id) DO UPDATE SET steps_total = excluded.steps_total, current_number = excluded.current_number,
			current_name = excluded.current_name, failed_number = excluded.failed_number, failed_name = excluded.failed_name,
			failed_seconds = excluded.failed_seconds`, jobID, len(steps), curN, curName, failN, failName, failS)
	return err
}

// pruneP5 drops the progress, usage and meta rows whose job or run is gone.
func pruneP5(ctx context.Context, tx *sql.Tx) error {
	if _, err := tx.ExecContext(ctx, `DELETE FROM job_progress WHERE job_id NOT IN (SELECT id FROM jobs)`); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM job_usage WHERE job_id NOT IN (SELECT id FROM jobs)`); err != nil {
		return err
	}
	_, err := tx.ExecContext(ctx, `DELETE FROM run_meta WHERE NOT EXISTS
		(SELECT 1 FROM runs r WHERE r.repository_id = run_meta.repository_id AND r.run_id = run_meta.run_id)`)
	return err
}

const inChunk = 400

func placeholders(n int) string { return strings.TrimSuffix(strings.Repeat("?,", n), ",") }

// decorateJobs fills the run words and the step progress of jobs in place, in one query per 400 rows.
func (s *JobsStore) decorateJobs(ctx context.Context, jobs []jobsdata.Job) error {
	if len(jobs) == 0 {
		return nil
	}
	byID := make(map[int64][]int, len(jobs))
	for i, j := range jobs {
		byID[j.ID] = append(byID[j.ID], i)
	}
	ids := make([]int64, 0, len(byID))
	for id := range byID {
		ids = append(ids, id)
	}
	for start := 0; start < len(ids); start += inChunk {
		part := ids[start:min(start+inChunk, len(ids))]
		args := make([]any, len(part))
		for i, id := range part {
			args[i] = id
		}
		if err := s.decorateChunk(ctx, jobs, byID, args); err != nil {
			return err
		}
	}
	return nil
}

// decorateChunk reads the progress and run words of up to inChunk jobs.
func (s *JobsStore) decorateChunk(ctx context.Context, jobs []jobsdata.Job, byID map[int64][]int, args []any) error {
	rows, err := s.rdb.QueryContext(ctx, `SELECT j.id, COALESCE(p.steps_total, 0), COALESCE(p.current_number, 0), COALESCE(p.current_name, ''),
		COALESCE(p.failed_number, 0), COALESCE(p.failed_name, ''), COALESCE(p.failed_seconds, 0),
		COALESCE(m.title, ''), COALESCE(m.actor, ''), COALESCE(m.pull_request_title, ''), COALESCE(m.run_number, 0)
		FROM jobs j LEFT JOIN job_progress p ON p.job_id = j.id
		LEFT JOIN run_meta m ON m.repository_id = j.repository_id AND m.run_id = j.run_id
		WHERE j.id IN (`+placeholders(len(args))+`)`, args...)
	if err != nil {
		return fmt.Errorf("job progress: %w", err)
	}
	defer func() { _ = rows.Close() }()
	for rows.Next() {
		var id int64
		var total, cn, fn, fs, num int
		var cname, fname, title, actor, prTitle string
		if err := rows.Scan(&id, &total, &cn, &cname, &fn, &fname, &fs, &title, &actor, &prTitle, &num); err != nil {
			return fmt.Errorf("job progress: %w", err)
		}
		for _, i := range byID[id] {
			jobs[i].StepsTotal = total
			if cn > 0 && jobs[i].State != jobsdata.Done {
				jobs[i].StepCurrent = &jobsdata.StepRef{Number: cn, Name: cname}
			}
			if fn > 0 {
				jobs[i].FailedStep = &jobsdata.StepRef{Number: fn, Name: fname, Seconds: fs}
			}
			jobs[i].RunTitle, jobs[i].Actor, jobs[i].PullRequestTitle, jobs[i].RunNumber = title, actor, prTitle, num
		}
	}
	if err := rows.Err(); err != nil {
		return fmt.Errorf("job progress: %w", err)
	}
	return nil
}

type metaKey struct{ repo, run int64 }

func (s *JobsStore) runMetas(ctx context.Context, runIDs map[int64]bool) (map[metaKey]jobsdata.RunMeta, error) {
	out := map[metaKey]jobsdata.RunMeta{}
	ids := make([]any, 0, len(runIDs))
	for id := range runIDs {
		ids = append(ids, id)
	}
	for start := 0; start < len(ids); start += inChunk {
		if err := s.readMetas(ctx, ids[start:min(start+inChunk, len(ids))], out); err != nil {
			return nil, err
		}
	}
	return out, nil
}

func (s *JobsStore) readMetas(ctx context.Context, part []any, out map[metaKey]jobsdata.RunMeta) error {
	rows, err := s.rdb.QueryContext(ctx, `SELECT repository_id, run_id, title, actor, pull_request_title, run_number FROM run_meta
		WHERE run_id IN (`+placeholders(len(part))+`)`, part...)
	if err != nil {
		return fmt.Errorf("run meta: %w", err)
	}
	defer func() { _ = rows.Close() }()
	for rows.Next() {
		var k metaKey
		var m jobsdata.RunMeta
		if err := rows.Scan(&k.repo, &k.run, &m.Title, &m.Actor, &m.PullRequestTitle, &m.RunNumber); err != nil {
			return fmt.Errorf("run meta: %w", err)
		}
		out[k] = m
	}
	if err := rows.Err(); err != nil {
		return fmt.Errorf("run meta: %w", err)
	}
	return nil
}

// decorateRuns fills Title, Actor, PullRequestTitle and RunNumber of run rows in place.
func (s *JobsStore) decorateRuns(ctx context.Context, runs []*jobsdata.Run) error {
	if len(runs) == 0 {
		return nil
	}
	ids := map[int64]bool{}
	for _, r := range runs {
		ids[r.RunID] = true
	}
	metas, err := s.runMetas(ctx, ids)
	if err != nil {
		return err
	}
	for _, r := range runs {
		if m, ok := metas[metaKey{r.RepositoryID, r.RunID}]; ok {
			r.Title, r.Actor, r.PullRequestTitle, r.RunNumber = m.Title, m.Actor, m.PullRequestTitle, m.RunNumber
		}
	}
	return nil
}

// searchWhere turns the History query and the label into conditions on the jobs table (alias none). Words without a
// prefix must each appear in the repository, workflow, job name, branch, run title or actor. Terms with a prefix
// (repo:, job:, branch:, machine:, result:, label:, actor:) match their own column only; every term must match.
func searchWhere(q, label string) (conds []string, args []any) {
	like := func(col, v string) (string, any) {
		esc := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(strings.ToLower(v))
		return `lower(` + col + `) LIKE ? ESCAPE '\'`, "%" + esc + "%"
	}
	metaCol := func(col string) string {
		return `(SELECT m.` + col + ` FROM run_meta m WHERE m.repository_id = jobs.repository_id AND m.run_id = jobs.run_id)`
	}
	if label != "" {
		conds = append(conds, `EXISTS (SELECT 1 FROM json_each(jobs.labels) WHERE lower(value) = ?)`)
		args = append(args, strings.ToLower(label))
	}
	for _, term := range strings.Fields(q) {
		prefix, val, ok := strings.Cut(term, ":")
		if !ok || val == "" {
			val, prefix = term, ""
		}
		var col string
		switch strings.ToLower(prefix) {
		case "repo", "repository":
			col = "jobs.repository"
		case "job":
			col = "jobs.name"
		case "branch":
			col = "jobs.branch"
		case "machine":
			col = "jobs.machine_name"
		case "actor", "by":
			col = metaCol("actor")
		case "result":
			c, a := "jobs.result = ?", strings.ToLower(val)
			conds, args = append(conds, c), append(args, a)
			continue
		case "label":
			conds = append(conds, `EXISTS (SELECT 1 FROM json_each(jobs.labels) WHERE lower(value) = ?)`)
			args = append(args, strings.ToLower(val))
			continue
		case "":
			var parts []string
			for _, c := range []string{"jobs.repository", "jobs.workflow", "jobs.name", "jobs.branch", metaCol("title"), metaCol("actor"), metaCol("pull_request_title")} {
				cond, a := like(c, val)
				parts = append(parts, cond)
				args = append(args, a)
			}
			conds = append(conds, "("+strings.Join(parts, " OR ")+")")
			continue
		default: // an unknown prefix is plain text, colon included
			cond, a := like("jobs.repository || ' ' || jobs.name || ' ' || jobs.branch", term)
			conds, args = append(conds, cond), append(args, a)
			continue
		}
		cond, a := like(col, val)
		conds, args = append(conds, cond), append(args, a)
	}
	return conds, args
}

// groupKeysP5 gives the key columns of the two port groupings.
func groupKeysP5(by jobsdata.GroupBy) (k1, k2 string, ok bool) {
	switch by {
	case jobsdata.ByResult:
		return "result", "''", true
	case jobsdata.ByDay:
		return "substr(created_at, 1, 10)", "''", true
	}
	return "", "", false
}

func by2filterP5(by jobsdata.GroupBy, k1 string) string {
	if by == jobsdata.ByResult {
		return "result=" + k1
	}
	day, err := time.Parse("2006-01-02", k1)
	if err != nil {
		return "from=" + k1
	}
	return "from=" + day.Format("2006-01-02T00:00:00Z") + "&to=" + day.Format("2006-01-02T23:59:59Z")
}
