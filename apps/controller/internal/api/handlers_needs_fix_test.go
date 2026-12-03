package api

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github/fake"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

type homeNeedsPool struct{}

func (homeNeedsPool) NeedsPool(context.Context, repos.Repository) (needs.Pool, error) {
	return needs.Pool{
		Machines: []needs.Machine{{ID: "m1", Name: "box", OS: "linux", Arch: "x64", Online: true, FreeSlots: 2}},
		Runners: []needs.Runner{{Name: "home-1", MachineID: "m1", OS: "linux", Arch: "x64", Kind: "persistent",
			State: "idle", Labels: []string{"crsp-home"}, ForRepo: true, Container: true}},
	}, nil
}

// CRSP505, CRSP502: a stale CI_RUNS_ON is a set_variable need with its fix;
// Fix sets it, starts no run and answers the needs ready; the answer carries
// the repository's Actions page. Run 7 waits with the old labels: only the
// press of rerunStuckRuns starts it again, and a run it was not offered is untouched.
func TestFixRepositoryNeedAPI(t *testing.T) {
	h := newHarness(t)
	owner, csrf := h.setup(1, "alice")
	hdr := map[string]string{"X-CSRF-Token": csrf}
	h.fake.AddInstall(10, "alice", "User", 1)
	h.fake.AddRepo(100, 10, "alice", "app", true, 1)
	h.fake.SetWorkflow("alice/app", ".github/workflows/ci.yml", "jobs:\n  build:\n    runs-on: ${{ fromJSON(vars.CI_RUNS_ON) }}\n")
	h.fake.SetVariable("alice/app", "CI_RUNS_ON", `["self-hosted","linux","pool-main"]`)
	h.fake.AddJob(fake.Job{ID: 70, RunID: 7, Repo: "alice/app", Name: "build", Status: "queued",
		Labels: []string{"self-hosted", "linux", "pool-main"}, CreatedAt: time.Now().Add(-time.Hour)})
	h.repos.SetNeedsPool(homeNeedsPool{})
	_, _ = h.do("GET", "/api/v1/github/repositories", nil, owner, nil)

	res, b := h.do("POST", "/api/v1/repositories/100/needs/scan", nil, owner, hdr)
	if res.StatusCode != 200 {
		t.Fatalf("scan: %d %s", res.StatusCode, b)
	}
	var got struct {
		ActionsURL string `json:"actions_url"`
		Items      []struct {
			ID, Status, Action string
			Fix                *struct {
				Variable, Value string
				Runners         []string
			}
		}
	}
	if err := json.Unmarshal(b, &got); err != nil {
		t.Fatal(err)
	}
	if !strings.HasSuffix(got.ActionsURL, "/alice/app/actions") {
		t.Errorf("actions_url = %q", got.ActionsURL)
	}
	if len(got.Items) != 1 || got.Items[0].Action != "set_variable" || got.Items[0].Fix == nil ||
		got.Items[0].Fix.Value != `["self-hosted","linux","crsp-home"]` || got.Items[0].Fix.Variable != "CI_RUNS_ON" {
		t.Fatalf("needs: %s", b)
	}
	id := got.Items[0].ID

	if res, b := h.do("POST", "/api/v1/repositories/100/needs/nope/fix", nil, owner, hdr); res.StatusCode != 409 {
		t.Errorf("unknown need: %d %s", res.StatusCode, b)
	}
	res, b = h.do("POST", "/api/v1/repositories/100/needs/"+id+"/fix", nil, owner, hdr)
	if res.StatusCode != 200 {
		t.Fatalf("fix: %d %s", res.StatusCode, b)
	}
	for _, want := range []string{`"outcome":"fixed"`, `"status":"ready"`} {
		if !strings.Contains(string(b), want) {
			t.Errorf("fix answer lacks %s: %s", want, b)
		}
	}
	if v, _ := h.fake.Variable("alice/app", "CI_RUNS_ON"); v != `["self-hosted","linux","crsp-home"]` {
		t.Errorf("variable = %s", v)
	}
	if strings.Contains(string(b), `"restarted"`) {
		t.Errorf("the fix answer still counts restarted runs: %s", b)
	}
	var cancelled, reran int
	h.fake.Lock(func() { cancelled, reran = len(h.fake.Cancelled), len(h.fake.Reran) })
	if cancelled != 0 || reran != 0 {
		t.Fatalf("the fix touched runs: cancelled %d, reran %d", cancelled, reran)
	}

	res, b = h.do("GET", "/api/v1/repositories/100/stuck-runs", nil, owner, nil)
	if res.StatusCode != 200 || !strings.Contains(string(b), `"repository":"alice/app"`) || !strings.Contains(string(b), `"run_id":7`) ||
		!strings.Contains(string(b), `"limit_hours":24`) {
		t.Fatalf("stuck runs: %d %s", res.StatusCode, b)
	}
	h.fake.Lock(func() { cancelled, reran = len(h.fake.Cancelled), len(h.fake.Reran) })
	if cancelled != 0 || reran != 0 {
		t.Fatalf("listing touched runs: cancelled %d, reran %d", cancelled, reran)
	}
	res, b = h.do("POST", "/api/v1/repositories/100/stuck-runs/rerun", map[string]any{"run_ids": []int64{7, 99}}, owner, hdr)
	if res.StatusCode != 200 || !strings.Contains(string(b), `{"result":"started","run_id":7}`) ||
		!strings.Contains(string(b), `{"result":"not_offered","run_id":99}`) {
		t.Fatalf("rerun: %d %s", res.StatusCode, b)
	}
	h.fake.Lock(func() { cancelled, reran = len(h.fake.Cancelled), len(h.fake.Reran) })
	if cancelled != 1 || reran != 1 {
		t.Errorf("after the press: cancelled %d, reran %d; want 1 and 1", cancelled, reran)
	}
}
