package api

import "testing"

// TestPortNetscanOperationsAnswer501 proves the LOOK438 contract routes of port T6 are mounted with their
// role and answer 501 not_implemented until T6 builds them. T6 replaces this test with its handler tests.
func TestPortNetscanOperationsAnswer501(t *testing.T) {
	checkPortStubs(t, []portStub{
		{"getNetworkScanSetting", "GET", "/api/v1/settings/network-scan", "user"},
		{"putNetworkScanSetting", "PUT", "/api/v1/settings/network-scan", "admin"},
		{"startNetworkScan", "POST", "/api/v1/network-scan", "admin"},
		{"getNetworkScan", "GET", "/api/v1/network-scan/{scanId}", "user"},
		{"stopNetworkScan", "DELETE", "/api/v1/network-scan/{scanId}", "admin"},
		{"probeNetworkAddress", "POST", "/api/v1/network-scan/probe", "admin"},
		{"listIgnoredFoundMachines", "GET", "/api/v1/network-scan/ignored", "user"},
		{"ignoreFoundMachine", "POST", "/api/v1/network-scan/ignored", "admin"},
		{"unignoreFoundMachine", "DELETE", "/api/v1/network-scan/ignored/{foundId}", "admin"},
	})
}
