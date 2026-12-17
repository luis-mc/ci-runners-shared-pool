package api

import "testing"

// TestPortPoolreviewOperationsAnswer501 proves the LOOK438 contract routes of port T7 are mounted with their
// role and answer 501 not_implemented until T7 builds them. T7 replaces this test with its handler tests.
func TestPortPoolreviewOperationsAnswer501(t *testing.T) {
	checkPortStubs(t, []portStub{
		{"getRepositoryPoolReview", "GET", "/api/v1/repositories/{repositoryId}/pool-review", "user"},
		{"putRepositoryPoolReviewChoices", "PUT", "/api/v1/repositories/{repositoryId}/pool-review/choices", "admin"},
	})
}
