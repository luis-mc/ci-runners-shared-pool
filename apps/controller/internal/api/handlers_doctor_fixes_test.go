package api

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/fixes"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/leftovers"
)

type fixBackendFake struct{ calls []string }

func (b *fixBackendFake) Supports(string) bool { return true }
func (b *fixBackendFake) Resume(_ context.Context, _, id string) error {
	b.calls = append(b.calls, "resume "+id)
	return nil
}
func (b *fixBackendFake) RestartAgent(context.Context, string, string) error { return nil }
func (b *fixBackendFake) ReconnectViaPeer(_ context.Context, _, id string) error {
	b.calls = append(b.calls, "reconnect "+id)
	return nil
}
func (b *fixBackendFake) StartEngine(context.Context, string, string) error {
	return fixes.ErrNotSupported
}
func (b *fixBackendFake) CleanDisk(context.Context, string, string) error { return nil }
func (b *fixBackendFake) RerunJob(context.Context, string, string) error  { return nil }
func (b *fixBackendFake) RemoveLeftovers(_ context.Context, _, id string, refs []leftovers.Ref) ([]leftovers.Result, error) {
	b.calls = append(b.calls, "leftovers "+id)
	var out []leftovers.Result
	for _, r := range refs {
		out = append(out, leftovers.Result{Kind: r.Kind, Name: r.Name, Outcome: leftovers.Removed})
	}
	return out, nil
}
func (b *fixBackendFake) RemoveGitHubRunner(context.Context, string, doctor.ActionArgs) error {
	return nil
}
func (b *fixBackendFake) RemoveRunnerRecord(context.Context, string, string) error { return nil }

type auditSink struct{ actions []string }

func (a *auditSink) Record(_ context.Context, _ audit.Actor, action string, _ audit.Target, _ map[string]any) error {
	a.actions = append(a.actions, action)
	return nil
}
func (a *auditSink) RecordRefused(ctx context.Context, actor audit.Actor, action string, t audit.Target, d map[string]any) error {
	return a.Record(ctx, actor, action, t, d)
}

func fixesMux(t *testing.T, role auth.Role) (*http.ServeMux, *fixBackendFake, *auditSink, *fixes.Engine) {
	t.Helper()
	reg := doctor.NewRegistry()
	reg.Register(doctor.NewCheck("machine.online", doctor.GroupMachine, 1, false, func(context.Context, doctor.Env) []doctor.Finding {
		return []doctor.Finding{{Subject: doctor.Subject{Kind: "machine", ID: "m1", Name: "Mac mini"}, Severity: doctor.Fail, Title: "Mac mini is offline", Fix: doctor.Fix{Text: "x"}}}
	}))
	eng := &doctor.Engine{Registry: reg, Store: doctor.NewMemStore(), Env: func(context.Context) (doctor.Env, error) { return doctor.Env{}, nil },
		Decorate: fixes.Decorator(func(string) bool { return true })}
	if _, err := eng.Run(context.Background(), doctor.Scope{}, doctor.TriggerWeb, "t"); err != nil {
		t.Fatal(err)
	}
	be, au := &fixBackendFake{}, &auditSink{}
	fe := &fixes.Engine{Findings: fixes.DoctorFindings{Engine: eng}, Backend: be, Audit: au}
	mux := http.NewServeMux()
	Register(mux, Options{Version: "t", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)),
		Doctor: &doctor.Service{Engine: eng}, DoctorFixes: fe, Authn: asRole(role)})
	return mux, be, au, fe
}

func postFix(mux *http.ServeMux, path, body string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequestWithContext(context.Background(), http.MethodPost, path, strings.NewReader(body)))
	return rec
}

func TestDoctorFindingCarriesButtonManualAndId(t *testing.T) {
	mux, _, _, _ := fixesMux(t, auth.RoleOwner)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/api/v1/doctor/findings", nil))
	var list gen.DoctorFindingList
	_ = json.Unmarshal(rec.Body.Bytes(), &list)
	if len(list.Items) != 1 {
		t.Fatalf("list = %s", rec.Body)
	}
	f := list.Items[0]
	if f.FindingId == nil || *f.FindingId != "machine.online:m1" || f.Action == nil || f.Action.Id != gen.DoctorFindingActionIdReconnectViaPeer {
		t.Fatalf("finding = %+v", f)
	}
	if f.Manual == nil || len(*f.Manual) != 3 {
		t.Fatalf("manual = %+v", f.Manual)
	}
}

func TestStartDoctorFixEndToEnd(t *testing.T) {
	mux, be, au, fe := fixesMux(t, auth.RoleAdmin)
	rec := postFix(mux, "/api/v1/doctor/fixes", `{"finding_id":"machine.online:m1","action_id":"reconnect_via_peer"}`)
	if rec.Code != http.StatusAccepted {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	var fx gen.DoctorFix
	_ = json.Unmarshal(rec.Body.Bytes(), &fx)
	fe.Wait()
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/api/v1/doctor/fixes/"+fx.Id, nil))
	var got gen.DoctorFix
	_ = json.Unmarshal(rec.Body.Bytes(), &got)
	// The fake machine stays offline, so the re-check says why and the fix is failed, not done.
	if rec.Code != 200 || got.State != gen.DoctorFixStateFailed || got.Message == "" || got.Progress.Total != 1 {
		t.Fatalf("fix = %d %+v", rec.Code, got)
	}
	if len(be.calls) != 1 || len(au.actions) != 1 {
		t.Fatalf("calls %v audit %v", be.calls, au.actions)
	}
}

func TestStartDoctorFixRefusals(t *testing.T) {
	mux, be, _, _ := fixesMux(t, auth.RoleAdmin)
	for name, c := range map[string]struct {
		body string
		code int
	}{
		"another action":    {`{"finding_id":"machine.online:m1","action_id":"resume_machine"}`, http.StatusConflict},
		"not latest":        {`{"finding_id":"machine.online:nope","action_id":"reconnect_via_peer"}`, http.StatusConflict},
		"bad id":            {`{"finding_id":"x","action_id":"reconnect_via_peer"}`, http.StatusBadRequest},
		"outside allowlist": {`{"finding_id":"machine.online:m1","action_id":"run_command"}`, http.StatusBadRequest},
	} {
		if rec := postFix(mux, "/api/v1/doctor/fixes", c.body); rec.Code != c.code {
			t.Errorf("%s: status %d: %s", name, rec.Code, rec.Body)
		}
	}
	if len(be.calls) != 0 {
		t.Fatalf("a refused fix reached the backend: %v", be.calls)
	}
}

func TestDoctorFixNeedsAdminAndExistingId(t *testing.T) {
	mux, _, _, _ := fixesMux(t, auth.RoleViewer)
	if rec := postFix(mux, "/api/v1/doctor/fixes", `{"finding_id":"machine.online:m1","action_id":"reconnect_via_peer"}`); rec.Code != http.StatusForbidden {
		t.Fatalf("viewer: status %d", rec.Code)
	}
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/api/v1/doctor/fixes/nope", nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("status %d", rec.Code)
	}
}

func TestDoctorLeftoversPoolWide(t *testing.T) {
	mux, be, au, fe := fixesMux(t, auth.RoleAdmin)
	body := `{"items":[{"machine_id":"m1","kind":"folder","name":"/a"},{"machine_id":"m2","kind":"service","name":"svc"}]}`
	rec := postFix(mux, "/api/v1/doctor/leftovers/remove", body)
	if rec.Code != http.StatusConflict {
		t.Fatalf("without confirm: status %d: %s", rec.Code, rec.Body)
	}
	assertEnvelope(t, rec, CodeNeedsConfirmation)
	rec = postFix(mux, "/api/v1/doctor/leftovers/remove?confirm=true", body)
	if rec.Code != http.StatusAccepted {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	var fx gen.DoctorFix
	_ = json.Unmarshal(rec.Body.Bytes(), &fx)
	if fx.Progress.Total != 2 {
		t.Fatalf("fix = %+v", fx)
	}
	fe.Wait()
	if len(be.calls) != 2 || len(au.actions) != 1 || au.actions[0] != fixes.ActionAuditPool {
		t.Fatalf("calls %v audit %v", be.calls, au.actions)
	}
}

func TestDoctorFixRoutesAre501WithoutAnEngine(t *testing.T) {
	mux := http.NewServeMux()
	Register(mux, Options{Version: "t", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Authn: asRole(auth.RoleOwner)})
	if rec := postFix(mux, "/api/v1/doctor/fixes", `{"finding_id":"a:b","action_id":"clean_disk"}`); rec.Code != http.StatusNotImplemented {
		t.Fatalf("status %d", rec.Code)
	}
}

// Guard 4 at the API: a fix on a machine that already has one running is a 409, not a 500.
func TestBusyFixIs409(t *testing.T) {
	if code, _ := fixFail(fmt.Errorf("wrapped: %w", fixes.ErrBusy)); code != http.StatusConflict {
		t.Fatalf("status %d", code)
	}
}
