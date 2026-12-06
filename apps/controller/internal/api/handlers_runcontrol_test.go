package api

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runctl"
)

type fakeRunControl struct {
	err    error
	calls  []string
	scope  string
	jobID  int64
	debug  bool
	checks runctl.CommitChecks
}

func (f *fakeRunControl) Rerun(_ context.Context, _ auth.Principal, _ audit.Actor, id int64, scope string, jobID int64, debug bool) (runctl.Result, error) {
	f.calls = append(f.calls, "rerun-run")
	f.scope, f.jobID, f.debug = scope, jobID, debug
	return runctl.Result{RunID: id, JobID: jobID, Attempt: 2}, f.err
}

func (f *fakeRunControl) ForceCancelRun(_ context.Context, _ auth.Principal, _ audit.Actor, id int64) (runctl.Result, error) {
	f.calls = append(f.calls, "force-cancel")
	return runctl.Result{RunID: id}, f.err
}

func (f *fakeRunControl) Checks(_ context.Context, sha, repo string) (runctl.CommitChecks, error) {
	f.calls = append(f.calls, "checks:"+sha+":"+repo)
	return f.checks, f.err
}

func (f *fakeRunControl) RerunJob(_ context.Context, _ auth.Principal, _ audit.Actor, id int64, _ bool) (runctl.Result, error) {
	f.calls = append(f.calls, "rerun")
	return runctl.Result{RunID: 500, JobID: id}, f.err
}

func (f *fakeRunControl) CancelRun(_ context.Context, _ auth.Principal, _ audit.Actor, id int64) (runctl.Result, error) {
	f.calls = append(f.calls, "cancel")
	return runctl.Result{RunID: id}, f.err
}

func runControlMux(svc RunControlService, role auth.Role) *http.ServeMux {
	mux := http.NewServeMux()
	Register(mux, Options{Version: "t", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), RunControl: svc, Authn: asRole(role)})
	return mux
}

func TestRunControlAccepted(t *testing.T) {
	f := &fakeRunControl{}
	mux := runControlMux(f, auth.RoleAdmin)
	rec := do(mux, http.MethodPost, "/api/v1/jobs/7/rerun", "")
	if rec.Code != http.StatusAccepted || !strings.Contains(rec.Body.String(), `"accepted":true`) || !strings.Contains(rec.Body.String(), `"job_id":7`) {
		t.Fatalf("rerun %d %s", rec.Code, rec.Body)
	}
	rec = do(mux, http.MethodPost, "/api/v1/runs/500/cancel", "")
	if rec.Code != http.StatusAccepted || !strings.Contains(rec.Body.String(), `"run_id":500`) {
		t.Fatalf("cancel %d %s", rec.Code, rec.Body)
	}
	if strings.Join(f.calls, ",") != "rerun,cancel" {
		t.Fatalf("calls %v", f.calls)
	}
}

// Owner D187: without the optional permission the answer is 409 with the grant steps for the console.
func TestRunControlNeedsPermission(t *testing.T) {
	f := &fakeRunControl{err: &runctl.NeedsPermissionError{Permission: "actions_write",
		Grant: repos.GrantView{Next: "ask", Missing: []string{"actions:write"}, InstallationID: 10}}}
	mux := runControlMux(f, auth.RoleAdmin)
	for _, path := range []string{"/api/v1/jobs/7/rerun", "/api/v1/runs/500/cancel"} {
		rec := do(mux, http.MethodPost, path, "")
		if rec.Code != http.StatusConflict {
			t.Fatalf("%s: %d %s", path, rec.Code, rec.Body)
		}
		var body struct {
			Error struct{ Code string }
			Grant struct {
				Permission string
				Grant      struct {
					Ready   bool
					Next    string
					Missing []string
				}
			}
		}
		if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
			t.Fatal(err)
		}
		if body.Error.Code != "needs_permission" || body.Grant.Permission != "actions_write" || body.Grant.Grant.Ready ||
			body.Grant.Grant.Next != "ask" || len(body.Grant.Grant.Missing) != 1 {
			t.Fatalf("%s: %s", path, rec.Body)
		}
	}
}

func TestRunControlErrors(t *testing.T) {
	f := &fakeRunControl{err: runctl.ErrNotFound}
	mux := runControlMux(f, auth.RoleAdmin)
	if rec := do(mux, http.MethodPost, "/api/v1/jobs/7/rerun", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("not found: %d %s", rec.Code, rec.Body)
	}
	if rec := do(mux, http.MethodPost, "/api/v1/runs/abc/cancel", ""); rec.Code != http.StatusBadRequest {
		t.Fatalf("bad id: %d %s", rec.Code, rec.Body)
	}
	f.err = io.ErrUnexpectedEOF
	if rec := do(mux, http.MethodPost, "/api/v1/runs/500/cancel", ""); rec.Code != http.StatusBadGateway || strings.Contains(rec.Body.String(), "EOF") {
		t.Fatalf("github failure: %d %s", rec.Code, rec.Body)
	}
	// a viewer may not press the buttons
	if rec := do(runControlMux(f, auth.RoleViewer), http.MethodPost, "/api/v1/runs/500/cancel", ""); rec.Code != http.StatusForbidden {
		t.Fatalf("viewer: %d", rec.Code)
	}
	// no service wired: not built yet
	if rec := do(runControlMux(nil, auth.RoleAdmin), http.MethodPost, "/api/v1/jobs/7/rerun", ""); rec.Code != http.StatusNotImplemented {
		t.Fatalf("unwired: %d", rec.Code)
	}
}
