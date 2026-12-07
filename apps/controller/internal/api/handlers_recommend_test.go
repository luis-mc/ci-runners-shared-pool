package api

import (
	"context"
	"net/http"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

// recFake is a Reader that also reads the facts of the recommendation rules.
type recFake struct {
	*fakeData
	facts jobsdata.PoolFacts
	q     jobsdata.PoolFactsQuery
}

func (r *recFake) PoolFacts(_ context.Context, q jobsdata.PoolFactsQuery) (jobsdata.PoolFacts, error) {
	r.q = q
	return r.facts, nil
}

func sameWaits(n int, each float64) []float64 {
	w := make([]float64, n)
	for i := range w {
		w[i] = each
	}
	return w
}

func evValue(r *gen.Recommendation, key string) (float32, bool) {
	for _, e := range r.Evidence {
		if e.Key == key {
			return e.Value, true
		}
	}
	return 0, false
}

func TestRuleMachineBusyThresholds(t *testing.T) {
	cases := []struct {
		name          string
		samples, busy int
		want          gen.RecommendationSeverity
		none          bool
	}{
		{"too few samples", recMinLoadSamples - 1, recMinLoadSamples - 1, "", true},
		{"just under the share", 1000, 599, "", true},
		{"at the share", 1000, 600, gen.RecommendationSeverityInfo, false},
		{"just under warn", 1000, 849, gen.RecommendationSeverityInfo, false},
		{"at warn", 1000, 850, gen.RecommendationSeverityWarn, false},
		{"never busy", 1000, 0, "", true},
	}
	for _, c := range cases {
		r := ruleMachineBusy(jobsdata.MachineFact{ID: "m1", Name: "box", Online: true, Samples: c.samples, BusySamples: c.busy})
		if c.none {
			if r != nil {
				t.Errorf("%s: got %+v, want none", c.name, r)
			}
			continue
		}
		if r == nil || r.Severity != c.want || r.Id != "machine_busy:m1" || r.Path != "/setup/pool/machines/m1" || r.Subject.Type != gen.RecommendationSubjectTypeMachine {
			t.Fatalf("%s: got %+v", c.name, r)
		}
		if v, ok := evValue(r, "busy_share"); !ok || v < 59 {
			t.Errorf("%s: busy_share %v", c.name, v)
		}
	}
}

func TestRuleMachineOfflineThresholds(t *testing.T) {
	m := func(online bool, seen time.Time) jobsdata.MachineFact {
		return jobsdata.MachineFact{ID: "m2", Name: "back", Online: online, LastSeen: seen}
	}
	if r := ruleMachineOffline(m(true, testNow.Add(-5*time.Hour)), testNow); r != nil {
		t.Errorf("online machine: %+v", r)
	}
	if r := ruleMachineOffline(m(false, testNow.Add(-recOfflineAfter+time.Second)), testNow); r != nil {
		t.Errorf("just gone: %+v", r)
	}
	r := ruleMachineOffline(m(false, testNow.Add(-recOfflineAfter)), testNow)
	if r == nil || r.Severity != gen.RecommendationSeverityInfo || r.Kind != gen.RecommendationKindMachineOffline {
		t.Fatalf("10 minutes: %+v", r)
	}
	if v, _ := evValue(r, "offline_minutes"); v != 10 {
		t.Errorf("offline_minutes %v", v)
	}
	if r := ruleMachineOffline(m(false, testNow.Add(-recWarnOfflineAfter)), testNow); r == nil || r.Severity != gen.RecommendationSeverityWarn {
		t.Errorf("an hour: %+v", r)
	}
	r = ruleMachineOffline(m(false, time.Time{}), testNow)
	if r == nil || r.Severity != gen.RecommendationSeverityWarn || len(r.Evidence) != 0 {
		t.Errorf("never seen: %+v", r)
	}
}

func TestRuleRepoWaitsThresholds(t *testing.T) {
	w := func(ws []float64) jobsdata.RepoWaitFact {
		return jobsdata.RepoWaitFact{RepositoryID: 7, Repository: "o/slow", Waits: ws}
	}
	if r := ruleRepoWaits(w(sameWaits(recMinWaitJobs-1, 3600))); r != nil {
		t.Errorf("too few jobs: %+v", r)
	}
	if r := ruleRepoWaits(w(sameWaits(20, recWaitP50.Seconds()-1))); r != nil {
		t.Errorf("under both: %+v", r)
	}
	// Median over: a warning with a path to the runners.
	r := ruleRepoWaits(w(sameWaits(20, recWaitP50.Seconds())))
	if r == nil || r.Severity != gen.RecommendationSeverityWarn || r.Id != "repo_waits:7" || r.Subject.Id != "7" || r.Subject.Name != "o/slow" {
		t.Fatalf("median over: %+v", r)
	}
	if v, _ := evValue(r, "wait_p50_seconds"); v != 120 {
		t.Errorf("p50 %v", v)
	}
	// Only the slow tail over: p50 under, p95 over, so info. 18 quick jobs, 2 slow: p95 is a slow one.
	tail := append(sameWaits(18, 10), sameWaits(2, recWaitP95.Seconds())...)
	r = ruleRepoWaits(w(tail))
	if r == nil || r.Severity != gen.RecommendationSeverityInfo {
		t.Fatalf("tail over: %+v", r)
	}
	if v, _ := evValue(r, "jobs"); v != 20 {
		t.Errorf("jobs %v", v)
	}
	// One slow job in 20 is the 95th percentile's neighbour, not over it.
	if r := ruleRepoWaits(w(append(sameWaits(19, 10), 7200))); r != nil {
		t.Errorf("single outlier: %+v", r)
	}
}

func TestRuleRunnerIdleThresholds(t *testing.T) {
	r0 := jobsdata.RunnerFact{ID: "r1", Name: "run-a", Created: testNow.Add(-30 * 24 * time.Hour)}
	if r := ruleRunnerIdle(jobsdata.RunnerFact{ID: "r1", Name: "x", Created: testNow.Add(-time.Hour)}, testNow); r != nil {
		t.Errorf("new runner: %+v", r)
	}
	recent := r0
	recent.LastJob = testNow.Add(-recRunnerIdle + time.Minute)
	if r := ruleRunnerIdle(recent, testNow); r != nil {
		t.Errorf("ran lately: %+v", r)
	}
	old := r0
	old.LastJob = testNow.Add(-5 * 24 * time.Hour)
	r := ruleRunnerIdle(old, testNow)
	if r == nil || r.Severity != gen.RecommendationSeverityInfo || r.Id != "runner_idle:r1" || r.Subject.Type != gen.RecommendationSubjectTypeRunner {
		t.Fatalf("5 days: %+v", r)
	}
	if v, _ := evValue(r, "idle_days"); v != 5 {
		t.Errorf("idle_days %v", v)
	}
	never := ruleRunnerIdle(r0, testNow)
	if never == nil || never.Text == r.Text {
		t.Fatalf("never ran: %+v", never)
	}
}

func TestRecommendOrdersWarningsFirstAndBounds(t *testing.T) {
	f := jobsdata.PoolFacts{
		Machines: []jobsdata.MachineFact{
			{ID: "a", Name: "a", Online: false, LastSeen: testNow.Add(-15 * time.Minute)},
			{ID: "b", Name: "b", Online: false},
		},
		Waits:   []jobsdata.RepoWaitFact{{RepositoryID: 1, Repository: "o/r", Waits: sameWaits(10, 600)}},
		Runners: []jobsdata.RunnerFact{{ID: "r", Name: "r", Created: testNow.Add(-9 * 24 * time.Hour)}},
	}
	got := recommend(f, testNow)
	if len(got) != 4 {
		t.Fatalf("got %d: %+v", len(got), got)
	}
	if got[0].Severity != gen.RecommendationSeverityWarn || got[1].Severity != gen.RecommendationSeverityWarn ||
		got[2].Severity != gen.RecommendationSeverityInfo || got[3].Severity != gen.RecommendationSeverityInfo {
		t.Errorf("warnings first: %+v", got)
	}
	if got[0].Kind != gen.RecommendationKindMachineOffline || got[1].Kind != gen.RecommendationKindRepoWaits {
		t.Errorf("order by kind: %s, %s", got[0].Kind, got[1].Kind)
	}
	many := jobsdata.PoolFacts{}
	for i := 0; i < recMaxItems+20; i++ {
		many.Machines = append(many.Machines, jobsdata.MachineFact{ID: "m" + strconv.Itoa(i), Name: "m" + strconv.Itoa(i)})
	}
	if n := len(recommend(many, testNow)); n != recMaxItems {
		t.Errorf("bound: %d", n)
	}
}

func TestSpoken(t *testing.T) {
	for d, want := range map[time.Duration]string{time.Second: "1 second", 45 * time.Second: "45 seconds", 2 * time.Minute: "2 minutes",
		3 * time.Hour: "3 hours", 72 * time.Hour: "3 days"} {
		if got := spoken(d); got != want {
			t.Errorf("%v: %q, want %q", d, got, want)
		}
	}
}

func TestRecommendationsHandler(t *testing.T) {
	fd := &recFake{fakeData: &fakeData{}}
	fd.facts = jobsdata.PoolFacts{Machines: []jobsdata.MachineFact{{ID: "m1", Name: "box", Online: true, Samples: 1000, BusySamples: 900}}}
	rec := get(t, dataMux(fd, auth.RoleViewer, nil), "/api/v1/insights/recommendations")
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d %s", rec.Code, rec.Body)
	}
	out := decode[gen.RecommendationList](t, rec)
	if len(out.Items) != 1 || out.Items[0].Id != "machine_busy:m1" || !out.GeneratedAt.Equal(testNow) {
		t.Fatalf("list %+v", out)
	}
	if !fd.q.LoadSince.Equal(testNow.Add(-24*time.Hour)) || !fd.q.RunnerIdleBefore.Equal(testNow.Add(-recRunnerIdle)) || fd.q.BusyCPUPct != recBusyCPUPct {
		t.Errorf("query %+v", fd.q)
	}
}

func TestRecommendationsEmptyListIsAnArray(t *testing.T) {
	fd := &recFake{fakeData: &fakeData{}}
	rec := get(t, dataMux(fd, auth.RoleViewer, nil), "/api/v1/insights/recommendations")
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d", rec.Code)
	}
	if body := rec.Body.String(); !strings.Contains(body, `"items":[]`) {
		t.Errorf("empty list must be [], got %s", body)
	}
}

func TestRecommendationsRolesAndMissingReader(t *testing.T) {
	fd := &recFake{fakeData: &fakeData{}}
	for _, role := range []auth.Role{auth.RoleViewer, auth.RoleAdmin} {
		if rec := get(t, dataMux(fd, role, nil), "/api/v1/insights/recommendations"); rec.Code != http.StatusOK {
			t.Errorf("%s: status %d", role, rec.Code)
		}
	}
	if rec := get(t, dataMux(fd, "", nil), "/api/v1/insights/recommendations"); rec.Code != http.StatusUnauthorized {
		t.Errorf("signed out: status %d", rec.Code)
	}
	if rec := get(t, dataMux(&fakeData{}, auth.RoleViewer, nil), "/api/v1/insights/recommendations"); rec.Code != http.StatusNotImplemented {
		t.Errorf("no reader: status %d", rec.Code)
	}
}
