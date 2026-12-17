package github

import (
	"context"
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestMergePullRequest(t *testing.T) { // LOOK434, D805
	ctx := context.Background()
	cases := []struct {
		name   string
		status int
		body   string
		want   MergeResult
		fails  bool
	}{
		{"merged", 200, `{"merged":true,"message":"Pull Request successfully merged"}`, MergeResult{Merged: true, Message: "Pull Request successfully merged"}, false},
		{"review", 405, `{"message":"At least 1 approving review is required by reviewers with write access."}`, MergeResult{NeedsReview: true, Message: "At least 1 approving review is required by reviewers with write access."}, false},
		{"not permitted", 403, `{"message":"Resource not accessible by integration"}`, MergeResult{}, true},
		{"gone", 404, `{"message":"Not Found"}`, MergeResult{}, true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			c, hits, mu := frontEnv(t, func(*http.Request) (int, string) { return tc.status, tc.body })
			got, err := c.MergePullRequest(ctx, 10, "alice", "demo", 7)
			if (err != nil) != tc.fails || got != tc.want {
				t.Fatalf("got %+v, %v; want %+v (fails %v)", got, err, tc.want, tc.fails)
			}
			mu.Lock()
			defer mu.Unlock()
			if len(*hits) != 1 || (*hits)[0].line != "PUT /repos/alice/demo/pulls/7/merge" {
				t.Errorf("calls %+v", *hits)
			}
		})
	}
}

func TestDispatchAndReadTestJob(t *testing.T) { // LOOK434, D800
	ctx := context.Background()
	since := time.Date(2026, 12, 17, 6, 0, 0, 0, time.UTC)
	c, hits, mu := frontEnv(t, func(r *http.Request) (int, string) {
		if r.Method == http.MethodPost {
			return http.StatusNoContent, ``
		}
		return 200, `{"workflow_runs":[
		 {"id":1,"status":"completed","conclusion":"success","created_at":"2026-12-17T05:00:00Z","html_url":"old"},
		 {"id":2,"status":"in_progress","conclusion":"","created_at":"2026-12-17T06:00:05Z","html_url":"u2"},
		 {"id":3,"status":"completed","conclusion":"success","created_at":"2026-12-17T06:00:09Z","html_url":"u3"}]}`
	})
	if err := c.DispatchTestJob(ctx, 10, "alice", "demo", "main", "build-1"); err != nil {
		t.Fatal(err)
	}
	run, ok, err := c.LatestTestRun(ctx, 10, "alice", "demo", since)
	if err != nil || !ok || run.ID != 3 || run.Conclusion != "success" {
		t.Fatalf("%+v %v %v", run, ok, err)
	}
	mu.Lock()
	defer mu.Unlock()
	h := *hits
	if len(h) != 2 || h[0].line != "POST /repos/alice/demo/actions/workflows/"+TestWorkflowFile+"/dispatches" ||
		!strings.Contains(h[0].body, `"machine":"build-1"`) || !strings.Contains(h[0].body, `"ref":"main"`) {
		t.Errorf("dispatch %+v", h)
	}
	if h[1].line != "GET /repos/alice/demo/actions/workflows/"+TestWorkflowFile+"/runs" {
		t.Errorf("read %+v", h[1])
	}
}
