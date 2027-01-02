package api

// CRSP880: a contract test for the AWS connection and cloud machine routes.

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

var awsOperations = []portOperation{
	{"getAwsConnection", "GET", "/api/v1/aws/connection", "CRSP880", "user"},
	{"connectAws", "POST", "/api/v1/aws/connection", "CRSP880", "admin"},
	{"disconnectAws", "DELETE", "/api/v1/aws/connection", "CRSP880", "admin"},
	{"getAwsCache", "GET", "/api/v1/aws/cache", "CRSP929", "user"},
	{"setAwsCache", "PUT", "/api/v1/aws/cache", "CRSP929", "owner"},
	{"emptyAwsCache", "POST", "/api/v1/aws/cache/empty", "CRSP929", "owner"},
	{"listCloudMachines", "GET", "/api/v1/aws/machines", "CRSP883", "user"},
	{"launchCloudMachine", "POST", "/api/v1/aws/machines", "CRSP883", "admin"},
	{"startCloudMachine", "POST", "/api/v1/machines/{machineId}/start", "CRSP880", "admin"},
	{"terminateCloudMachine", "POST", "/api/v1/machines/{machineId}/terminate", "CRSP880", "admin"},
}

// TestAwsOperationsAnswer501 proves each AWS route is in the contract with its
// method, path and role, and answers 501 not_implemented until its backend task.
func TestAwsOperationsAnswer501(t *testing.T) {
	byID := map[string]contractOp{}
	for _, op := range loadContractOps(t) {
		byID[op.ID] = op
	}
	mux := newMux(fakeDB{})
	for _, want := range awsOperations {
		op, ok := byID[want.ID]
		if !ok {
			t.Errorf("%s: not in the contract", want.ID)
			continue
		}
		if op.Method != want.Method || op.Path != want.Path || op.Auth != want.Role {
			t.Errorf("%s: contract has %s %s as %s, want %s %s as %s", want.ID, op.Method, op.Path, op.Auth, want.Method, want.Path, want.Role)
		}
		if got, ok := roleFor(want.ID); !ok || got != want.Role {
			t.Errorf("%s: authz.go role %q (known %v), want %q", want.ID, got, ok, want.Role)
		}
		body := bytes.NewReader(nil)
		if op.HasBody {
			body = bytes.NewReader([]byte(`{"region":"eu-west-1"}`))
		}
		req := httptest.NewRequestWithContext(context.Background(), want.Method, pathParam.ReplaceAllString(want.Path, "1"), body)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		if rec.Code != http.StatusNotImplemented {
			t.Errorf("%s %s: status %d, want 501", want.Method, want.Path, rec.Code)
			continue
		}
		var env ErrorEnvelope
		if err := json.Unmarshal(rec.Body.Bytes(), &env); err != nil || env.Error.Code != CodeNotImplemented {
			t.Errorf("%s: body %q is not the not_implemented envelope", want.ID, rec.Body.String())
		}
	}
}

// TestNoStopRoute pins decision 0010 Q-B: a cloud machine is terminated, never
// kept stopped, so the contract has no stop route.
func TestNoStopRoute(t *testing.T) {
	for _, op := range loadContractOps(t) {
		if op.Path == "/api/v1/machines/{machineId}/stop" {
			t.Errorf("%s: decision 0010 Q-B has no stop route for a cloud machine", op.ID)
		}
	}
}

// TestMachineKindValues proves the generated Machine carries the kind of
// decision 0010 and that a machine with no kind stays valid.
func TestMachineKindValues(t *testing.T) {
	var m gen.Machine
	if m.Kind != nil {
		t.Fatalf("a machine with no kind must leave it nil, got %v", *m.Kind)
	}
	for _, k := range []gen.MachineKind{gen.MachineKindCloud, gen.MachineKindSelfHosted} {
		if !k.Valid() {
			t.Errorf("kind %q is not valid", k)
		}
	}
	if gen.MachineKind("stopped").Valid() {
		t.Error("an unknown kind must not be valid")
	}
}
