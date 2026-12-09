package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/joblog"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

type fakeJobLog struct {
	res  joblog.Result
	err  error
	seen joblog.Query
	id   int64
}

func (f *fakeJobLog) Get(_ context.Context, id int64, q joblog.Query) (joblog.Result, error) {
	f.id, f.seen = id, q
	return f.res, f.err
}

func jobLogMux(svc JobLogService, role auth.Role) *http.ServeMux {
	mux := http.NewServeMux()
	Register(mux, Options{Version: "t", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), JobLog: svc, Authn: asRole(role)})
	return mux
}

// getJobLog answers 200 with steps and lines; step and from reach the service; a viewer may read (authUser).
func TestContractGetJobLog(t *testing.T) {
	n3, lines := 3, 2
	at := time.Date(2026, 12, 1, 10, 0, 5, 0, time.UTC)
	next := 2
	f := &fakeJobLog{res: joblog.Result{Available: true, Step: &n3, NextFrom: &next, Truncated: true,
		Steps: []joblog.StepView{{Number: 3, Name: "Test", State: "failed", Lines: &lines}},
		Lines: []joblog.Line{{N: 1, At: at, Kind: joblog.KindGroup, Text: "Run go test"}, {N: 2, Kind: joblog.KindError, Text: "boom"}}}}
	mux := jobLogMux(f, auth.RoleViewer)
	rec := do(mux, http.MethodGet, "/api/v1/jobs/7/log?step=3&from=1", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if f.id != 7 || f.seen.Step == nil || *f.seen.Step != 3 || f.seen.From != 1 {
		t.Fatalf("service got id=%d %+v", f.id, f.seen)
	}
	var body struct {
		Available bool `json:"available"`
		Step      int  `json:"step"`
		NextFrom  int  `json:"next_from"`
		Truncated bool `json:"truncated"`
		Steps     []struct {
			Number int
			Name   string
			State  string
			Lines  int
		}
		Lines []struct {
			N    int
			Kind string
			Text string
			At   *time.Time
		}
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if !body.Available || body.Step != 3 || body.NextFrom != 2 || !body.Truncated || len(body.Steps) != 1 || body.Steps[0].State != "failed" ||
		len(body.Lines) != 2 || body.Lines[1].Kind != "error" || body.Lines[0].At == nil || body.Lines[1].At != nil {
		t.Fatalf("body %s", rec.Body)
	}
}

// While the job runs: 200, available false, reason running, empty (not null) arrays.
func TestContractGetJobLogRunning(t *testing.T) {
	f := &fakeJobLog{res: joblog.Result{Reason: joblog.ReasonRunning}}
	rec := do(jobLogMux(f, auth.RoleViewer), http.MethodGet, "/api/v1/jobs/7/log", "")
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"available":false`) || !strings.Contains(rec.Body.String(), `"reason":"running"`) ||
		!strings.Contains(rec.Body.String(), `"lines":[]`) || !strings.Contains(rec.Body.String(), `"steps":[]`) {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if f.seen.Step != nil || f.seen.From != 0 {
		t.Fatalf("defaults %+v", f.seen)
	}
}

// actions: read missing: 409 needs_permission with the grant steps.
func TestContractGetJobLogNeedsPermission(t *testing.T) {
	f := &fakeJobLog{err: &joblog.NeedsPermissionError{Permission: "actions_read",
		Grant: repos.GrantView{Next: "ask", Missing: []string{"actions:read"}, InstallationID: 10}}}
	rec := do(jobLogMux(f, auth.RoleViewer), http.MethodGet, "/api/v1/jobs/7/log", "")
	if rec.Code != http.StatusConflict {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	var body struct {
		Error struct{ Code string }
		Grant struct {
			Grant struct {
				Ready   bool
				Next    string
				Missing []string
			}
		}
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body.Error.Code != "needs_permission" || body.Grant.Grant.Ready || body.Grant.Grant.Next != "ask" || len(body.Grant.Grant.Missing) != 1 {
		t.Fatalf("body %s", rec.Body)
	}
}

func TestContractGetJobLogErrors(t *testing.T) {
	for _, c := range []struct {
		name string
		err  error
		code int
		text string
		path string
	}{
		{"unknown job", joblog.ErrNotFound, http.StatusNotFound, "not_found", "/api/v1/jobs/7/log"},
		{"no installation", joblog.ErrNotServed, http.StatusConflict, "not_served", "/api/v1/jobs/7/log"},
		{"github down", errors.New("boom"), http.StatusBadGateway, "github_refused", "/api/v1/jobs/7/log"},
		{"bad step", nil, http.StatusBadRequest, "bad_request", "/api/v1/jobs/7/log?step=0"},
		{"bad from", nil, http.StatusBadRequest, "bad_request", "/api/v1/jobs/7/log?from=-1"},
	} {
		rec := do(jobLogMux(&fakeJobLog{err: c.err}, auth.RoleViewer), http.MethodGet, c.path, "")
		if rec.Code != c.code || !strings.Contains(rec.Body.String(), c.text) {
			t.Errorf("%s: %d %s", c.name, rec.Code, rec.Body)
		}
	}
}

// Without a service the route is not served yet (501), as for every unwired port route.
func TestContractGetJobLogNotWired(t *testing.T) {
	rec := do(jobLogMux(nil, auth.RoleViewer), http.MethodGet, "/api/v1/jobs/7/log", "")
	if rec.Code != http.StatusNotImplemented {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
}

// A 401 raised below the session check must not reach the console as "signed out": the middleware alone
// decides the session, so a service answering unauthenticated is a server fault (LOOK232).
func TestContractGetJobLogServiceUnauthenticatedIsNot401(t *testing.T) {
	for _, err := range []error{auth.ErrUnauthenticated, auth.ErrGitHubSessionExpired, fmt.Errorf("grant: %w", auth.ErrUnauthenticated)} {
		rec := do(jobLogMux(&fakeJobLog{err: err}, auth.RoleViewer), http.MethodGet, "/api/v1/jobs/7/log", "")
		if rec.Code != http.StatusInternalServerError || strings.Contains(rec.Body.String(), "unauthenticated") || strings.Contains(rec.Body.String(), "session_expired") {
			t.Errorf("%v: %d %s", err, rec.Code, rec.Body)
		}
	}
}
