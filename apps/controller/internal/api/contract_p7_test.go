package api

// Contract test of port task P7: the run actions and the checks of a commit.

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runctl"
)

func TestP7RerunRunAnswers(t *testing.T) {
	f := &fakeRunControl{}
	mux := runControlMux(f, auth.RoleAdmin)
	rec := do(mux, http.MethodPost, "/api/v1/runs/500/rerun", `{"scope":"job","job_id":7,"debug":true}`)
	if rec.Code != http.StatusAccepted {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	var out struct {
		Accepted bool  `json:"accepted"`
		Attempt  int   `json:"attempt"`
		RunID    int64 `json:"run_id"`
		JobID    int64 `json:"job_id"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil || !out.Accepted || out.Attempt != 2 || out.RunID != 500 || out.JobID != 7 {
		t.Fatalf("%s %v", rec.Body, err)
	}
	if f.scope != "job" || f.jobID != 7 || !f.debug {
		t.Fatalf("service saw %q %d %v", f.scope, f.jobID, f.debug)
	}
	if rec := do(mux, http.MethodPost, "/api/v1/runs/abc/rerun", `{"scope":"all"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("bad id: %d", rec.Code)
	}
}

func TestP7RerunRunErrors(t *testing.T) {
	f := &fakeRunControl{err: runctl.ErrInvalid}
	mux := runControlMux(f, auth.RoleAdmin)
	if rec := do(mux, http.MethodPost, "/api/v1/runs/500/rerun", `{"scope":"job"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("invalid: %d %s", rec.Code, rec.Body)
	}
	f.err = runctl.ErrNotFound
	if rec := do(mux, http.MethodPost, "/api/v1/runs/500/rerun", `{"scope":"all"}`); rec.Code != http.StatusNotFound {
		t.Fatalf("not found: %d", rec.Code)
	}
	if rec := do(runControlMux(f, auth.RoleViewer), http.MethodPost, "/api/v1/runs/500/rerun", `{"scope":"all"}`); rec.Code != http.StatusForbidden {
		t.Fatalf("viewer: %d", rec.Code)
	}
	if rec := do(runControlMux(nil, auth.RoleAdmin), http.MethodPost, "/api/v1/runs/500/rerun", `{"scope":"all"}`); rec.Code != http.StatusNotImplemented {
		t.Fatalf("unwired: %d", rec.Code)
	}
}

func TestP7NeedsPermissionOnBothWrites(t *testing.T) {
	f := &fakeRunControl{err: &runctl.NeedsPermissionError{Permission: "actions_write",
		Grant: repos.GrantView{Next: "ask", Missing: []string{"actions:write"}, InstallationID: 10}}}
	mux := runControlMux(f, auth.RoleAdmin)
	for path, body := range map[string]string{"/api/v1/runs/500/rerun": `{"scope":"failed"}`, "/api/v1/runs/500/force-cancel": ""} {
		rec := do(mux, http.MethodPost, path, body)
		if rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), `"needs_permission"`) || !strings.Contains(rec.Body.String(), `"actions_write"`) {
			t.Fatalf("%s: %d %s", path, rec.Code, rec.Body)
		}
	}
}

func TestP7ForceCancel(t *testing.T) {
	f := &fakeRunControl{}
	mux := runControlMux(f, auth.RoleAdmin)
	rec := do(mux, http.MethodPost, "/api/v1/runs/500/force-cancel", "")
	if rec.Code != http.StatusAccepted || !strings.Contains(rec.Body.String(), `"run_id":500`) || strings.Contains(rec.Body.String(), `"attempt"`) {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if rec := do(mux, http.MethodPost, "/api/v1/runs/x/force-cancel", ""); rec.Code != http.StatusBadRequest {
		t.Fatalf("bad id: %d", rec.Code)
	}
	if rec := do(runControlMux(f, auth.RoleViewer), http.MethodPost, "/api/v1/runs/500/force-cancel", ""); rec.Code != http.StatusForbidden {
		t.Fatalf("viewer: %d", rec.Code)
	}
}

func TestP7RerunJobDebug(t *testing.T) {
	f := &fakeRunControl{}
	rec := do(runControlMux(f, auth.RoleAdmin), http.MethodPost, "/api/v1/jobs/7/rerun", `{"debug":true}`)
	if rec.Code != http.StatusAccepted {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
}

func TestP7CommitChecks(t *testing.T) {
	yes := true
	f := &fakeRunControl{checks: runctl.CommitChecks{
		SHA: "abc1234", Repository: "alice/demo", Branch: "main", Message: "Fix it", Mergeable: &yes, RequiredKnown: false,
		PullRequest:        &runctl.CommitPullRequest{Number: 5, Title: "T", URL: "https://example.test/pr/5"},
		MissingPermissions: []string{"administration_read"},
		Items: []runctl.Check{
			{Name: "test", State: runctl.CheckFailed, Where: "build-02", Seconds: 72, RunID: 500, JobID: 7, Note: "2 failed"},
			{Name: "codecov", State: runctl.CheckRunning, External: true},
		},
	}}
	mux := runControlMux(f, auth.RoleViewer) // any signed-in user may read
	rec := do(mux, http.MethodGet, "/api/v1/commits/abc1234/checks?repository=alice/demo", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	var out struct {
		Sha           string   `json:"sha"`
		Repository    string   `json:"repository"`
		RequiredKnown bool     `json:"required_known"`
		Missing       []string `json:"missing_permissions"`
		PullRequest   struct {
			Number int `json:"number"`
		} `json:"pull_request"`
		Items []struct {
			Name     string `json:"name"`
			State    string `json:"state"`
			External bool   `json:"external"`
			Required bool   `json:"required"`
			Seconds  int    `json:"seconds"`
			JobID    int64  `json:"job_id"`
			Note     string `json:"note"`
		} `json:"items"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out.Sha != "abc1234" || out.RequiredKnown || len(out.Missing) != 1 || out.PullRequest.Number != 5 || len(out.Items) != 2 ||
		out.Items[0].State != "failed" || out.Items[0].JobID != 7 || out.Items[0].Seconds != 72 || out.Items[0].Note != "2 failed" || !out.Items[1].External {
		t.Fatalf("%s", rec.Body)
	}
	if f.calls[len(f.calls)-1] != "checks:abc1234:alice/demo" {
		t.Fatalf("calls %v", f.calls)
	}
}

func TestP7CommitChecksErrors(t *testing.T) {
	f := &fakeRunControl{err: runctl.ErrNotFound}
	mux := runControlMux(f, auth.RoleViewer)
	if rec := do(mux, http.MethodGet, "/api/v1/commits/abc1234/checks", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("unknown commit: %d %s", rec.Code, rec.Body)
	}
	if rec := do(mux, http.MethodGet, "/api/v1/commits/nothex/checks", ""); rec.Code != http.StatusBadRequest {
		t.Fatalf("bad sha: %d", rec.Code)
	}
	if rec := do(mux, http.MethodGet, "/api/v1/commits/abc1234/checks?repository=nope", ""); rec.Code != http.StatusBadRequest {
		t.Fatalf("bad repository: %d", rec.Code)
	}
	if rec := do(runControlMux(nil, auth.RoleViewer), http.MethodGet, "/api/v1/commits/abc1234/checks", ""); rec.Code != http.StatusNotImplemented {
		t.Fatalf("unwired: %d", rec.Code)
	}
}
