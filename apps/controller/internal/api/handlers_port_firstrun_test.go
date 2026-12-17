package api

import "testing"

// TestPortFirstrunOperationsAnswer501 proves the LOOK438 contract routes of port T5 are mounted with their
// role and answer 501 not_implemented until T5 builds them. T5 replaces this test with its handler tests.
func TestPortFirstrunOperationsAnswer501(t *testing.T) {
	checkPortStubs(t, []portStub{
		{"getSetupConsents", "GET", "/api/v1/setup/consents", "user"},
		{"putSetupConsents", "PUT", "/api/v1/setup/consents", "admin"},
		{"finishSetupMachines", "POST", "/api/v1/setup/machines-done", "admin"},
	})
}
