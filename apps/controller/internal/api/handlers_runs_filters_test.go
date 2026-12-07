package api

import (
	"net/http"
	"net/url"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
)

func TestListRunsPassesTextFilters(t *testing.T) {
	fd := &fakeData{}
	mux := dataMux(fd, auth.RoleViewer, nil)
	rec := get(t, mux, "/api/v1/runs?q="+url.QueryEscape("  fix cache ")+"&workflow=CI&actor=ana&limit=10")
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d %s", rec.Code, rec.Body)
	}
	q := fd.runQ[0]
	if q.Q != "fix cache" || q.WorkflowName != "CI" || q.Actor != "ana" || q.Limit != 10 {
		t.Fatalf("filter %+v", q)
	}
}

func TestListRunsRefusesLongTextFilters(t *testing.T) {
	mux := dataMux(&fakeData{}, auth.RoleViewer, nil)
	for name, n := range map[string]int{"q": 201, "workflow": 201, "actor": 101} {
		rec := get(t, mux, "/api/v1/runs?"+name+"="+strings.Repeat("a", n))
		if rec.Code != http.StatusBadRequest {
			t.Errorf("%s of %d characters: status %d, want 400", name, n, rec.Code)
		}
	}
	// The limit of the page still holds with the filters.
	if rec := get(t, mux, "/api/v1/runs?q=x&limit=101"); rec.Code != http.StatusBadRequest {
		t.Errorf("limit 101: status %d", rec.Code)
	}
	if rec := get(t, dataMux(&fakeData{}, "", nil), "/api/v1/runs?q=x"); rec.Code != http.StatusUnauthorized {
		t.Errorf("signed out: status %d", rec.Code)
	}
}
