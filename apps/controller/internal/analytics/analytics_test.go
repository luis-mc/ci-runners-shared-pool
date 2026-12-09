package analytics

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
)

var t0 = time.Date(2026, 12, 8, 12, 0, 0, 0, time.UTC)

type fakeFindings struct {
	insights.FindingStore
	open, hidden []insights.StoredFinding
}

func (f fakeFindings) List(_ context.Context, fl insights.Filter) ([]insights.StoredFinding, int, string, error) {
	if fl.Hidden {
		return f.hidden, len(f.hidden), "", nil
	}
	return f.open, len(f.open), "", nil
}

type fakeState struct{ m map[string]Stored }

func (f *fakeState) Get(_ context.Context, id string) (Stored, bool, error) {
	s, ok := f.m[id]
	return s, ok, nil
}
func (f *fakeState) All(context.Context) (map[string]Stored, error) { return f.m, nil }
func (f *fakeState) Put(_ context.Context, s Stored, _ time.Time) error {
	f.m[s.ID] = s
	return nil
}
func (f *fakeState) Delete(_ context.Context, id string) error { delete(f.m, id); return nil }

type fakeJobs struct{ jobs []insights.JobFact }

func (f fakeJobs) JobsBetween(context.Context, insights.Window, int64) ([]insights.JobFact, error) {
	return f.jobs, nil
}

func finding(id int64, k insights.Kind, minutes int) insights.StoredFinding {
	return insights.StoredFinding{ID: id, Finding: insights.Finding{Kind: k, Title: "t", Repository: "o/r", MinutesSavedWeek: minutes}, FirstSeen: t0, LastSeen: t0}
}

func newSvc(st *fakeState, ff fakeFindings, jobs ...insights.JobFact) *Service {
	return New(Options{Findings: ff, State: st, Jobs: fakeJobs{jobs}, Now: func() time.Time { return t0 }})
}

func TestSuggestionStates(t *testing.T) {
	ff := fakeFindings{open: []insights.StoredFinding{finding(1, insights.KindPoolSize, 300), finding(2, insights.KindWorkflowCache, 100)}}
	cases := []struct {
		name    string
		start   map[string]Stored
		call    func(*Service, context.Context) (Suggestion, error)
		want    State
		wantErr error
	}{
		{"open applies", nil, func(s *Service, c context.Context) (Suggestion, error) { return s.Apply(c, "finding-1") }, Applied, nil},
		{"open hides", nil, func(s *Service, c context.Context) (Suggestion, error) { return s.Hide(c, "finding-1") }, Hidden, nil},
		{"open show conflicts", nil, func(s *Service, c context.Context) (Suggestion, error) { return s.Show(c, "finding-1") }, "", ErrConflict},
		{"hidden show opens", map[string]Stored{"finding-1": {ID: "finding-1", State: Hidden, HiddenUntil: t0.Add(time.Hour)}},
			func(s *Service, c context.Context) (Suggestion, error) { return s.Show(c, "finding-1") }, Open, nil},
		{"hidden apply conflicts", map[string]Stored{"finding-1": {ID: "finding-1", State: Hidden, HiddenUntil: t0.Add(time.Hour)}},
			func(s *Service, c context.Context) (Suggestion, error) { return s.Apply(c, "finding-1") }, "", ErrConflict},
		{"applied hide conflicts", map[string]Stored{"finding-1": {ID: "finding-1", State: Applied, AppliedAt: t0}},
			func(s *Service, c context.Context) (Suggestion, error) { return s.Hide(c, "finding-1") }, "", ErrConflict},
		{"ended hide is open, show conflicts", map[string]Stored{"finding-1": {ID: "finding-1", State: Hidden, HiddenUntil: t0.Add(-time.Hour)}},
			func(s *Service, c context.Context) (Suggestion, error) { return s.Show(c, "finding-1") }, "", ErrConflict},
		{"unknown id", nil, func(s *Service, c context.Context) (Suggestion, error) { return s.Apply(c, "finding-9") }, "", ErrNotFound},
		{"bad id", nil, func(s *Service, c context.Context) (Suggestion, error) { return s.Hide(c, "x") }, "", ErrNotFound},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			st := &fakeState{m: map[string]Stored{}}
			for k, v := range tc.start {
				st.m[k] = v
			}
			got, err := tc.call(newSvc(st, ff), context.Background())
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("err %v, want %v", err, tc.wantErr)
			}
			if err == nil && got.State != tc.want {
				t.Fatalf("state %q, want %q", got.State, tc.want)
			}
		})
	}
}

func TestHideLastsSevenDays(t *testing.T) {
	st := &fakeState{m: map[string]Stored{}}
	s := newSvc(st, fakeFindings{open: []insights.StoredFinding{finding(1, insights.KindPoolSize, 5)}})
	x, err := s.Hide(context.Background(), "finding-1")
	if err != nil {
		t.Fatal(err)
	}
	if !x.HiddenUntil.Equal(t0.Add(7 * 24 * time.Hour)) {
		t.Fatalf("hidden until %v", x.HiddenUntil)
	}
}

func TestSuggestionsList(t *testing.T) {
	st := &fakeState{m: map[string]Stored{"finding-2": {ID: "finding-2", State: Applied, AppliedAt: t0}}}
	ff := fakeFindings{
		open:   []insights.StoredFinding{finding(1, insights.KindPoolSize, 300), finding(2, insights.KindTestFlaky, 100)},
		hidden: []insights.StoredFinding{finding(3, insights.KindIdleNextToQueue, 200)}}
	l, err := newSvc(st, ff).Suggestions(context.Background(), 14)
	if err != nil {
		t.Fatal(err)
	}
	if len(l.Items) != 3 || l.Items[0].ID != "finding-1" || l.Items[0].Kind != KindSecondMachine {
		t.Fatalf("items %+v", l.Items)
	}
	if l.OpenCount != 2 || l.OpenMinutes != 500 {
		// finding-3 is in the hidden list but has no saved hide here, so it counts as open; finding-2 is applied.
		t.Fatalf("open %d, minutes %d", l.OpenCount, l.OpenMinutes)
	}
	if l.EnoughData {
		t.Fatal("enough data with no jobs")
	}
	if _, err := newSvc(st, ff).Suggestions(context.Background(), 5); !errors.Is(err, ErrBadDays) {
		t.Fatalf("days 5: %v", err)
	}
}

func job(id int64, repo, ident, sha, result string, completed time.Time) insights.JobFact {
	return insights.JobFact{ID: id, RepositoryID: 1, Repository: repo, JobIdent: ident, JobName: ident, HeadSHA: sha, Result: result,
		CreatedAt: completed.Add(-time.Minute), StartedAt: completed.Add(-30 * time.Second), CompletedAt: completed}
}

func TestFailureCauses(t *testing.T) {
	at := t0.Add(-time.Hour)
	lost := job(2, "o/r", "b", "s2", "lost", at)
	offline := job(3, "o/r", "c", "s3", "failure", at)
	offline.WaitReason = "machine offline"
	setup := job(4, "o/r", "d", "s4", "timed_out", at)
	setup.StartedAt = time.Time{}
	jobs := []insights.JobFact{
		job(1, "o/r", "a", "s1", "failure", at), // code
		lost, offline, setup,
		job(5, "o/r", "e", "s5", "cancelled", at),
		job(6, "o/q", "f", "s6", "failure", at), // flaky: passes later on the same commit
		job(7, "o/q", "f", "s6", "success", t0.Add(time.Minute)),
		job(8, "o/r", "old", "s8", "failure", t0.Add(-100*24*time.Hour)), // outside the range
	}
	c, err := newSvc(&fakeState{}, fakeFindings{}, jobs...).FailureCauses(context.Background(), 14)
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]int{}
	for _, r := range c.Causes {
		got[r.Cause] = r.Jobs
	}
	want := map[string]int{"code": 1, "flaky": 1, "runner": 3, "cancelled": 1}
	for k, v := range want {
		if got[k] != v {
			t.Fatalf("cause %s = %d, want %d (all %v)", k, got[k], v, got)
		}
	}
	if c.TotalFailed != 6 {
		t.Fatalf("total %d", c.TotalFailed)
	}
	detail := map[string]int{}
	for _, r := range c.Causes {
		for _, d := range r.Detail {
			detail[d.Reason] = d.Jobs
		}
	}
	if detail[ReasonRunnerLost] != 1 || detail[ReasonMachineOffline] != 1 || detail[ReasonSetupStep] != 1 {
		t.Fatalf("detail %v", detail)
	}
	if len(c.ByRepo) != 2 || c.ByRepo[0].Repository != "o/r" {
		t.Fatalf("by repo %+v", c.ByRepo)
	}
}

func TestFailureCausesEmpty(t *testing.T) {
	c, err := newSvc(&fakeState{}, fakeFindings{}).FailureCauses(context.Background(), 7)
	if err != nil || c.TotalFailed != 0 || len(c.Causes) != 4 || c.Causes[0].Share != 0 {
		t.Fatalf("%+v %v", c, err)
	}
}

type fakeMachines []Machine

func (f fakeMachines) PoolMachines(context.Context) ([]Machine, error) { return f, nil }

func away(id int64, name string, origin insights.Origin, run time.Duration, labels ...string) insights.JobFact {
	end := t0.Add(-time.Duration(id) * time.Hour)
	return insights.JobFact{ID: id, RepositoryID: 1, Repository: "o/r", JobName: name, Origin: origin, RunnerName: "gh", Labels: labels,
		RunnerLabels: labels, Result: "success", CreatedAt: end.Add(-run - 20*time.Second), StartedAt: end.Add(-run), CompletedAt: end}
}

func onPool(id int64, name, machine string, run time.Duration) insights.JobFact {
	j := away(id+100, name, insights.OriginCrsp, run, "linux", "x64")
	j.MachineID = machine
	j.CreatedAt = j.StartedAt.Add(-5 * time.Second)
	return j
}

func TestRunElsewhere(t *testing.T) {
	var jobs []insights.JobFact
	for i := int64(1); i <= 3; i++ {
		jobs = append(jobs, away(i, "build", insights.OriginHosted, 4*time.Minute, "linux", "x64"))
		jobs = append(jobs, away(10+i, "lint", insights.OriginHosted, 2*time.Minute, "linux", "x64"))
		jobs = append(jobs, away(20+i, "mac", insights.OriginOther, 2*time.Minute, "macos", "arm64"))
	}
	for i := int64(1); i <= 5; i++ {
		jobs = append(jobs, onPool(i, "build", "m1", 3*time.Minute))
	}
	for i := int64(11); i <= 12; i++ {
		jobs = append(jobs, onPool(i, "lint", "m1", time.Minute))
	}
	ms := fakeMachines{{ID: "m1", Name: "Linux box", OS: "linux", Arch: "amd64", Online: true}, {ID: "m2", Name: "Pi", OS: "linux", Arch: "arm64", Online: true}}
	s := New(Options{Jobs: fakeJobs{jobs}, Machines: ms, Now: func() time.Time { return t0 },
		PerMinute: func(context.Context, string) (float64, bool) { return 0.01, true }})
	l, err := s.RunElsewhere(context.Background(), 7)
	if err != nil {
		t.Fatal(err)
	}
	by := map[string]ElsewhereItem{}
	for _, it := range l.Items {
		by[it.Job] = it
	}
	b := by["build"]
	if !b.Known || len(b.Candidates) != 1 || b.Candidates[0].MachineID != "m1" || b.Candidates[0].ChangeSeconds == nil {
		t.Fatalf("build %+v", b)
	}
	// away: 4 min run + 20 s wait; pool: 3 min run + 5 s wait.
	if got := *b.Candidates[0].ChangeSeconds; got != (180+5)-(240+20) {
		t.Fatalf("change %d", got)
	}
	if b.RanOn.Kind != "hosted" || b.RanOn.CostWeek == nil || b.Candidates[0].ChangeMoneyWeek == nil || *b.Candidates[0].ChangeMoneyWeek >= 0 {
		t.Fatalf("money %+v", b)
	}
	if lint := by["lint"]; lint.Known || lint.UnknownReason != TooFewRuns || lint.Candidates[0].ChangeSeconds != nil {
		t.Fatalf("lint %+v", lint)
	}
	if mac := by["mac"]; mac.Known || mac.UnknownReason != NoMatchingMachine || mac.RanOn.Kind != "other" || mac.RanOn.CostWeek != nil {
		t.Fatalf("mac %+v", mac)
	}
}

func TestRunElsewhereNoHistory(t *testing.T) {
	jobs := []insights.JobFact{away(1, "x", insights.OriginHosted, time.Minute, "linux")}
	s := New(Options{Jobs: fakeJobs{jobs}, Machines: fakeMachines{{ID: "m1", OS: "linux", Arch: "amd64"}}, Now: func() time.Time { return t0 }})
	l, err := s.RunElsewhere(context.Background(), 14)
	if err != nil || len(l.Items) != 1 || l.Items[0].Known || l.Items[0].UnknownReason != NoHistoryOnPool || l.Items[0].RanOn.CostWeek != nil {
		t.Fatalf("%+v %v", l, err)
	}
}

func TestFailureCausesReruns(t *testing.T) {
	at := t0.Add(-3 * time.Hour)
	mk := func(id int64, attempt int, result string, done time.Time) insights.JobFact {
		j := job(id, "o/r", "a", "s1", result, done)
		j.RunID, j.RunAttempt = 50, attempt
		return j
	}
	other := job(9, "o/r", "z", "s9", "failure", at) // never re-run
	other.RunID, other.RunAttempt = 51, 1
	jobs := []insights.JobFact{
		mk(1, 1, "failure", at),
		mk(2, 2, "failure", at.Add(time.Hour)),
		mk(3, 3, "success", at.Add(2*time.Hour)),
		other,
	}
	c, err := newSvc(&fakeState{}, fakeFindings{}, jobs...).FailureCauses(context.Background(), 14)
	if err != nil {
		t.Fatal(err)
	}
	var tot Reruns
	for _, r := range c.Causes {
		tot.Failed += r.Reruns.Failed
		tot.Passed += r.Reruns.Passed
		if r.Reruns.LastResult != "" {
			tot.LastResult, tot.LastAt = r.Reruns.LastResult, r.Reruns.LastAt
		}
	}
	// attempts 1 and 2 failed and were re-run; attempt 3 passed after both.
	if tot.Failed != 2 || tot.Passed != 2 || tot.LastResult != "success" || !tot.LastAt.Equal(at.Add(2*time.Hour)) {
		t.Fatalf("reruns %+v", tot)
	}
}
