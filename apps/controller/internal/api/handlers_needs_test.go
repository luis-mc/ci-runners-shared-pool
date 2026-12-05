package api

import (
	"encoding/json"
	"strings"
	"testing"
)

// github-integration R5.118, R5.119: the needs of a repository, read and
// scanned again over the API, in the shape of the contract.
func TestRepositoryNeedsAPI(t *testing.T) {
	h := newHarness(t)
	owner, csrf := h.setup(1, "alice")
	hdr := map[string]string{"X-CSRF-Token": csrf}
	h.fake.AddInstall(10, "alice", "User", 1)
	h.fake.AddRepo(100, 10, "alice", "app", true, 1)
	h.fake.SetWorkflow("alice/app", ".github/workflows/ci.yml", "jobs:\n  win:\n    runs-on: [self-hosted, windows, x64]\n    steps: [{run: make}]\n  lint:\n    runs-on: ubuntu-latest\n")
	_, _ = h.do("GET", "/api/v1/github/repositories", nil, owner, nil)

	res, b := h.do("GET", "/api/v1/repositories/100/needs", nil, owner, nil)
	if res.StatusCode != 200 || !strings.Contains(string(b), `"status":"not_scanned"`) || !strings.Contains(string(b), `"items":[]`) {
		t.Fatalf("before a scan: %d %s", res.StatusCode, b)
	}
	if _, b := h.do("GET", "/api/v1/repositories/100", nil, owner, nil); !strings.Contains(string(b), `"needs_status":"not_scanned"`) {
		t.Fatalf("the repository shows its needs status: %s", b)
	}
	res, b = h.do("POST", "/api/v1/repositories/100/needs/scan", nil, owner, hdr)
	if res.StatusCode != 200 {
		t.Fatalf("scan: %d %s", res.StatusCode, b)
	}
	var got struct {
		RepositoryID int64  `json:"repository_id"`
		FullName     string `json:"full_name"`
		Status       string
		ScannedAt    string `json:"scanned_at"`
		Items        []struct {
			ID, Status, Action, OS string
			Labels                 []string
			ServedBy               []string `json:"served_by"`
			Problem                string
			Jobs                   []struct {
				Workflow, Job string
				Line          int
			}
		}
	}
	if err := json.Unmarshal(b, &got); err != nil {
		t.Fatal(err)
	}
	if got.RepositoryID != 100 || got.FullName != "alice/app" || got.ScannedAt == "" || got.Status != "needs_runner" || len(got.Items) != 2 {
		t.Fatalf("after the scan: %s", b)
	}
	for _, it := range got.Items {
		if it.ID == "" || it.ServedBy == nil || len(it.Jobs) != 1 || it.Jobs[0].Line == 0 {
			t.Errorf("item shape: %+v", it)
		}
		switch it.Jobs[0].Job {
		case "win":
			if it.Status != "needs_runner" || it.Action != "add_machine" || it.OS != "windows" || it.Problem == "" {
				t.Errorf("win: %+v", it)
			}
		case "lint":
			if it.Status != "not_served" || it.Action != "change_workflow" {
				t.Errorf("lint: %+v", it)
			}
		}
	}
	// OPS99: the repository carries why it is not ready, with the need's sentence and next step.
	_, b = h.do("GET", "/api/v1/repositories/100", nil, owner, nil)
	var rv struct {
		Why *struct {
			NeedID  string `json:"need_id"`
			Action  string
			Problem string
			More    int
		} `json:"needs_why"`
	}
	if err := json.Unmarshal(b, &rv); err != nil || rv.Why == nil || rv.Why.NeedID == "" || rv.Why.Action != "add_machine" || rv.Why.Problem == "" {
		t.Fatalf("needs_why: %s", b)
	}
	if res, _ := h.do("POST", "/api/v1/repositories/999/needs/scan", nil, owner, hdr); res.StatusCode != 404 {
		t.Fatalf("an unknown repository: %d", res.StatusCode)
	}
}
