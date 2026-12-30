package api

import (
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// CRSP844: the runner's log tail and exit code are on the API runner.
func TestRunnerCarriesTheLogOfAFailedStart(t *testing.T) {
	code := 126
	r := runners.Record{ID: "r1", Name: "n", State: runners.Failed, FailedReason: "start: ./run.sh ended", LastLog: "Permission denied", LastExitCode: &code}
	out := toGenRunner(runners.View{Record: r, State: r.State, Reason: r.FailedReason})
	if out.LastLog == nil || *out.LastLog != "Permission denied" || out.LastExitCode == nil || *out.LastExitCode != 126 {
		t.Fatalf("%+v", out)
	}
	clean := toGenRunner(runners.View{Record: runners.Record{ID: "r2", Name: "n", State: runners.Idle}, State: runners.Idle})
	if clean.LastLog != nil || clean.LastExitCode != nil {
		t.Fatalf("a runner with no log shows one: %+v", clean)
	}
}
