package api

import "testing"

// TestPortMachinesetupOperationsAnswer501 proves the LOOK438 contract routes of port T5 are mounted with their
// role and answer 501 not_implemented until T5 builds them. T5 replaces this test with its handler tests.
func TestPortMachinesetupOperationsAnswer501(t *testing.T) {
	checkPortStubs(t, []portStub{
		{"createMachineSetup", "POST", "/api/v1/machine-setups", "admin"},
		{"getMachineSetup", "GET", "/api/v1/machine-setups/{setupId}", "user"},
		{"actOnMachineSetup", "POST", "/api/v1/machine-setups/{setupId}/{setupAction}", "admin"},
		{"createMachineCheck", "POST", "/api/v1/machine-checks", "admin"},
		{"getMachineCheck", "GET", "/api/v1/machine-checks/{checkId}", "user"},
		{"retryMachineCheck", "POST", "/api/v1/machine-checks/{checkId}/retry", "admin"},
	})
}
