package github

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/http/httputil"
	"net/url"
	"strings"
	"sync"
	"testing"
	"time"
)

type hit struct{ line, body string }

// frontEnv answers the paths of port P7 itself and passes the App and token calls to the fake GitHub.
func frontEnv(t *testing.T, answer func(r *http.Request) (int, string)) (*REST, *[]hit, *sync.Mutex) {
	t.Helper()
	e := newEnv(t)
	e.fake.AddInstall(10, "alice", "User")
	e.fake.AddRepo(100, 10, "alice", "demo", false)
	target, _ := url.Parse(e.fake.URL)
	var mu sync.Mutex
	hits := &[]hit{}
	front := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/repos/alice/demo/") {
			b, _ := io.ReadAll(r.Body)
			mu.Lock()
			*hits = append(*hits, hit{r.Method + " " + r.URL.Path, string(b)})
			mu.Unlock()
			code, body := answer(r)
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(code)
			_, _ = w.Write([]byte(body))
			return
		}
		httputil.NewSingleHostReverseProxy(target).ServeHTTP(w, r)
	}))
	t.Cleanup(front.Close)
	c := New(Config{APIBase: front.URL, WebBase: front.URL, Secrets: e.secrets, Now: e.clock, Sleep: func(context.Context, time.Duration) error { return nil }})
	c.UseApp(e.fake.AppID, "Iv23liFAKECLIENTID00")
	return c, hits, &mu
}

func TestRerunPathsAndDebugBody(t *testing.T) {
	c, hits, _ := frontEnv(t, func(*http.Request) (int, string) { return http.StatusCreated, `{}` })
	ctx := context.Background()
	for _, call := range []func() error{
		func() error { return c.RerunAllJobs(ctx, 10, "alice", "demo", 77, RerunOptions{Debug: true}) },
		func() error { return c.RerunFailedJobsWith(ctx, 10, "alice", "demo", 77, RerunOptions{}) },
		func() error { return c.RerunJob(ctx, 10, "alice", "demo", 9, RerunOptions{Debug: true}) },
	} {
		if err := call(); err != nil {
			t.Fatal(err)
		}
	}
	want := []hit{
		{"POST /repos/alice/demo/actions/runs/77/rerun", `{"enable_debug_logging":true}`},
		{"POST /repos/alice/demo/actions/runs/77/rerun-failed-jobs", ""},
		{"POST /repos/alice/demo/actions/jobs/9/rerun", `{"enable_debug_logging":true}`},
	}
	if len(*hits) != 3 {
		t.Fatalf("hits %v", *hits)
	}
	for i, w := range want {
		if (*hits)[i].line != w.line || strings.TrimSpace((*hits)[i].body) != w.body {
			t.Fatalf("hit %d: %+v want %+v", i, (*hits)[i], w)
		}
	}
}

func TestRerunForbiddenNeedsWrite(t *testing.T) {
	c, _, _ := frontEnv(t, func(*http.Request) (int, string) {
		return http.StatusForbidden, `{"message":"Resource not accessible by integration"}`
	})
	if err := c.RerunJob(context.Background(), 10, "alice", "demo", 9, RerunOptions{}); !errors.Is(err, ErrRerunNeedsWrite) {
		t.Fatalf("%v", err)
	}
	if err := c.ForceCancelWorkflowRun(context.Background(), 10, "alice", "demo", 9); !errors.Is(err, ErrCancelNeedsWrite) {
		t.Fatalf("%v", err)
	}
}

func TestForceCancelAndFinishedRun(t *testing.T) {
	status := http.StatusAccepted
	c, hits, mu := frontEnv(t, func(*http.Request) (int, string) { mu := status; return mu, `{"message":"x"}` })
	ctx := context.Background()
	if err := c.ForceCancelWorkflowRun(ctx, 10, "alice", "demo", 77); err != nil {
		t.Fatal(err)
	}
	if (*hits)[0].line != "POST /repos/alice/demo/actions/runs/77/force-cancel" {
		t.Fatalf("%v", *hits)
	}
	mu.Lock()
	status = http.StatusConflict
	mu.Unlock()
	if err := c.ForceCancelWorkflowRun(ctx, 10, "alice", "demo", 77); err != nil {
		t.Fatalf("a finished run is not an error: %v", err)
	}
}

func TestRunAttempt(t *testing.T) {
	c, _, _ := frontEnv(t, func(*http.Request) (int, string) { return http.StatusOK, `{"run_attempt":3,"status":"queued"}` })
	n, err := c.RunAttempt(context.Background(), 10, "alice", "demo", 77)
	if err != nil || n != 3 {
		t.Fatalf("%d %v", n, err)
	}
}

func TestCommitChecksReads(t *testing.T) {
	c, hits, _ := frontEnv(t, func(r *http.Request) (int, string) {
		switch {
		case strings.HasSuffix(r.URL.Path, "/check-runs"):
			return 200, `{"check_runs":[{"id":1,"name":"test","status":"completed","conclusion":"failure","html_url":"https://x/1","app":{"slug":"github-actions"},"output":{"title":"t","summary":"2 failed\nmore"}}]}`
		case strings.HasSuffix(r.URL.Path, "/status"):
			return 200, `{"statuses":[{"context":"ci/x","state":"success","description":"ok","target_url":"https://x"}]}`
		case strings.HasSuffix(r.URL.Path, "/required_status_checks"):
			return 200, `{"contexts":["test"],"checks":[{"context":"test"},{"context":"lint"}]}`
		case strings.Contains(r.URL.Path, "/rules/branches/"):
			return 200, `[{"type":"required_status_checks","parameters":{"required_status_checks":[{"context":"lint"},{"context":"scan"}]}}]`
		case strings.HasSuffix(r.URL.Path, "/pulls"):
			return 200, `[{"number":5,"title":"T","html_url":"https://x/pr/5","state":"open","base":{"ref":"main"}}]`
		case strings.HasSuffix(r.URL.Path, "/pulls/5"):
			return 200, `{"mergeable":false}`
		}
		return 200, `{"commit":{"message":"Fix it\n\nbody"}}`
	})
	ctx := context.Background()
	runs, err := c.ListCheckRuns(ctx, 10, "alice", "demo", "abc1234")
	if err != nil || len(runs) != 1 || runs[0].App != "github-actions" || runs[0].Summary != "2 failed" {
		t.Fatalf("%+v %v", runs, err)
	}
	sts, err := c.ListCommitStatuses(ctx, 10, "alice", "demo", "abc1234")
	if err != nil || len(sts) != 1 || sts[0].Context != "ci/x" {
		t.Fatalf("%+v %v", sts, err)
	}
	req, err := c.RequiredChecks(ctx, 10, "alice", "demo", "feature/x")
	if err != nil || len(req) != 3 || req[0] != "test" || req[1] != "lint" || req[2] != "scan" {
		t.Fatalf("%v %v", req, err)
	}
	pr, err := c.CommitPullRequest(ctx, 10, "alice", "demo", "abc1234")
	if err != nil || pr.Message != "Fix it" || pr.Number != 5 || pr.Base != "main" || pr.Mergeable == nil || *pr.Mergeable {
		t.Fatalf("%+v %v", pr, err)
	}
	found := false
	for _, h := range *hits {
		found = found || h.line == "GET /repos/alice/demo/branches/feature%2Fx/protection/required_status_checks" || h.line == "GET /repos/alice/demo/branches/feature/x/protection/required_status_checks"
	}
	if !found {
		t.Fatalf("branch path %v", *hits)
	}
}

func TestRequiredChecksUnprotectedAndForbidden(t *testing.T) {
	code, rules := http.StatusNotFound, `[]`
	c, _, mu := frontEnv(t, func(r *http.Request) (int, string) {
		if strings.Contains(r.URL.Path, "/rules/branches/") {
			return 200, rules
		}
		return code, `{"message":"Branch not protected"}`
	})
	ask := func() ([]string, error) { return c.RequiredChecks(context.Background(), 10, "alice", "demo", "main") }
	set := func(status int, body string) {
		mu.Lock()
		defer mu.Unlock()
		code, rules = status, body
	}
	if req, err := ask(); err != nil || len(req) != 0 {
		t.Fatalf("no protection and no ruleset requires nothing: %v %v", req, err)
	}
	set(http.StatusForbidden, `[{"type":"required_status_checks","parameters":{"required_status_checks":[{"context":"build"}]}}]`)
	if req, err := ask(); !errors.Is(err, ErrForbidden) || len(req) != 1 || req[0] != "build" {
		t.Fatalf("the ruleset's checks stay, the list is not complete: %v %v", req, err)
	}
	set(http.StatusNotFound, `[{"type":"workflows"}]`)
	if _, err := ask(); !errors.Is(err, ErrRulesIncomplete) {
		t.Fatalf("%v", err)
	}
}
