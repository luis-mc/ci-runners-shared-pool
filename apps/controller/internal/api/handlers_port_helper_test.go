package api

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

// portStub is one LOOK438 console port operation: its id, route and x-auth role.
type portStub struct {
	ID, Method, Path, Role string
}

// checkPortStubs asserts each operation is in the contract with its method, path and role, that authz.go gives it
// the same role, and that the route answers 501 with the not_implemented envelope (LOOK438, port T0).
func checkPortStubs(t *testing.T, stubs []portStub) {
	t.Helper()
	byID := map[string]contractOp{}
	for _, op := range loadContractOps(t) {
		byID[op.ID] = op
	}
	mux := newMux(fakeDB{})
	for _, want := range stubs {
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
		target := pathParam.ReplaceAllString(want.Path, "1")
		if want.ID == "actOnMachineSetup" {
			target = "/api/v1/machine-setups/1/retry"
		}
		body := bytes.NewReader(nil)
		if op.HasBody {
			body = bytes.NewReader([]byte(`{}`))
		}
		req := httptest.NewRequestWithContext(context.Background(), want.Method, target, body)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		if rec.Code != http.StatusNotImplemented {
			t.Errorf("%s %s (%s): status %d, want 501", want.Method, target, want.ID, rec.Code)
			continue
		}
		var env ErrorEnvelope
		if err := json.Unmarshal(rec.Body.Bytes(), &env); err != nil || env.Error.Code != CodeNotImplemented {
			t.Errorf("%s: body %q is not the not_implemented envelope", want.ID, rec.Body.String())
		}
	}
}
