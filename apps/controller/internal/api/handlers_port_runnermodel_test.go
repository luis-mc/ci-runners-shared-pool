package api

import "testing"

// TestPortRunnermodelOperationsAnswer501 proves the LOOK438 contract routes of port T7 are mounted with their
// role and answer 501 not_implemented until T7 builds them. T7 replaces this test with its handler tests.
func TestPortRunnermodelOperationsAnswer501(t *testing.T) {
	checkPortStubs(t, []portStub{
		{"getKeptRunnerSettings", "GET", "/api/v1/settings/kept-runners", "user"},
		{"putKeptRunnerSettings", "PUT", "/api/v1/settings/kept-runners", "admin"},
		{"setMachineLinuxContainers", "PUT", "/api/v1/machines/{machineId}/linux-containers", "admin"},
	})
}
