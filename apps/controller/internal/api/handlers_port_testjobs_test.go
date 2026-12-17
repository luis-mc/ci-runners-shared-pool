package api

import "testing"

// TestPortTestjobsOperationsAnswer501 proves the LOOK438 contract routes of port T8 are mounted with their
// role and answer 501 not_implemented until T8 builds them. T8 replaces this test with its handler tests.
func TestPortTestjobsOperationsAnswer501(t *testing.T) {
	checkPortStubs(t, []portStub{
		{"startTestJobs", "POST", "/api/v1/test-jobs", "admin"},
		{"listTestJobs", "GET", "/api/v1/test-jobs", "user"},
	})
}
