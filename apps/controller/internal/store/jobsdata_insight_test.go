package store

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

func mkRun(repo int64, name string, id int64, created time.Time, conclusion jobsdata.Result) jobsdata.Run {
	r := jobsdata.Run{RepositoryID: repo, Repository: name, RunID: id, Attempt: 1, Workflow: ".github/workflows/ci.yml", WorkflowName: "CI",
		Branch: "main", CreatedAt: created, Conclusion: conclusion}
	if conclusion != "" {
		r.CompletedAt = created.Add(time.Minute)
	}
	return r
}

func TestRepositoryActivityCountsAndStrip(t *testing.T) {
	s := jobsDB(t)
	ctx := context.Background()
	now := at(600)
	// Repository 1: 12 finished runs (alternating), one run with a running and a queued job, one waiting run.
	for i := int64(1); i <= 12; i++ {
		res := jobsdata.Success
		if i%2 == 0 {
			res = jobsdata.Failure
		}
		must(t, s.UpsertRun(ctx, mkRun(1, "o/a", i, now.Add(-time.Duration(100-i)*time.Hour), res)))
	}
	must(t, s.UpsertRun(ctx, mkRun(1, "o/a", 50, now.Add(-time.Hour), "")))
	must(t, s.UpsertRun(ctx, mkRun(1, "o/a", 51, now.Add(-time.Minute), "")))
	jobs := []jobsdata.Job{
		mkJob(1, "build", jobsdata.Running, "", now.Add(-time.Hour), 5, 0),
		mkJob(2, "test", jobsdata.Queued, "", now.Add(-time.Hour), 0, 0),
		mkJob(3, "lint", jobsdata.Done, jobsdata.Failure, now.Add(-2*time.Hour), 1, 30),
		mkJob(4, "lint2", jobsdata.Done, jobsdata.Success, now.Add(-2*time.Hour), 1, 30),
		mkJob(5, "old", jobsdata.Done, jobsdata.Failure, now.Add(-72*time.Hour), 1, 30),
		mkJob(6, "wait", jobsdata.Queued, "", now.Add(-time.Minute), 0, 0),
	}
	for _, j := range jobs {
		j.RunID = 50
		if j.ID == 6 {
			j.RunID = 51
		}
		if j.ID == 3 || j.ID == 4 || j.ID == 5 {
			j.RunID = 1
		}
		must(t, s.UpsertJob(ctx, j))
	}
	// Repository 2 has one finished run and nothing open.
	must(t, s.UpsertRun(ctx, mkRun(2, "o/b", 70, now.Add(-time.Hour), jobsdata.Success)))

	rows, total, err := s.RepositoryActivity(ctx, now.Add(-24*time.Hour), 0, 0)
	must(t, err)
	if total != 2 || len(rows) != 2 || rows[0].RepositoryID != 1 {
		t.Fatalf("rows %+v total %d", rows, total)
	}
	a := rows[0]
	if a.RunsActive != 1 || a.RunsWaiting != 1 || a.JobsRunning != 1 || a.JobsWaiting != 2 {
		t.Fatalf("open counts %+v", a)
	}
	if a.JobsFinished != 2 || a.JobsFailed != 1 {
		t.Fatalf("finished in window %d failed %d (the 72 hour old job must not count)", a.JobsFinished, a.JobsFailed)
	}
	if len(a.Last) != jobsdata.LastRunsKept || a.Last[0].RunID != 12 || a.Last[0].Result != jobsdata.Failure || a.Last[9].RunID != 3 {
		t.Fatalf("strip %+v", a.Last)
	}
	if rows[1].Repository != "o/b" || len(rows[1].Last) != 1 || rows[1].JobsRunning != 0 {
		t.Fatalf("idle repository %+v", rows[1])
	}

	// limit trims but total stays; repositoryID narrows.
	rows, total, err = s.RepositoryActivity(ctx, now.Add(-24*time.Hour), 0, 1)
	must(t, err)
	if len(rows) != 1 || total != 2 {
		t.Fatalf("limit: %d rows total %d", len(rows), total)
	}
	rows, total, err = s.RepositoryActivity(ctx, now.Add(-24*time.Hour), 2, 0)
	must(t, err)
	if len(rows) != 1 || total != 1 || rows[0].RepositoryID != 2 {
		t.Fatalf("by repository: %+v %d", rows, total)
	}
}

func TestRepositoryActivityEmpty(t *testing.T) {
	rows, total, err := jobsDB(t).RepositoryActivity(context.Background(), at(0), 0, 10)
	must(t, err)
	if len(rows) != 0 || total != 0 {
		t.Fatalf("%v %d", rows, total)
	}
}

func TestRepositoryActivityUsesIndexes(t *testing.T) {
	s := jobsDB(t)
	for _, q := range []string{
		`SELECT run_id FROM runs WHERE repository_id = 1 AND conclusion <> '' ORDER BY created_at DESC, run_id DESC, run_attempt DESC LIMIT 10`,
		`SELECT count(*) FROM jobs WHERE state = 'done' AND completed_at >= 'x' GROUP BY repository_id`,
		`SELECT count(*) FROM jobs WHERE state IN ('queued', 'running') GROUP BY repository_id, run_id, run_attempt`,
	} {
		var plan string
		err := s.eachRow(context.Background(), "EXPLAIN QUERY PLAN "+q, nil, func(sc scanner) error {
			var id, parent, unused int
			var detail string
			if err := sc.Scan(&id, &parent, &unused, &detail); err != nil {
				return err
			}
			plan += detail + "; "
			return nil
		})
		must(t, err)
		if !strings.Contains(plan, "INDEX") {
			t.Errorf("no index for %q: %s", q, plan)
		}
	}
}
