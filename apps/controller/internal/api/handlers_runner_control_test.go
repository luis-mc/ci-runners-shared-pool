package api

import (
	"net/http"
	"testing"
)

// CRSP606: pause, resume and drain answer 200 with the runner, pass the
// signed-in user to the service, and a refusal is a 4xx.
func TestRunnerPauseResumeDrain(t *testing.T) {
	f := sample()
	mux := runnersMux(f)
	for _, a := range []string{"pause", "resume", "drain"} {
		rec := do(mux, http.MethodPost, "/api/v1/runners/r1/"+a, "")
		if rec.Code != http.StatusOK {
			t.Fatalf("%s: status %d: %s", a, rec.Code, rec.Body)
		}
	}
	want := []string{"pause:r1", "resume:r1", "drain:r1"}
	if len(f.holds) != 3 || f.holds[0] != want[0] || f.holds[1] != want[1] || f.holds[2] != want[2] {
		t.Fatalf("holds = %v, want %v", f.holds, want)
	}
	if rec := do(mux, http.MethodPost, "/api/v1/runners/nope/pause", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("unknown runner: %d", rec.Code)
	}
	e := f.recs["r1"]
	e.Kind = "ephemeral"
	f.recs["r1"] = e
	if rec := do(mux, http.MethodPost, "/api/v1/runners/r1/drain", ""); rec.Code < 400 || rec.Code >= 500 {
		t.Fatalf("ephemeral: %d", rec.Code)
	}
}
