package api

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/routing"
)

type apiPRs struct{}

func (apiPRs) WorkflowFiles(context.Context, routing.Repo) (map[string][]byte, error) {
	return map[string][]byte{".github/workflows/ci.yml": []byte("jobs:\n  unit:\n    runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX) }}\n")}, nil
}
func (apiPRs) BranchHead(context.Context, int64, string, string, string) (string, error) {
	return "abc", nil
}
func (apiPRs) OpenPullRequest(context.Context, int64, string, string, github.PullRequestRequest) (github.PullRequest, error) {
	return github.PullRequest{Number: 4, URL: "https://github.example/alice/app/pull/4", Created: true}, nil
}

func TestRepositoryRunsOnChangeAndActionsSettings(t *testing.T) { // CRSP607
	h, owner, csrf := grantRepo(t)
	hdr := map[string]string{"X-CSRF-Token": csrf}
	res, b := h.do("GET", "/api/v1/repositories/100", nil, owner, nil)
	if res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	var repo struct {
		RunsOnChange    string `json:"runs_on_change"`
		ActionsSettings struct {
			State             string `json:"state"`
			SelfHostedAllowed bool   `json:"self_hosted_allowed"`
		} `json:"actions_settings"`
		RunsOnPR *struct{} `json:"runs_on_pr"`
	}
	if err := json.Unmarshal(b, &repo); err != nil {
		t.Fatal(err)
	}
	if repo.RunsOnChange != "copy" || repo.ActionsSettings.State != "ok" || !repo.ActionsSettings.SelfHostedAllowed || repo.RunsOnPR != nil {
		t.Fatalf("%s", b)
	}
	res, b = h.do("PUT", "/api/v1/repositories/100/runs-on-change", map[string]string{"runs_on_change": "pr"}, owner, hdr)
	if res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	if err := json.Unmarshal(b, &repo); err != nil || repo.RunsOnChange != "pr" {
		t.Fatalf("%v %s", err, b)
	}
	if res, b = h.do("PUT", "/api/v1/repositories/100/runs-on-change", map[string]string{"runs_on_change": "both"}, owner, hdr); res.StatusCode != 400 {
		t.Errorf("bad mode: %d %s", res.StatusCode, b)
	}
}

func TestRepositoryActionsOffIsNotAllowed(t *testing.T) { // CRSP607
	h, owner, _ := grantRepo(t)
	h.fake.ActionsState["alice/app"] = "off"
	_, b := h.do("GET", "/api/v1/repositories/100", nil, owner, nil)
	var repo struct {
		ActionsSettings struct {
			State             string `json:"state"`
			SelfHostedAllowed bool   `json:"self_hosted_allowed"`
		} `json:"actions_settings"`
	}
	_ = json.Unmarshal(b, &repo)
	if repo.ActionsSettings.State != "not_allowed" || repo.ActionsSettings.SelfHostedAllowed {
		t.Errorf("off: %s", b)
	}
}

func TestOpenRunsOnPRAsksForTheOptionalPermission(t *testing.T) { // CRSP607
	h, owner, csrf := grantRepo(t)
	hdr := map[string]string{"X-CSRF-Token": csrf}
	h.repos.SetRunsOnPullRequests(&routing.Service{Store: &routing.MemStore{}, Files: apiPRs{}, PRs: apiPRs{}})
	if res, b := h.do("PUT", "/api/v1/repositories/100/runs-on-change", map[string]string{"runs_on_change": "pr"}, owner, hdr); res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	res, b := h.do("POST", "/api/v1/runs-on-pr", map[string]any{"repository_id": 100}, owner, hdr)
	if res.StatusCode != 409 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	var out struct {
		Error struct{ Code string } `json:"error"`
		Grant struct {
			Permission string `json:"permission"`
			Grant      struct {
				Ready   bool     `json:"ready"`
				Next    string   `json:"next"`
				Missing []string `json:"missing"`
			} `json:"grant"`
		} `json:"grant"`
	}
	if err := json.Unmarshal(b, &out); err != nil {
		t.Fatal(err)
	}
	if out.Error.Code != "needs_permission" || out.Grant.Permission != "contents_write" || out.Grant.Grant.Ready || out.Grant.Grant.Next != "ask" || len(out.Grant.Grant.Missing) != 3 {
		t.Fatalf("%s", b)
	}
	// Optional permissions never show as missing on the installation.
	_, b = h.do("GET", "/api/v1/github/installations", nil, owner, nil)
	if string(b) == "" || json.Valid(b) == false {
		t.Fatalf("%s", b)
	}
	var ins struct {
		Items []struct {
			MissingPermissions []string `json:"missing_permissions"`
		}
	}
	_ = json.Unmarshal(b, &ins)
	for _, i := range ins.Items {
		if len(i.MissingPermissions) != 0 {
			t.Errorf("optional permission shown as missing: %v", i.MissingPermissions)
		}
	}
	// Granted: the pull request opens, in the state the repository page then shows.
	h.fake.SetAppPermissions(map[string]string{"contents": "write", "pull_requests": "write", "workflows": "write"})
	h.fake.Installs[10].Perms["contents"], h.fake.Installs[10].Perms["pull_requests"], h.fake.Installs[10].Perms["workflows"] = "write", "write", "write"
	res, b = h.do("POST", "/api/v1/runs-on-pr", map[string]any{"repository_id": 100}, owner, hdr)
	if res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	_, b = h.do("GET", "/api/v1/repositories/100", nil, owner, nil)
	var repo struct {
		RunsOnPR struct {
			State  string `json:"state"`
			Number int    `json:"number"`
			Phases []struct {
				ID   string `json:"id"`
				Done bool   `json:"done"`
			} `json:"phases"`
		} `json:"runs_on_pr"`
	}
	_ = json.Unmarshal(b, &repo)
	if repo.RunsOnPR.State != "opened" || repo.RunsOnPR.Number != 4 || len(repo.RunsOnPR.Phases) != 4 {
		t.Fatalf("%s", b)
	}
}
