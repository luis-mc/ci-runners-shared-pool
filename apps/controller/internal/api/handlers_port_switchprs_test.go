package api

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/routing"
)

type fakeMerger struct {
	res   github.MergeResult
	err   error
	calls []int
}

func (f *fakeMerger) MergePullRequest(_ context.Context, _ int64, _, _ string, n int) (github.MergeResult, error) {
	f.calls = append(f.calls, n)
	return f.res, f.err
}

func openSwitchPR(t *testing.T) (*harness, cookies, map[string]string) {
	t.Helper()
	h, owner, csrf := grantRepo(t)
	hdr := map[string]string{"X-CSRF-Token": csrf}
	h.repos.SetRunsOnPullRequests(&routing.Service{Store: &routing.MemStore{}, Files: apiPRs{}, PRs: apiPRs{}})
	h.fake.SetAppPermissions(map[string]string{"contents": "write", "pull_requests": "write"})
	h.fake.Installs[10].Perms["contents"], h.fake.Installs[10].Perms["pull_requests"], h.fake.Installs[10].Perms["workflows"] = "write", "write", "write"
	if res, b := h.do("PUT", "/api/v1/repositories/100/runs-on-change", map[string]string{"runs_on_change": "pr"}, owner, hdr); res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	if res, b := h.do("POST", "/api/v1/runs-on-pr", map[string]any{"repository_id": 100}, owner, hdr); res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	return h, owner, hdr
}

func switchPR(t *testing.T, h *harness, owner cookies) map[string]any {
	t.Helper()
	res, b := h.do("GET", "/api/v1/repositories/100/switch-pr", nil, owner, nil)
	if res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	var out map[string]any
	if err := json.Unmarshal(b, &out); err != nil {
		t.Fatal(err)
	}
	return out
}

func TestPortSwitchprsOperationsAnswer501(t *testing.T) { // LOOK434
	SetSwitchPRs(nil)
	checkPortStubs(t, []portStub{
		{"getRepositorySwitchPr", "GET", "/api/v1/repositories/{repositoryId}/switch-pr", "user"},
		{"mergeSwitchPrs", "POST", "/api/v1/switch-prs/merge", "admin"},
	})
}

func TestSwitchPRStateAndMerge(t *testing.T) { // LOOK434, D779, D805
	h, owner, hdr := openSwitchPR(t)
	m := &fakeMerger{res: github.MergeResult{Merged: true}}
	SetSwitchPRs(&SwitchPRs{Repos: h.repos, Merger: m})
	t.Cleanup(func() { SetSwitchPRs(nil) })

	if got := switchPR(t, h, owner); got["state"] != "open" || got["number"] != float64(4) || got["needs_review"] != nil {
		t.Fatalf("open: %v", got)
	}
	// Branch protection asks for a review: still open, needs_review, with the link.
	m.res = github.MergeResult{NeedsReview: true, Message: "At least 1 approving review is required"}
	res, b := h.do("POST", "/api/v1/switch-prs/merge", map[string]any{"repository_ids": []int64{100}}, owner, hdr)
	if res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	var list struct {
		Items []map[string]any `json:"items"`
	}
	_ = json.Unmarshal(b, &list)
	if len(list.Items) != 1 || list.Items[0]["state"] != "open" || list.Items[0]["needs_review"] != true || list.Items[0]["html_url"] != "https://github.example/alice/app/pull/4" {
		t.Fatalf("needs review: %s", b)
	}
	if got := switchPR(t, h, owner); got["needs_review"] != true {
		t.Errorf("get after refusal: %v", got)
	}
	// GitHub merges it: merged, no needs_review, and the stored state follows without waiting for the webhook.
	m.res = github.MergeResult{Merged: true}
	_, b = h.do("POST", "/api/v1/switch-prs/merge", map[string]any{"repository_ids": []int64{100}}, owner, hdr)
	list.Items = nil
	_ = json.Unmarshal(b, &list)
	if list.Items[0]["state"] != "merged" || list.Items[0]["needs_review"] != nil {
		t.Fatalf("merged: %s", b)
	}
	if got := switchPR(t, h, owner); got["state"] != "merged" {
		t.Errorf("get after merge: %v", got)
	}
	// A merged pull request is not merged twice.
	n := len(m.calls)
	_, _ = h.do("POST", "/api/v1/switch-prs/merge", map[string]any{"repository_ids": []int64{100}}, owner, hdr)
	if len(m.calls) != n {
		t.Errorf("merged pull request was merged again: %v", m.calls)
	}
}

func TestSwitchPRNoneBeforeTurnOn(t *testing.T) { // LOOK434
	h, owner, _ := grantRepo(t)
	SetSwitchPRs(&SwitchPRs{Repos: h.repos, Merger: &fakeMerger{}})
	t.Cleanup(func() { SetSwitchPRs(nil) })
	if got := switchPR(t, h, owner); got["state"] != "none" || got["number"] != nil {
		t.Fatalf("%v", got)
	}
}
