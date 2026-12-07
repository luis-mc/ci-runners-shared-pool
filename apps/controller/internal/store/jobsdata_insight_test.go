package store

import (
	"context"
	"fmt"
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

func TestListRunsFiltersByTextWorkflowAndActor(t *testing.T) {
	s := jobsDB(t)
	ctx := context.Background()
	now := at(0)
	mk := func(id int64, repo int64, name, workflowName, branch string, m jobsdata.RunMeta) {
		r := mkRun(repo, name, id, now.Add(-time.Duration(id)*time.Minute), jobsdata.Success)
		r.WorkflowName, r.Branch = workflowName, branch
		must(t, s.UpsertRun(ctx, r))
		must(t, s.SetRunMeta(ctx, repo, id, m))
	}
	mk(1, 1, "o/api", "CI", "main", jobsdata.RunMeta{Title: "Fix the cache 100% bug", Actor: "Ana"})
	mk(2, 1, "o/api", "Release", "v1", jobsdata.RunMeta{Title: "Tag v1", Actor: "bob"})
	mk(3, 2, "o/web", "CI", "feature-x", jobsdata.RunMeta{Title: "Update docs", Actor: "ana", PullRequestTitle: "Docs refresh"})
	ids := func(f jobsdata.RunFilter) []int64 {
		t.Helper()
		rows, total, err := s.ListRuns(ctx, f)
		must(t, err)
		var out []int64
		for _, r := range rows {
			out = append(out, r.RunID)
		}
		if total != len(out) {
			t.Fatalf("total %d but %d rows", total, len(out))
		}
		return out
	}
	eq := func(got []int64, want ...int64) {
		t.Helper()
		if fmt.Sprint(got) != fmt.Sprint(want) {
			t.Fatalf("got %v, want %v", got, want)
		}
	}
	eq(ids(jobsdata.RunFilter{FilterMeta: jobsdata.FilterMeta{Actor: "ANA"}}), 1, 3)
	eq(ids(jobsdata.RunFilter{FilterMeta: jobsdata.FilterMeta{WorkflowName: "ci"}}), 1, 3)
	eq(ids(jobsdata.RunFilter{FilterMeta: jobsdata.FilterMeta{WorkflowName: "release", Actor: "bob"}}), 2)
	eq(ids(jobsdata.RunFilter{FilterMeta: jobsdata.FilterMeta{Q: "docs"}}), 3)
	eq(ids(jobsdata.RunFilter{FilterMeta: jobsdata.FilterMeta{Q: "refresh ANA"}}), 3)
	eq(ids(jobsdata.RunFilter{FilterMeta: jobsdata.FilterMeta{Q: "o/api release"}}), 2)
	eq(ids(jobsdata.RunFilter{FilterMeta: jobsdata.FilterMeta{Q: "100%"}}), 1)
	eq(ids(jobsdata.RunFilter{FilterMeta: jobsdata.FilterMeta{Q: "%"}}), 1)
	eq(ids(jobsdata.RunFilter{FilterMeta: jobsdata.FilterMeta{Q: "no such thing"}}))
	eq(ids(jobsdata.RunFilter{RepositoryID: 2, FilterMeta: jobsdata.FilterMeta{Q: "ci"}}), 3)
	// A filter and paging together: the page is cut after the filter.
	rows, total, err := s.ListRuns(ctx, jobsdata.RunFilter{FilterMeta: jobsdata.FilterMeta{Actor: "ana"}, Limit: 1})
	must(t, err)
	if total != 2 || len(rows) != 2 {
		t.Fatalf("limit+1 rows %d total %d", len(rows), total)
	}
}

func TestRunTextFiltersUseIndexes(t *testing.T) {
	s := jobsDB(t)
	cases := map[string]jobsdata.FilterMeta{
		"workflow_name": {WorkflowName: "ci"},
		"run_meta":      {Actor: "ana"},
	}
	for want, m := range cases {
		cs := runMetaConds(m)
		var plan string
		err := s.eachRow(context.Background(), "EXPLAIN QUERY PLAN SELECT 1 FROM runs r WHERE "+cs[0].sql, cs[0].args, func(sc scanner) error {
			var id, parent, unused int
			var detail string
			if err := sc.Scan(&id, &parent, &unused, &detail); err != nil {
				return err
			}
			plan += detail + "; "
			return nil
		})
		must(t, err)
		if !strings.Contains(plan, "INDEX") && !strings.Contains(plan, "PRIMARY KEY") {
			t.Errorf("%s filter: no index in plan %s", want, plan)
		}
	}
}

func TestJobUsageRoundTripAndMerge(t *testing.T) {
	s := jobsDB(t)
	ctx := context.Background()
	must(t, s.UpsertJob(ctx, mkJob(7, "build", jobsdata.Done, jobsdata.Success, at(0), 1, 10)))
	if _, found, err := s.GetJobUsage(ctx, 7); err != nil || found {
		t.Fatalf("a job with nothing recorded: found=%v err=%v", found, err)
	}
	cpu := 55.0
	first := time.Date(2026, 11, 10, 8, 0, 3, 0, time.UTC)
	must(t, s.SetJobUsage(ctx, 7, jobsdata.JobUsage{Load: &jobsdata.LoadAtStart{CPUPct: &cpu, At: first}}))
	u, found, err := s.GetJobUsage(ctx, 7)
	must(t, err)
	if !found || u.Load == nil || *u.Load.CPUPct != 55 || u.Load.MemoryPct != nil || !u.Load.At.Equal(first) || u.DiskWrittenBytes != nil {
		t.Fatalf("load only: %+v %+v", u, u.Load)
	}
	// The disk arrives later and keeps the load; a second load (a retried slot) does not replace the first.
	disk := int64(4096)
	must(t, s.SetJobUsage(ctx, 7, jobsdata.JobUsage{DiskWrittenBytes: &disk}))
	other := 99.0
	must(t, s.SetJobUsage(ctx, 7, jobsdata.JobUsage{Load: &jobsdata.LoadAtStart{CPUPct: &other, At: first.Add(time.Minute)}}))
	u, _, err = s.GetJobUsage(ctx, 7)
	must(t, err)
	if u.DiskWrittenBytes == nil || *u.DiskWrittenBytes != 4096 || *u.Load.CPUPct != 55 {
		t.Fatalf("merged: %+v %+v", u, u.Load)
	}
	// A job that is pruned takes its usage row with it.
	must(t, s.SetJobUsage(ctx, 8, jobsdata.JobUsage{DiskWrittenBytes: &disk}))
	tx, err := s.db.BeginTx(ctx, nil)
	must(t, err)
	must(t, pruneP5(ctx, tx))
	must(t, tx.Commit())
	if _, found, _ := s.GetJobUsage(ctx, 8); found {
		t.Fatal("the usage of a job that is gone must be pruned")
	}
	if _, found, _ := s.GetJobUsage(ctx, 7); !found {
		t.Fatal("the usage of a live job must stay")
	}
}
