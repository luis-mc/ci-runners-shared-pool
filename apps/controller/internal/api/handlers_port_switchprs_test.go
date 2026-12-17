package api

import "testing"

// TestPortSwitchprsOperationsAnswer501 proves the LOOK438 contract routes of port T8 are mounted with their
// role and answer 501 not_implemented until T8 builds them. T8 replaces this test with its handler tests.
func TestPortSwitchprsOperationsAnswer501(t *testing.T) {
	checkPortStubs(t, []portStub{
		{"getRepositorySwitchPr", "GET", "/api/v1/repositories/{repositoryId}/switch-pr", "user"},
		{"mergeSwitchPrs", "POST", "/api/v1/switch-prs/merge", "admin"},
	})
}
