package trends

import (
	"context"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
)

var now = time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)

type src struct {
	jobs   []insights.JobFact
	oldest time.Time
	asked  insights.Window
}

func (s *src) JobsBetween(_ context.Context, w insights.Window, _ int64) ([]insights.JobFact, error) {
	s.asked = w
	var out []insights.JobFact
	for _, j := range s.jobs {
		if !j.CreatedAt.Before(w.From) && j.CreatedAt.Before(w.To) {
			out = append(out, j)
		}
	}
	return out, nil
}

type srcOldest struct{ src }

func (s *srcOldest) OldestJob(context.Context) (time.Time, error) { return s.oldest, nil }

// job ran for secs seconds and finished daysAgo days before now.
func job(id int64, repo string, daysAgo float64, secs int, result string) insights.JobFact {
	end := now.Add(-time.Duration(daysAgo * float64(24*time.Hour)))
	return insights.JobFact{ID: id, RepositoryID: int64(repo[len(repo)-1]), Repository: repo, JobIdent: repo + "/ci/build", HeadSHA: "sha" + repo,
		Result: result, CreatedAt: end.Add(-time.Duration(secs+60) * time.Second), StartedAt: end.Add(-time.Duration(secs) * time.Second), CompletedAt: end}
}

func rd(s insights.JobSource) Reader { return NewReader(s, func() time.Time { return now }) }

func TestTrendsMedianChangeAndPoints(t *testing.T) {
	s := &src{jobs: []insights.JobFact{
		job(1, "o/a", 1, 100, "success"), job(2, "o/a", 2, 200, "success"), job(3, "o/a", 3, 300, "success"), // median 200
		job(4, "o/a", 8, 100, "success"), job(5, "o/a", 9, 100, "success"), // previous median 100
		job(6, "o/a", 4, 50, "cancelled"), // never counted
		job(7, "o/b", 1, 60, "success"),   // no previous period
	}}
	rep, err := rd(s).Trends(context.Background(), 7)
	if err != nil {
		t.Fatal(err)
	}
	if len(rep.Repos) != 2 || rep.Repos[0].Repository != "o/a" {
		t.Fatalf("repos = %+v", rep.Repos)
	}
	a, b := rep.Repos[0], rep.Repos[1]
	if a.Jobs != 3 || a.MedianSeconds != 200 || a.PreviousJobs != 2 || a.PreviousSecs != 100 {
		t.Errorf("a = %+v", a)
	}
	if a.ChangePercent == nil || *a.ChangePercent != 100 {
		t.Errorf("change = %v, want +100", a.ChangePercent)
	}
	if b.ChangePercent != nil || b.MedianSeconds != 60 {
		t.Errorf("b = %+v, want no change without a previous period", b)
	}
	if len(a.Points) != Points {
		t.Fatalf("points = %d, want %d", len(a.Points), Points)
	}
	total := 0
	for _, p := range a.Points {
		total += p.Jobs
	}
	if total != 3 {
		t.Errorf("jobs across points = %d, want 3", total)
	}
	if !a.Points[0].At.Equal(now.AddDate(0, 0, -7)) {
		t.Errorf("first point at %v", a.Points[0].At)
	}
}

func TestTrendsReadsTwoPeriodsAndRejectsOtherDays(t *testing.T) {
	s := &src{}
	if _, err := rd(s).Trends(context.Background(), 14); err != nil {
		t.Fatal(err)
	}
	if !s.asked.From.Equal(now.AddDate(0, 0, -28)) || !s.asked.To.Equal(now) {
		t.Errorf("window = %v", s.asked)
	}
	for _, d := range []int{0, 3, 91} {
		if _, err := rd(s).Trends(context.Background(), d); err == nil {
			t.Errorf("days %d accepted", d)
		}
		if _, err := rd(s).FailureCauses(context.Background(), d); err == nil {
			t.Errorf("causes: days %d accepted", d)
		}
	}
	for _, d := range insights.RangeDays {
		if _, err := rd(s).Trends(context.Background(), d); err != nil {
			t.Errorf("days %d: %v", d, err)
		}
	}
}

func TestCoveredDays(t *testing.T) {
	for _, c := range []struct {
		days   int
		oldest time.Time
		want   int
	}{
		{90, now.AddDate(0, 0, -120), 90},
		{90, now.AddDate(0, 0, -40).Add(-time.Hour), 40},
		{14, now.AddDate(0, 0, -3), 3},
		{7, time.Time{}, 0},
	} {
		if got := CoveredDays(c.days, now, c.oldest); got != c.want {
			t.Errorf("CoveredDays(%d, %v) = %d, want %d", c.days, c.oldest, got, c.want)
		}
	}
	s := &srcOldest{src{oldest: now.AddDate(0, 0, -10).Add(-time.Minute)}}
	rep, err := rd(s).Trends(context.Background(), 90)
	if err != nil || rep.CoveredDays != 10 {
		t.Errorf("covered = %d, %v; want 10", rep.CoveredDays, err)
	}
	cr, err := rd(s).FailureCauses(context.Background(), 90)
	if err != nil || cr.CoveredDays != 10 || cr.Days != 90 {
		t.Errorf("causes covered = %d, %v", cr.CoveredDays, err)
	}
}

func TestClassify(t *testing.T) {
	mk := func(id int64, sha, result, wait string, started bool, doneMin int) insights.JobFact {
		j := insights.JobFact{ID: id, RepositoryID: 1, JobIdent: "ci/build", HeadSHA: sha, Result: result, WaitReason: wait,
			CompletedAt: now.Add(time.Duration(doneMin) * time.Minute)}
		if started {
			j.StartedAt = j.CompletedAt.Add(-time.Minute)
		}
		return j
	}
	jobs := []insights.JobFact{
		mk(1, "a", "cancelled", "", true, 0),
		mk(2, "b", "lost", "", false, 0),
		mk(3, "c", "timed_out", "", false, 0), // never started: runner
		mk(4, "d", "timed_out", "", true, 0),  // started: code
		mk(5, "e", "failure", "runner offline", false, 0),
		mk(6, "f", "failure", "", true, 0), // fails, passes on rerun: flaky
		mk(7, "f", "success", "", true, 5),
		mk(8, "g", "failure", "", true, 0),  // fails, no rerun: code
		mk(9, "h", "success", "", true, -5), // passed before the failure: not a rerun
		mk(10, "h", "failure", "", true, 0),
		mk(11, "i", "success", "", true, 0),
	}
	want := map[int64]string{1: CauseCancelled, 2: CauseRunner, 3: CauseRunner, 4: CauseCode, 5: CauseRunner, 6: CauseFlaky, 8: CauseCode, 10: CauseCode}
	got := map[int64]string{}
	for _, c := range Classify(jobs) {
		got[c.Job.ID] = c.Cause
	}
	if len(got) != len(want) {
		t.Fatalf("classified %v", got)
	}
	for id, w := range want {
		if got[id] != w {
			t.Errorf("job %d = %q, want %q", id, got[id], w)
		}
	}
}

func TestFailureCausesCountsAndFlakyInTrends(t *testing.T) {
	a := job(1, "o/a", 2, 100, "failure")
	rerun := job(2, "o/a", 1.9, 100, "success")
	rerun.HeadSHA = a.HeadSHA
	s := &src{jobs: []insights.JobFact{a, rerun, job(3, "o/b", 3, 30, "cancelled"), job(4, "o/c", 3, 30, "lost"),
		func() insights.JobFact { j := job(5, "o/d", 4, 30, "failure"); j.JobIdent = "ci/x"; return j }()}}
	cr, err := rd(s).FailureCauses(context.Background(), 7)
	if err != nil {
		t.Fatal(err)
	}
	if cr.Total != 4 || cr.Counts[CauseFlaky] != 1 || cr.Counts[CauseCancelled] != 1 || cr.Counts[CauseRunner] != 1 || cr.Counts[CauseCode] != 1 {
		t.Errorf("causes = %+v", cr)
	}
	tr, err := rd(s).Trends(context.Background(), 7)
	if err != nil {
		t.Fatal(err)
	}
	for _, r := range tr.Repos {
		if r.Repository == "o/a" && r.Flaky != 1 {
			t.Errorf("o/a flaky = %d, want 1", r.Flaky)
		}
		if r.Repository != "o/a" && r.Flaky != 0 {
			t.Errorf("%s flaky = %d", r.Repository, r.Flaky)
		}
	}
	empty, err := rd(&src{}).FailureCauses(context.Background(), 1)
	if err != nil || empty.Total != 0 || len(empty.Counts) != 4 {
		t.Errorf("empty = %+v, %v", empty, err)
	}
}
