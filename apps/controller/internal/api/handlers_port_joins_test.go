package api

import "testing"

// TestPortJoinsOperationsAnswer501 proves the LOOK438 contract routes of port T5 are mounted with their
// role and answer 501 not_implemented until T5 builds them. T5 replaces this test with its handler tests.
func TestPortJoinsOperationsAnswer501(t *testing.T) {
	checkPortStubs(t, []portStub{
		{"getJoinPlan", "GET", "/api/v1/join-plan", "admin"},
		{"createJoinLink", "POST", "/api/v1/join-links", "admin"},
		{"getJoinLink", "GET", "/api/v1/join-links/{joinLinkId}", "admin"},
		{"getJoinPage", "GET", "/api/v1/join-pages/{code}", "public"},
	})
}
