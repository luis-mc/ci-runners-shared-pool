package api

import (
	"encoding/json"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// TestPortFirstRunRoutes: the first-run routes keep their contract route and role (LOOK438, LOOK431).
func TestPortFirstRunRoutes(t *testing.T) {
	checkPortRoutes(t, []portRoute{
		{"getSetupConsents", "GET", "/api/v1/setup/consents", "user"},
		{"putSetupConsents", "PUT", "/api/v1/setup/consents", "admin"},
		{"finishSetupMachines", "POST", "/api/v1/setup/machines-done", "admin"},
	})
}

// TestSetupConsentsAndMachinesDone: both consents are on by default; turning the scan off is kept; This PC is
// not joined on a controller that has no PC store; machines-done answers 204 (D802, D804).
func TestSetupConsentsAndMachinesDone(t *testing.T) {
	mux, _, _ := machinesMux(t)
	var c gen.SetupConsents
	rec := doM(t, mux, "GET", "/api/v1/setup/consents", nil)
	if rec.Code != 200 || json.Unmarshal(rec.Body.Bytes(), &c) != nil || !c.ScanNetwork || c.ThisPcJoined {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	rec = doM(t, mux, "PUT", "/api/v1/setup/consents", map[string]any{"scan_network": false})
	if rec.Code != 200 || json.Unmarshal(rec.Body.Bytes(), &c) != nil || c.ScanNetwork {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if rec := doM(t, mux, "POST", "/api/v1/setup/machines-done", nil); rec.Code != 204 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
}
