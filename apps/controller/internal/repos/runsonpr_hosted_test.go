package repos

import (
	"context"
	"strings"
	"testing"
)

// CRSP407 (D174): a hosted-literal job moves to crsp only; the preview says so,
// and names a pool that is off and a CRSP_RUNS_ON_<OS> variable that is missing.
func TestPreviewRunsOnPRHostedJobsMoveToCrspOnly(t *testing.T) {
	e, _ := runsOnEnv(t, map[string][]byte{"ci.yml": []byte("jobs:\n  win:\n    runs-on: windows-latest\n")})
	out, err := e.svc.PreviewRunsOnPR(context.Background(), adminP, RunsOnPRTarget{RepositoryID: 100})
	if err != nil || len(out) != 1 {
		t.Fatalf("%v %+v", err, out)
	}
	v := out[0]
	if v.State != PRPreviewChange || !strings.Contains(v.Diff, "+    runs-on: ${{ fromJSON(vars.CRSP_WIN || vars.CRSP_RUNS_ON_WINDOWS) }}") {
		t.Fatalf("%+v", v)
	}
	for _, want := range []string{"no longer run on GitHub-hosted runners", "pool is off", "Missing variable: CRSP_RUNS_ON_WINDOWS"} {
		if !strings.Contains(v.Message, want) {
			t.Errorf("message misses %q: %s", want, v.Message)
		}
	}
	// A routed-only workflow has no hosted note.
	e2, _ := runsOnEnv(t, map[string][]byte{".github/workflows/ci.yml": []byte(routedWorkflow)})
	out, _ = e2.svc.PreviewRunsOnPR(context.Background(), adminP, RunsOnPRTarget{RepositoryID: 100})
	if out[0].Message != "" {
		t.Errorf("unexpected note: %s", out[0].Message)
	}
}
