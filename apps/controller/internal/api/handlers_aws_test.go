package api

// CRSP881: the AWS connection routes against a fake cloud. No test makes an AWS call.

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

func awsMux(t *testing.T) (*http.ServeMux, *aws.FakeCloud) {
	t.Helper()
	f := &aws.FakeCloud{Controller: "ctl1", Account: "111122223333"}
	svc := &aws.Service{Store: &aws.Store{Secrets: secrets.NewMemory()}, ControllerID: "ctl1", Version: "test",
		Deps: aws.Deps{Creds: f, STS: f, EC2: f, Now: func() time.Time { return time.Date(2027, 1, 1, 10, 0, 0, 0, time.UTC) }}}
	mux := http.NewServeMux()
	Register(mux, Options{Version: "test", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Authn: asRole(auth.RoleOwner), Aws: svc})
	return mux, f
}

func awsCall(mux *http.ServeMux, method, body string) (int, map[string]any) {
	req := httptest.NewRequestWithContext(context.Background(), method, "/api/v1/aws/connection", bytes.NewReader([]byte(body)))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	var out map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	return rec.Code, out
}

func TestAwsConnectionFlow(t *testing.T) {
	mux, _ := awsMux(t)
	if code, b := awsCall(mux, http.MethodGet, ""); code != 200 || b["state"] != "not_connected" {
		t.Fatalf("first read: %d %v", code, b)
	}
	code, b := awsCall(mux, http.MethodPost, `{"region":"eu-west-1","limits":{"max_runners":3,"monthly_usd":25}}`)
	if code != 202 || b["state"] != "connecting" {
		t.Fatalf("begin: %d %v", code, b)
	}
	stack, _ := b["stack"].(map[string]any)
	if stack == nil || !strings.Contains(stack["body"].(string), "crsp-controller=ctl1") || stack["name"] != "crsp-aws-ctl1.yaml" {
		t.Fatalf("stack %v", stack)
	}
	if l, _ := b["limits"].(map[string]any); l["max_runners"] != float64(3) || l["monthly_usd"] != float64(25) {
		t.Errorf("limits %v", b["limits"])
	}
	// A reload while connecting gives the stack file again.
	if _, g := awsCall(mux, http.MethodGet, ""); g["stack"] == nil || g["state"] != "connecting" {
		t.Errorf("reload while connecting: %v", g)
	}
	ca := strings.Split(strings.Split(stack["body"].(string), "ca=")[1], "'")[0]
	cs := aws.ConnString{Account: "111122223333", Region: "eu-west-1", Role: "r", Anchor: "a", Profile: "p", Controller: "ctl1", CA: ca}.String()
	code, b = awsCall(mux, http.MethodPost, `{"region":"eu-west-1","connection_string":"`+cs+`"}`)
	if code != 202 || b["state"] != "connected" || b["account_last4"] != "3333" {
		t.Fatalf("complete: %d %v", code, b)
	}
	if cks, _ := b["checks"].([]any); len(cks) != 7 {
		t.Errorf("checks %v", b["checks"])
	}
	if raw, _ := json.Marshal(b); strings.Contains(string(raw), "111122223333") || strings.Contains(string(raw), "fake-secret") {
		t.Error("the answer carries the account or a credential")
	}
	if code, _ = awsCall(mux, http.MethodPost, `{"region":"eu-west-1"}`); code != http.StatusConflict {
		t.Errorf("connect while connected: %d", code)
	}
	if code, b = awsCall(mux, http.MethodPost, `{"region":"eu-west-1","recheck":true}`); code != 202 || b["state"] != "connected" {
		t.Errorf("recheck: %d %v", code, b)
	}
	if code, b = awsCall(mux, http.MethodDelete, ""); code != 200 || b["state"] != "not_connected" {
		t.Errorf("disconnect: %d %v", code, b)
	}
	if code, _ = awsCall(mux, http.MethodDelete, ""); code != http.StatusNotFound {
		t.Errorf("second disconnect: %d", code)
	}
}

func TestAwsWrongConnectionStringIsABadRequestInPlainWords(t *testing.T) {
	mux, _ := awsMux(t)
	awsCall(mux, http.MethodPost, `{"region":"eu-west-1"}`)
	code, b := awsCall(mux, http.MethodPost, `{"region":"eu-west-1","connection_string":"v=1;account=a"}`)
	if code != 400 {
		t.Fatalf("%d %v", code, b)
	}
	msg, _ := json.Marshal(b)
	if !strings.Contains(string(msg), "ConnectionString") {
		t.Errorf("the words do not say what to copy: %s", msg)
	}
}

func TestAwsConnectionFailedChecksAreShown(t *testing.T) {
	mux, f := awsMux(t)
	_, b := awsCall(mux, http.MethodPost, `{"region":"eu-west-1"}`)
	ca := strings.Split(strings.Split(b["stack"].(map[string]any)["body"].(string), "ca=")[1], "'")[0]
	f.DenyAll = true
	cs := aws.ConnString{Account: "111122223333", Region: "eu-west-1", Role: "r", Anchor: "a", Profile: "p", Controller: "ctl1", CA: ca}.String()
	_, b = awsCall(mux, http.MethodPost, `{"region":"eu-west-1","connection_string":"`+cs+`"}`)
	if b["state"] != "failed" || b["reason"] == nil {
		t.Fatalf("%v", b)
	}
}
