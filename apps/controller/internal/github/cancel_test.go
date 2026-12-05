package github

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/http/httputil"
	"net/url"
	"strings"
	"sync"
	"testing"
	"time"
)

// scheduling R5.100: the run cancel is POST /repos/{owner}/{repo}/actions/runs/{id}/cancel.
func TestCancelWorkflowRun(t *testing.T) {
	e := newEnv(t)
	e.fake.AddInstall(10, "alice", "User")
	e.fake.AddRepo(100, 10, "alice", "demo", false)
	target, _ := url.Parse(e.fake.URL)
	var mu sync.Mutex
	var hits []string
	status := http.StatusAccepted
	front := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "/cancel") {
			mu.Lock()
			hits = append(hits, r.Method+" "+r.URL.Path)
			code := status
			mu.Unlock()
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(code)
			_, _ = w.Write([]byte(`{"message":"x"}`))
			return
		}
		httputil.NewSingleHostReverseProxy(target).ServeHTTP(w, r)
	}))
	defer front.Close()
	c := New(Config{APIBase: front.URL, WebBase: front.URL, Secrets: e.secrets, Now: e.clock, Sleep: func(context.Context, time.Duration) error { return nil }})
	c.UseApp(e.fake.AppID, "Iv23liFAKECLIENTID00")
	ctx := context.Background()
	if err := c.CancelWorkflowRun(ctx, 10, "alice", "demo", 77); err != nil {
		t.Fatal(err)
	}
	if len(hits) != 1 || hits[0] != "POST /repos/alice/demo/actions/runs/77/cancel" {
		t.Fatalf("hits %v", hits)
	}
	mu.Lock()
	status = http.StatusConflict
	mu.Unlock()
	if err := c.CancelWorkflowRun(ctx, 10, "alice", "demo", 77); err != nil {
		t.Fatalf("a finished run is not an error: %v", err)
	}
	mu.Lock()
	status = http.StatusForbidden
	mu.Unlock()
	if err := c.CancelWorkflowRun(ctx, 10, "alice", "demo", 77); !errors.Is(err, ErrCancelNeedsWrite) {
		t.Fatalf("forbidden: %v", err)
	}
}

// Owner D187: re-run uses the optional actions:write permission. The failed jobs of a run start again through
// POST .../actions/runs/{id}/rerun-failed-jobs; a 403 says the App needs the permission.
func TestRerunFailedJobs(t *testing.T) {
	e := newEnv(t)
	e.fake.AddInstall(10, "alice", "User")
	e.fake.AddRepo(100, 10, "alice", "demo", false)
	target, _ := url.Parse(e.fake.URL)
	var mu sync.Mutex
	var hits []string
	status := http.StatusCreated
	front := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "/rerun-failed-jobs") {
			mu.Lock()
			hits = append(hits, r.Method+" "+r.URL.Path)
			code := status
			mu.Unlock()
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(code)
			_, _ = w.Write([]byte(`{"message":"x"}`))
			return
		}
		httputil.NewSingleHostReverseProxy(target).ServeHTTP(w, r)
	}))
	defer front.Close()
	c := New(Config{APIBase: front.URL, WebBase: front.URL, Secrets: e.secrets, Now: e.clock, Sleep: func(context.Context, time.Duration) error { return nil }})
	c.UseApp(e.fake.AppID, "Iv23liFAKECLIENTID00")
	ctx := context.Background()
	if err := c.RerunFailedJobs(ctx, 10, "alice", "demo", 77); err != nil {
		t.Fatal(err)
	}
	if len(hits) != 1 || hits[0] != "POST /repos/alice/demo/actions/runs/77/rerun-failed-jobs" {
		t.Fatalf("hits %v", hits)
	}
	mu.Lock()
	status = http.StatusForbidden
	mu.Unlock()
	if err := c.RerunFailedJobs(ctx, 10, "alice", "demo", 77); !errors.Is(err, ErrRerunNeedsWrite) {
		t.Fatalf("forbidden: %v", err)
	}
}

// The App is made with actions:write (D218), so an install at read level is missing it, and the grant asks for it by "name:level".
func TestActionsWriteIsRequired(t *testing.T) {
	if got := MissingPermissions(RequiredPermissions); len(got) != 0 {
		t.Fatalf("required set is missing %v", got)
	}
	if _, ok := RequiredPermissions["actions"]; !ok || RequiredPermissions["actions"] != "write" {
		t.Fatal("the App is made with actions at write level")
	}
	if got := MissingPermissions(map[string]string{"actions": "read", "actions_variables": "write", "administration": "write", "contents": "read", "metadata": "read", "organization_self_hosted_runners": "write"}); len(got) != 1 || got[0] != "actions" {
		t.Fatalf("an install at actions read must miss actions: %v", got)
	}
	read := map[string]string{"actions": "read"}
	if g := DiffGrant([]string{ActionsWrite}, read, read); g.Ready || g.Next != GrantStepAsk || len(g.Missing) != 1 || g.Missing[0] != ActionsWrite {
		t.Fatalf("asked at read level: %+v", g)
	}
	if g := DiffGrant([]string{ActionsWrite}, map[string]string{"actions": "write"}, read); g.Ready || g.Next != GrantStepAccept {
		t.Fatalf("asked, not accepted: %+v", g)
	}
	if g := DiffGrant([]string{ActionsWrite}, nil, map[string]string{"actions": "write"}); !g.Ready {
		t.Fatalf("accepted: %+v", g)
	}
	if g := DiffGrant([]string{"actions"}, read, read); g.Ready {
		t.Fatalf("plain name is needed at the required write level: %+v", g)
	}
}
