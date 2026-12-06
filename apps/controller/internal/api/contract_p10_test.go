package api

// Port round 1, task P10: the send_test_webhook fix runs through POST /api/v1/doctor/fixes, and the
// github.webhook finding carries its button, its busy words and its steps by hand.

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/fixes"
)

type webhookBackendFake struct {
	fixBackendFake
	sent int
	err  error
}

func (b *webhookBackendFake) SendTestWebhook(context.Context, string) error {
	b.sent++
	return b.err
}

func webhookMux(t *testing.T, role auth.Role, be *webhookBackendFake) (*http.ServeMux, *auditSink, *fixes.Engine) {
	t.Helper()
	reg := doctor.NewRegistry()
	reg.Register(doctor.NewCheck("github.webhook", doctor.GroupGitHub, 1, false, func(context.Context, doctor.Env) []doctor.Finding {
		return []doctor.Finding{{Subject: doctor.Subject{Kind: "controller", ID: "controller", Name: "Controller"}, Severity: doctor.Warn,
			Title: "2 of 3 recent webhook deliveries failed", Fix: doctor.Fix{Text: "x"}}}
	}))
	eng := &doctor.Engine{Registry: reg, Store: doctor.NewMemStore(), Env: func(context.Context) (doctor.Env, error) { return doctor.Env{}, nil },
		Decorate: fixes.Decorator(func(string) bool { return true })}
	if _, err := eng.Run(context.Background(), doctor.Scope{}, doctor.TriggerWeb, "t"); err != nil {
		t.Fatal(err)
	}
	au := &auditSink{}
	fe := &fixes.Engine{Findings: fixes.DoctorFindings{Engine: eng}, Backend: be, Audit: au}
	mux := http.NewServeMux()
	Register(mux, Options{Version: "t", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)),
		Doctor: &doctor.Service{Engine: eng}, DoctorFixes: fe, Authn: asRole(role)})
	return mux, au, fe
}

func TestP10WebhookFindingCarriesTheTestDelivery(t *testing.T) {
	mux, _, _ := webhookMux(t, auth.RoleOwner, &webhookBackendFake{})
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/api/v1/doctor/findings", nil))
	var list gen.DoctorFindingList
	_ = json.Unmarshal(rec.Body.Bytes(), &list)
	if len(list.Items) != 1 {
		t.Fatalf("list = %s", rec.Body)
	}
	f := list.Items[0]
	if f.Action == nil || f.Action.Id != gen.DoctorFindingActionIdSendTestWebhook || f.Action.Label != "Send a test delivery" {
		t.Fatalf("action = %+v", f.Action)
	}
	if f.Manual == nil || len(*f.Manual) != 3 {
		t.Fatalf("manual = %+v", f.Manual)
	}
}

func TestP10SendTestWebhookEndToEnd(t *testing.T) {
	be := &webhookBackendFake{}
	mux, au, fe := webhookMux(t, auth.RoleAdmin, be)
	rec := postFix(mux, "/api/v1/doctor/fixes", `{"finding_id":"github.webhook:controller","action_id":"send_test_webhook"}`)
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
	if rec.Code != 200 || got.State != gen.DoctorFixStateDone || got.Progress.Done != 1 || got.Message == "" {
		t.Fatalf("fix = %d %+v", rec.Code, got)
	}
	if be.sent != 1 || len(au.actions) != 1 || au.actions[0] != "doctor.fix_send_test_webhook" {
		t.Fatalf("sent %d audit %v", be.sent, au.actions)
	}
}

func TestP10SendTestWebhookFailureAndRole(t *testing.T) {
	be := &webhookBackendFake{err: io.ErrUnexpectedEOF}
	mux, _, fe := webhookMux(t, auth.RoleAdmin, be)
	rec := postFix(mux, "/api/v1/doctor/fixes", `{"finding_id":"github.webhook:controller","action_id":"send_test_webhook"}`)
	if rec.Code != http.StatusAccepted {
		t.Fatalf("status %d", rec.Code)
	}
	var fx gen.DoctorFix
	_ = json.Unmarshal(rec.Body.Bytes(), &fx)
	fe.Wait()
	got, _ := fe.Get(fx.Id)
	if got.State != fixes.Failed || got.Message == "" {
		t.Fatalf("fix = %+v", got)
	}
	// A viewer may not start a fix (authz.go: admin only).
	vmux, _, _ := webhookMux(t, auth.RoleViewer, &webhookBackendFake{})
	if rec := postFix(vmux, "/api/v1/doctor/fixes", `{"finding_id":"github.webhook:controller","action_id":"send_test_webhook"}`); rec.Code != http.StatusForbidden {
		t.Fatalf("viewer status %d", rec.Code)
	}
}
