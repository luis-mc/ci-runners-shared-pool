package store

import (
	"context"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

func seedP5(t *testing.T, s *JobsStore) {
	t.Helper()
	ctx := context.Background()
	must(t, s.UpsertRun(ctx, jobsdata.Run{RepositoryID: 1, Repository: "o/r", RunID: 100, Attempt: 1, Branch: "OPS34-x", CreatedAt: at(0)}))
	a := mkJob(1, "build", jobsdata.Done, jobsdata.Failure, at(0), 5, 60)
	a.Labels = []string{"self-hosted", "crsp-medium"}
	b := mkJob(2, "test (ubuntu)", jobsdata.Done, jobsdata.Success, at(1), 5, 30)
	b.Labels = []string{"ubuntu-latest"}
	c := mkJob(3, "lint", jobsdata.Running, "", at(2), 5, 0)
	for _, j := range []jobsdata.Job{a, b, c} {
		must(t, s.UpsertJob(ctx, j))
	}
}

func TestRunMetaAndProgressShowOnJobsAndRuns(t *testing.T) {
	s := jobsDB(t)
	ctx := context.Background()
	seedP5(t, s)
	must(t, s.SetRunMeta(ctx, 1, 100, jobsdata.RunMeta{Title: "Add import dates (#412)", Actor: "luis", PullRequestTitle: "Add import dates"}))
	// a later event with empty fields keeps what is stored
	must(t, s.SetRunMeta(ctx, 1, 100, jobsdata.RunMeta{Actor: "luis", RunNumber: 777}))
	must(t, s.SetRunMeta(ctx, 1, 100, jobsdata.RunMeta{Actor: "luis"})) // 0 keeps the stored run number
	t0 := at(0)
	must(t, s.ReplaceSteps(ctx, 1, []jobsdata.Step{
		{JobID: 1, Number: 1, Name: "Set up job", State: "done", Result: "success"},
		{JobID: 1, Number: 2, Name: "Unit tests", State: "done", Result: "failure", StartedAt: t0, CompletedAt: t0.Add(72 * time.Second)},
		{JobID: 1, Number: 3, Name: "Upload", State: "skipped"},
	}))
	must(t, s.ReplaceSteps(ctx, 3, []jobsdata.Step{
		{JobID: 3, Number: 1, Name: "Set up job", State: "done", Result: "success"},
		{JobID: 3, Number: 2, Name: "Lint", State: "running"},
		{JobID: 3, Number: 3, Name: "Post", State: "queued"},
	}))

	d, ok, err := s.GetJob(ctx, 1)
	must(t, err)
	if !ok || d.RunTitle != "Add import dates (#412)" || d.Actor != "luis" || d.PullRequestTitle != "Add import dates" {
		t.Fatalf("run words on a job: %+v", d.Job)
	}
	if d.StepsTotal != 3 || d.FailedStep == nil || d.FailedStep.Number != 2 || d.FailedStep.Name != "Unit tests" || d.FailedStep.Seconds != 72 {
		t.Fatalf("failed step: total %d, %+v", d.StepsTotal, d.FailedStep)
	}
	if d.StepCurrent != nil {
		t.Fatalf("a done job has no current step: %+v", d.StepCurrent)
	}

	rows, _, err := s.ListJobs(ctx, jobsdata.JobFilter{State: jobsdata.Running})
	must(t, err)
	if len(rows) != 1 || rows[0].StepCurrent == nil || rows[0].StepCurrent.Number != 2 || rows[0].StepCurrent.Name != "Lint" || rows[0].StepsTotal != 3 {
		t.Fatalf("running job step: %+v", rows)
	}

	run, ok, err := s.GetRun(ctx, 100, 0)
	must(t, err)
	if !ok || run.Title != "Add import dates (#412)" || run.Actor != "luis" || run.RunNumber != 777 || run.Jobs[0].RunTitle == "" {
		t.Fatalf("run words: %+v", run.Run)
	}
	list, _, err := s.ListRuns(ctx, jobsdata.RunFilter{})
	must(t, err)
	if len(list) != 1 || list[0].Title == "" || list[0].Actor != "luis" || list[0].RunNumber != 777 {
		t.Fatalf("run list words: %+v", list)
	}
	must(t, s.SetRunMeta(ctx, 1, 100, jobsdata.RunMeta{RunNumber: 778}))
	run, _, err = s.GetRun(ctx, 100, 0)
	must(t, err)
	if run.RunNumber != 778 || run.Title != "Add import dates (#412)" {
		t.Fatalf("a new run number replaces the old one and keeps the title: %+v", run.Run)
	}
}

func TestOldRowsShowTheFieldsEmpty(t *testing.T) {
	s := jobsDB(t)
	seedP5(t, s)
	d, ok, err := s.GetJob(context.Background(), 2)
	must(t, err)
	if !ok || d.RunTitle != "" || d.Actor != "" || d.StepsTotal != 0 || d.FailedStep != nil || d.StepCurrent != nil {
		t.Fatalf("nothing is backfilled: %+v", d.Job)
	}
}

func TestListJobsSearchAndLabel(t *testing.T) {
	s := jobsDB(t)
	ctx := context.Background()
	seedP5(t, s)
	must(t, s.SetRunMeta(ctx, 1, 100, jobsdata.RunMeta{Title: "Fix the importer", Actor: "Maria"}))
	count := func(f jobsdata.JobFilter) int {
		t.Helper()
		_, total, err := s.ListJobs(ctx, f)
		must(t, err)
		return total
	}
	cases := []struct {
		name string
		f    jobsdata.JobFilter
		want int
	}{
		{"all", jobsdata.JobFilter{}, 3},
		{"job name word", jobsdata.JobFilter{Query: "lint"}, 1},
		{"case blind", jobsdata.JobFilter{Query: "BUILD"}, 1},
		{"branch word", jobsdata.JobFilter{Query: "ops34"}, 3},
		{"run title word", jobsdata.JobFilter{Query: "importer"}, 3},
		{"actor word", jobsdata.JobFilter{Query: "maria"}, 3},
		{"two words both must match", jobsdata.JobFilter{Query: "importer lint"}, 1},
		{"no match", jobsdata.JobFilter{Query: "nothing-here"}, 0},
		{"prefix job", jobsdata.JobFilter{Query: "job:test"}, 1},
		{"prefix repo", jobsdata.JobFilter{Query: "repo:o/r"}, 3},
		{"prefix repo miss", jobsdata.JobFilter{Query: "repo:x/y"}, 0},
		{"prefix result", jobsdata.JobFilter{Query: "result:failure"}, 1},
		{"prefix actor", jobsdata.JobFilter{Query: "actor:maria"}, 3},
		{"prefix label", jobsdata.JobFilter{Query: "label:crsp-medium"}, 1},
		{"label filter", jobsdata.JobFilter{Label: "ubuntu-latest"}, 1},
		{"label is whole", jobsdata.JobFilter{Label: "crsp"}, 0},
		{"label and text", jobsdata.JobFilter{Label: "self-hosted", Query: "build"}, 1},
		{"percent is plain text", jobsdata.JobFilter{Query: "%"}, 0},
		{"underscore is plain text", jobsdata.JobFilter{Query: "_"}, 0},
	}
	for _, c := range cases {
		if got := count(c.f); got != c.want {
			t.Errorf("%s: got %d, want %d", c.name, got, c.want)
		}
	}
}

func TestGroupsByResultAndDay(t *testing.T) {
	s := jobsDB(t)
	ctx := context.Background()
	now := time.Now().UTC()
	for i, j := range []jobsdata.Job{
		mkJob(1, "a", jobsdata.Done, jobsdata.Success, now.Add(-2*time.Hour), 5, 60),
		mkJob(2, "b", jobsdata.Done, jobsdata.Failure, now.Add(-90*time.Minute), 5, 30),
		mkJob(3, "c", jobsdata.Done, jobsdata.Failure, now.Add(-80*time.Minute), 5, 30),
	} {
		j.ID = int64(i + 1)
		must(t, s.UpsertJob(ctx, j))
	}
	by, err := s.Groups(ctx, jobsdata.ByResult)
	must(t, err)
	got := map[string]int{}
	for _, g := range by {
		got[g.Name] = g.Done
		if g.Filter != "result="+g.Name {
			t.Errorf("filter %q", g.Filter)
		}
	}
	if got["failure"] != 2 || got["success"] != 1 {
		t.Fatalf("by result: %v", got)
	}
	days, err := s.Groups(ctx, jobsdata.ByDay)
	must(t, err)
	total := 0
	for _, g := range days {
		total += g.Done
		if len(g.Name) != 10 || g.Filter == "" {
			t.Errorf("day group: %+v", g)
		}
	}
	if total != 3 {
		t.Fatalf("by day total %d: %+v", total, days)
	}
}

func TestPruneDropsOrphanProgressAndMeta(t *testing.T) {
	s := jobsDB(t)
	ctx := context.Background()
	must(t, s.UpsertRun(ctx, jobsdata.Run{RepositoryID: 1, Repository: "o/r", RunID: 100, Attempt: 1, CreatedAt: at(0)}))
	must(t, s.UpsertJob(ctx, mkJob(1, "build", jobsdata.Done, jobsdata.Success, at(0), 5, 60)))
	must(t, s.SetRunMeta(ctx, 1, 100, jobsdata.RunMeta{Title: "x"}))
	must(t, s.ReplaceSteps(ctx, 1, []jobsdata.Step{{JobID: 1, Number: 1, Name: "a", State: "done"}}))
	_, err := s.Prune(ctx, time.Date(2030, 1, 1, 0, 0, 0, 0, time.UTC), jobsdata.DefaultRetention)
	must(t, err)
	for _, q := range []string{`SELECT count(*) FROM run_meta`, `SELECT count(*) FROM job_progress`} {
		var n int
		must(t, s.rdb.QueryRowContext(ctx, q).Scan(&n))
		if n != 0 {
			t.Errorf("%s = %d after prune", q, n)
		}
	}
}
