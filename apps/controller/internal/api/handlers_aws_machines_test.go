package api

// CRSP883: the AWS machine routes against a fake cloud. No test makes an AWS call.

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

type awsPoolStub struct{ busy bool }

func (p *awsPoolStub) Busy(context.Context, string) bool { return p.busy }

func awsFleetMux(t *testing.T, role auth.Role) (*http.ServeMux, *awsPoolStub) {
	t.Helper()
	f := &aws.FakeCloud{Controller: "ctl1", Account: "111122223333"}
	pool := &awsPoolStub{}
	svc := &aws.Service{Store: &aws.Store{Secrets: secrets.NewMemory()}, ControllerID: "ctl1", Version: "test", Pool: pool,
		Join: func(context.Context, string) (string, error) { return "#!/bin/sh\n", nil },
		Deps: aws.Deps{Creds: f, STS: f, EC2: f, Now: func() time.Time { return time.Date(2027, 1, 1, 10, 0, 0, 0, time.UTC) }}}
	mux := http.NewServeMux()
	Register(mux, Options{Version: "test", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Authn: asRole(role), Aws: svc})
	return mux, pool
}

func awsPath(mux *http.ServeMux, method, path, body string) (int, map[string]any) {
	req := httptest.NewRequestWithContext(context.Background(), method, path, bytes.NewReader([]byte(body)))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	var out map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	return rec.Code, out
}

func connectedMux(t *testing.T) (*http.ServeMux, *awsPoolStub) {
	t.Helper()
	mux, pool := awsFleetMux(t, auth.RoleOwner)
	_, b := awsCall(mux, http.MethodPost, `{"region":"eu-west-1"}`)
	ca := strings.Split(strings.Split(b["stack"].(map[string]any)["body"].(string), "ca=")[1], "'")[0]
	cs := aws.ConnString{Account: "111122223333", Region: "eu-west-1", Role: "r", Anchor: "a", Profile: "p", Controller: "ctl1", CA: ca}.String()
	if code, b := awsCall(mux, http.MethodPost, `{"region":"eu-west-1","connection_string":"`+cs+`"}`); code != 202 || b["state"] != "connected" {
		t.Fatalf("connect: %d %v", code, b)
	}
	return mux, pool
}

func TestAwsMachineRoutesFlow(t *testing.T) {
	mux, pool := connectedMux(t)
	code, b := awsPath(mux, http.MethodGet, "/api/v1/aws/machines", "")
	if code != 200 || len(b["items"].([]any)) != 0 || b["monthly_usd"] != float64(20) {
		t.Fatalf("empty list: %d %v", code, b)
	}
	code, b = awsPath(mux, http.MethodPost, "/api/v1/aws/machines", `{"name":"box","type":"c7a.xlarge","system":"linux-x64"}`)
	if code != 202 || b["state"] != "starting" || b["kind"] != "cloud" || b["name"] != "box" {
		t.Fatalf("launch: %d %v", code, b)
	}
	id := b["id"].(string)
	if raw, _ := json.Marshal(b); strings.Contains(string(raw), "111122223333") {
		t.Error("the answer carries the account id")
	}
	if code, _ = awsPath(mux, http.MethodPost, "/api/v1/machines/"+id+"/start", ""); code != http.StatusConflict {
		t.Errorf("start while running: %d", code)
	}
	pool.busy = true
	if code, _ = awsPath(mux, http.MethodPost, "/api/v1/machines/"+id+"/terminate", ""); code != http.StatusConflict {
		t.Errorf("terminate with a job: %d", code)
	}
	pool.busy = false
	if code, b = awsPath(mux, http.MethodPost, "/api/v1/machines/"+id+"/terminate", ""); code != 202 || b["state"] != "ended" || b["ended_by"] != "owner" {
		t.Errorf("terminate: %d %v", code, b)
	}
	if code, b = awsPath(mux, http.MethodPost, "/api/v1/machines/"+id+"/start", ""); code != 202 || b["state"] != "starting" {
		t.Errorf("start after end: %d %v", code, b)
	}
	if code, _ = awsPath(mux, http.MethodPost, "/api/v1/machines/cm_none/terminate", ""); code != http.StatusNotFound {
		t.Errorf("unknown machine: %d", code)
	}
}

func TestAwsLaunchRefusalsAreInPlainWords(t *testing.T) {
	mux, _ := connectedMux(t)
	if code, b := awsPath(mux, http.MethodPost, "/api/v1/aws/machines", `{"type":"c7a.2xlarge","system":"linux-x64"}`); code != http.StatusBadRequest || !strings.Contains(errMessage(b), "not an allowed machine") {
		t.Errorf("a size the owner did not allow: %d %v", code, b)
	}
	for i := 0; i < 2; i++ {
		awsPath(mux, http.MethodPost, "/api/v1/aws/machines", `{"type":"c7a.xlarge","system":"linux-x64"}`)
	}
	if code, b := awsPath(mux, http.MethodPost, "/api/v1/aws/machines", `{"type":"c7a.xlarge","system":"linux-x64"}`); code != http.StatusConflict || !strings.Contains(errMessage(b), "most machines") {
		t.Errorf("third machine: %d %v", code, b)
	}
}

func TestAwsMachineRoutesNeedAConnectionAndAnAdmin(t *testing.T) {
	mux, _ := awsFleetMux(t, auth.RoleOwner)
	if code, _ := awsPath(mux, http.MethodPost, "/api/v1/aws/machines", `{"type":"c7a.xlarge","system":"linux-x64"}`); code != http.StatusConflict {
		t.Errorf("launch without a connection: %d", code)
	}
	viewer, _ := awsFleetMux(t, auth.RoleViewer)
	if code, _ := awsPath(viewer, http.MethodPost, "/api/v1/aws/machines", `{"type":"c7a.xlarge","system":"linux-x64"}`); code != http.StatusForbidden {
		t.Errorf("viewer launch: %d", code)
	}
	if code, _ := awsPath(viewer, http.MethodGet, "/api/v1/aws/machines", ""); code != 200 {
		t.Errorf("viewer read: %d", code)
	}
}

func errMessage(b map[string]any) string {
	e, _ := b["error"].(map[string]any)
	m, _ := e["message"].(string)
	return m
}
