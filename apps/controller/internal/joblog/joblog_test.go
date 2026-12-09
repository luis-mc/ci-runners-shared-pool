package joblog

import (
	"context"
	"errors"
	"io"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata/reconcile"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// fixtureSecret is built at run time so no secret-shaped literal sits in the repository.
func fixtureSecret() string { return "crsp_cli_" + strings.Repeat("ab12", 6) }

// fixtureLog builds a recorded-shaped GitHub job log: set up, checkout, a failing test step, a post step and
// the end of the job. Each line carries GitHub's timestamp.
func fixtureLog() string {
	ts := func(sec int) string {
		return time.Date(2026, 12, 1, 10, 0, sec, 0, time.UTC).Format("2006-01-02T15:04:05.0000000Z") + " "
	}
	lines := []string{
		ts(0) + "Current runner version: '2.330.0'",
		ts(0) + "##[group]Runner Image",
		ts(0) + "Image: ubuntu-24.04",
		ts(0) + "##[endgroup]",
		ts(1) + "##[group]Run actions/checkout@v4",
		ts(1) + "with:",
		ts(1) + "  token: " + fixtureSecret(),
		ts(1) + "##[endgroup]",
		ts(2) + "[command]/usr/bin/git init",
		ts(3) + "##[group]Run go test ./...",
		ts(3) + "go test ./...",
		ts(3) + "##[endgroup]",
		ts(4) + "--- FAIL: TestThing (0.00s)",
		ts(4) + "##[warning]slow test",
		ts(5) + "##[error]Process completed with exit code 1.",
		ts(6) + "##[group]Post Run actions/checkout@v4",
		ts(6) + "Post job cleanup.",
		ts(6) + "##[endgroup]",
		ts(7) + "Cleaning up orphan processes",
	}
	return strings.Join(lines, "\r\n") + "\r\n"
}

func fixtureSteps() []reconcile.RemoteStep {
	t0 := time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC)
	return []reconcile.RemoteStep{
		{Number: 1, Name: "Set up job", Status: "completed", Conclusion: "success", StartedAt: t0, CompletedAt: t0.Add(time.Second)},
		{Number: 2, Name: "Run actions/checkout@v4", Status: "completed", Conclusion: "success", StartedAt: t0.Add(time.Second), CompletedAt: t0.Add(3 * time.Second)},
		{Number: 3, Name: "Test", Status: "completed", Conclusion: "failure", StartedAt: t0.Add(3 * time.Second), CompletedAt: t0.Add(6 * time.Second)},
		{Number: 4, Name: "Lint", Status: "completed", Conclusion: "skipped"},
		{Number: 5, Name: "Post Run actions/checkout@v4", Status: "completed", Conclusion: "success", StartedAt: t0.Add(6 * time.Second), CompletedAt: t0.Add(7 * time.Second)},
		{Number: 6, Name: "Complete job", Status: "completed", Conclusion: "success", StartedAt: t0.Add(7 * time.Second), CompletedAt: t0.Add(8 * time.Second)},
	}
}

type fakeData struct {
	jobsdata.Reader
	job jobsdata.Job
	ok  bool
}

func (f fakeData) GetJob(_ context.Context, id int64) (jobsdata.JobDetail, bool, error) {
	if !f.ok || id != f.job.ID {
		return jobsdata.JobDetail{}, false, nil
	}
	return jobsdata.JobDetail{Job: f.job}, true, nil
}

type fakeGH struct {
	logCalls atomic.Int32
	jobCalls atomic.Int32
	log      string
	logErr   error
	jobErr   error
	steps    []reconcile.RemoteStep
}

func (g *fakeGH) Job(context.Context, int64, string, string, int64) (reconcile.RemoteJob, error) {
	g.jobCalls.Add(1)
	if g.jobErr != nil {
		return reconcile.RemoteJob{}, g.jobErr
	}
	return reconcile.RemoteJob{Steps: g.steps}, nil
}

func (g *fakeGH) JobLog(context.Context, int64, string, string, int64) (io.ReadCloser, int64, error) {
	g.logCalls.Add(1)
	if g.logErr != nil {
		return nil, 0, g.logErr
	}
	return io.NopCloser(strings.NewReader(g.log)), int64(len(g.log)), nil
}

type fakeGrants struct {
	ready bool
	calls int
}

func (g *fakeGrants) GrantState(_ context.Context, in repos.GrantInput) (repos.GrantView, error) {
	g.calls++
	if len(in.Needs) != 1 || in.Needs[0] != "actions:read" {
		return repos.GrantView{}, errors.New("unexpected need")
	}
	return repos.GrantView{Ready: g.ready, Next: "ask", Missing: []string{"actions:read"}, InstallationID: in.InstallationID}, nil
}

func newService(state jobsdata.State, gh *fakeGH, gr *fakeGrants) *Service {
	return &Service{
		Data:         fakeData{job: jobsdata.Job{ID: 7, RepositoryID: 3, Repository: "alice/demo", Attempt: 1, State: state}, ok: true},
		GH:           gh,
		Grants:       gr,
		Installation: func(context.Context, int64) (int64, error) { return 10, nil },
	}
}

func TestSplitByStep(t *testing.T) {
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	res, err := svc.Get(context.Background(), 7, Query{})
	if err != nil {
		t.Fatal(err)
	}
	if !res.Available || res.Step == nil || *res.Step != 3 {
		t.Fatalf("want the failed step 3, got available=%v step=%v", res.Available, res.Step)
	}
	var texts []string
	kinds := map[Kind]int{}
	for _, l := range res.Lines {
		texts = append(texts, l.Text)
		kinds[l.Kind]++
	}
	want := []string{"Run go test ./...", "go test ./...", "--- FAIL: TestThing (0.00s)", "slow test", "Process completed with exit code 1."}
	if strings.Join(texts, "|") != strings.Join(want, "|") {
		t.Fatalf("step 3 lines:\n%q\nwant\n%q", texts, want)
	}
	if kinds[KindError] != 1 || kinds[KindWarning] != 1 || kinds[KindGroup] != 1 {
		t.Fatalf("kinds %v", kinds)
	}
	for i, l := range res.Lines {
		if l.N != i+1 {
			t.Fatalf("line %d has n=%d", i, l.N)
		}
	}
	states := map[int]string{}
	counts := map[int]int{}
	for _, st := range res.Steps {
		states[st.Number] = st.State
		if st.Lines != nil {
			counts[st.Number] = *st.Lines
		}
	}
	if states[3] != "failed" || states[4] != "skipped" || states[1] != "passed" {
		t.Fatalf("states %v", states)
	}
	if counts[4] != 0 || counts[1] != 3 || counts[2] == 0 || counts[5] == 0 || counts[6] != 1 {
		t.Fatalf("counts %v", counts)
	}
}

func TestStepAndPaging(t *testing.T) {
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	svc.PageLines = 2
	two := 3
	res, err := svc.Get(context.Background(), 7, Query{Step: &two})
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Lines) != 2 || res.NextFrom == nil || *res.NextFrom != 2 {
		t.Fatalf("first page %d lines next=%v", len(res.Lines), res.NextFrom)
	}
	res, _ = svc.Get(context.Background(), 7, Query{Step: &two, From: 2})
	if len(res.Lines) != 2 || res.Lines[0].N != 3 || res.NextFrom == nil || *res.NextFrom != 4 {
		t.Fatalf("second page %+v next=%v", res.Lines, res.NextFrom)
	}
	res, _ = svc.Get(context.Background(), 7, Query{Step: &two, From: 4})
	if len(res.Lines) != 1 || res.NextFrom != nil {
		t.Fatalf("last page %d next=%v", len(res.Lines), res.NextFrom)
	}
	// a step that does not exist: no lines, no step
	nine := 9
	res, _ = svc.Get(context.Background(), 7, Query{Step: &nine})
	if res.Step != nil || len(res.Lines) != 0 || !res.Available {
		t.Fatalf("unknown step %+v", res)
	}
	if gh.logCalls.Load() != 1 {
		t.Fatalf("log downloaded %d times; the cache should serve the pages", gh.logCalls.Load())
	}
}

func TestSecretsRedacted(t *testing.T) {
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	for n := 1; n <= 6; n++ {
		n := n
		res, err := svc.Get(context.Background(), 7, Query{Step: &n})
		if err != nil {
			t.Fatal(err)
		}
		for _, l := range res.Lines {
			if strings.Contains(l.Text, fixtureSecret()) {
				t.Fatalf("step %d line %d leaks the secret: %q", n, l.N, l.Text)
			}
		}
	}
}

func TestRunningJobNotAvailable(t *testing.T) {
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Running, gh, &fakeGrants{ready: true})
	res, err := svc.Get(context.Background(), 7, Query{})
	if err != nil {
		t.Fatal(err)
	}
	if res.Available || res.Reason != ReasonRunning || len(res.Lines) != 0 || len(res.Steps) != 6 {
		t.Fatalf("running: %+v", res)
	}
	if gh.logCalls.Load() != 0 {
		t.Fatal("a running job's log must not be downloaded")
	}
	// the step list is cached for a few seconds
	if _, err := svc.Get(context.Background(), 7, Query{}); err != nil {
		t.Fatal(err)
	}
	if gh.jobCalls.Load() != 1 {
		t.Fatalf("job read %d times", gh.jobCalls.Load())
	}
	// when GitHub cannot give the steps the answer is still "running"
	gh2 := &fakeGH{jobErr: errors.New("boom")}
	res, err = newService(jobsdata.Queued, gh2, &fakeGrants{ready: true}).Get(context.Background(), 7, Query{})
	if err != nil || res.Available || res.Reason != ReasonRunning || res.Steps == nil {
		t.Fatalf("queued: %+v %v", res, err)
	}
}

func TestNeedsPermission(t *testing.T) {
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: false})
	_, err := svc.Get(context.Background(), 7, Query{})
	var need *NeedsPermissionError
	if !errors.As(err, &need) || need.Grant.Ready || gh.logCalls.Load() != 0 {
		t.Fatalf("err %v, log calls %d", err, gh.logCalls.Load())
	}
	// GitHub refuses although the grant read said yes: the same answer
	gh = &fakeGH{logErr: github.ErrForbidden, steps: fixtureSteps()}
	gr := &fakeGrants{ready: true}
	svc = newService(jobsdata.Done, gh, gr)
	_, err = svc.Get(context.Background(), 7, Query{})
	if !errors.As(err, &need) {
		t.Fatalf("err %v", err)
	}
}

func TestExpiredAndUnknown(t *testing.T) {
	gh := &fakeGH{logErr: github.ErrGone, steps: fixtureSteps()}
	res, err := newService(jobsdata.Done, gh, &fakeGrants{ready: true}).Get(context.Background(), 7, Query{})
	if err != nil || res.Available || res.Reason != ReasonExpired || len(res.Steps) != 6 {
		t.Fatalf("expired: %+v %v", res, err)
	}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	if _, err := svc.Get(context.Background(), 99, Query{}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("unknown job: %v", err)
	}
	svc.Installation = func(context.Context, int64) (int64, error) { return 0, nil }
	if _, err := svc.Get(context.Background(), 7, Query{}); !errors.Is(err, ErrNotServed) {
		t.Fatalf("no installation: %v", err)
	}
}

func TestCacheExpiryAndCap(t *testing.T) {
	now := time.Date(2026, 12, 1, 12, 0, 0, 0, time.UTC)
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	svc.Now = func() time.Time { return now }
	svc.TTL = time.Minute
	ctx := context.Background()
	_, _ = svc.Get(ctx, 7, Query{})
	_, _ = svc.Get(ctx, 7, Query{})
	if gh.logCalls.Load() != 1 {
		t.Fatalf("cached: %d downloads", gh.logCalls.Load())
	}
	now = now.Add(2 * time.Minute)
	_, _ = svc.Get(ctx, 7, Query{})
	if gh.logCalls.Load() != 2 {
		t.Fatalf("after expiry: %d downloads", gh.logCalls.Load())
	}

	// size cap: the oldest entry goes first, an entry bigger than the cache is not kept
	c := newCache(250, time.Hour, func() time.Time { return now })
	mk := func(id int64, n int) *cacheEntry {
		return &cacheEntry{key: cacheKey{JobID: id, Attempt: 1}, lines: [][]Line{make([]Line, n)}}
	}
	c.put(mk(1, 2))
	c.put(mk(2, 2))
	c.put(mk(3, 2))
	if _, ok := c.get(cacheKey{JobID: 1, Attempt: 1}); ok {
		t.Fatal("oldest entry should be dropped")
	}
	if _, ok := c.get(cacheKey{JobID: 3, Attempt: 1}); !ok {
		t.Fatal("newest entry should stay")
	}
	c.put(mk(4, 100))
	if _, ok := c.get(cacheKey{JobID: 4, Attempt: 1}); ok {
		t.Fatal("an entry bigger than the cache must not be kept")
	}
	// a new attempt is its own entry
	c.put(&cacheEntry{key: cacheKey{JobID: 3, Attempt: 2}})
	if _, ok := c.get(cacheKey{JobID: 3, Attempt: 2}); !ok {
		t.Fatal("attempt 2 missing")
	}
}

func TestLogSizeCap(t *testing.T) {
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	svc.MaxLogBytes = 200
	res, err := svc.Get(context.Background(), 7, Query{})
	if err != nil || !res.Truncated || !res.Available {
		t.Fatalf("%+v %v", res, err)
	}
}

func TestClassify(t *testing.T) {
	for _, c := range []struct {
		in   string
		kind Kind
		text string
		ok   bool
	}{
		{"##[error]boom", KindError, "boom", true},
		{"##[warning]careful", KindWarning, "careful", true},
		{"[command]/usr/bin/git fetch", KindCommand, "/usr/bin/git fetch", true},
		{"##[group]Run make", KindGroup, "Run make", true},
		{"##[endgroup]", "", "", false},
		{"##[debug]x", "", "", false},
		{"Process completed with exit code 2.", KindError, "Process completed with exit code 2.", true},
		{"Process completed with exit code 0.", KindPlain, "Process completed with exit code 0.", true},
		{"hello", KindPlain, "hello", true},
	} {
		k, text, ok := classify(c.in)
		if k != c.kind || text != c.text || ok != c.ok {
			t.Errorf("%q: got %q %q %v", c.in, k, text, ok)
		}
	}
}

func TestSplitEdgeCases(t *testing.T) {
	if got := Split(nil, nil); len(got) != 0 {
		t.Fatal("no steps")
	}
	// more boundaries than steps: the extra ones stay with the step before
	steps := []Step{{Number: 1, Name: "Set up job", Status: "completed", Conclusion: "success"},
		{Number: 2, Name: "Only", Status: "completed", Conclusion: "success"},
		{Number: 3, Name: "Complete job", Status: "completed", Conclusion: "success"}}
	raw := []rawLine{{text: "setup"}, {text: "##[group]Run a"}, {text: "a"}, {text: "##[group]Run b"}, {text: "b"}, {text: completeJobStart}}
	got := Split(raw, steps)
	if len(got[0]) != 1 || len(got[1]) != 4 || len(got[2]) != 1 {
		t.Fatalf("%d %d %d", len(got[0]), len(got[1]), len(got[2]))
	}
}

// The real repos service is the grant reader of the job log; it needs no user principal (LOOK232).
var _ Granter = (*repos.Service)(nil)
