package repos

import (
	"context"
	"testing"
)

// CRSP614: the organization's policy for a repository, read with the App's
// existing permissions.
func TestOrgPolicyAllowedBlockedAndGroup(t *testing.T) {
	e := newEnv(t)
	e.orgWorld()
	ctx := context.Background()
	if _, err := e.svc.EnableOrgPool(ctx, adminP, 20); err != nil {
		t.Fatal(err)
	}
	get := func(id int64) RepositoryView {
		v, err := e.svc.Get(ctx, adminP, id)
		if err != nil {
			t.Fatal(err)
		}
		return v
	}

	// Allowed: all repositories, and the pool group exists with this repository.
	v := get(200)
	if a := v.ActionsSettings; a == nil || a.OrgPolicy != OrgAllowed || a.State != ActionsOK || !a.SelfHostedAllowed || a.Organization != "acme" {
		t.Fatalf("allowed: %+v", a)
	}
	if v.Problem != nil {
		t.Fatalf("allowed has a problem: %+v", v.Problem)
	}

	// Blocked: the organization allows selected repositories and not this one.
	e.fake.OrgActions["acme"] = "selected"
	e.fake.OrgActionsRepos["acme"] = []int64{201}
	e.advance(actionsTTL + 1)
	v = get(200)
	if a := v.ActionsSettings; a == nil || a.OrgPolicy != OrgBlocked || a.State != ActionsNotAllowed || a.SelfHostedAllowed {
		t.Fatalf("blocked: %+v", a)
	}
	if p := v.Problem; p == nil || p.Code != ProblemOrgBlocksSelfHosted || len(p.Actions) != 1 || p.Actions[0].ID != ActionOpenOrgActions || p.Actions[0].URL != "https://github.com/organizations/acme/settings/actions" {
		t.Fatalf("blocked problem: %+v", p)
	}
	if v := get(201); v.ActionsSettings.OrgPolicy != OrgAllowed || v.Problem != nil {
		t.Fatalf("selected repository: %+v %+v", v.ActionsSettings, v.Problem)
	}
	e.fake.OrgActions["acme"] = "none"
	e.advance(actionsTTL + 1)
	if a := get(201).ActionsSettings; a.OrgPolicy != OrgBlocked {
		t.Fatalf("none: %+v", a)
	}

	// Group not granted: the pool group no longer lists the repository.
	e.fake.OrgActions["acme"] = ""
	g, ok := e.fake.GroupByName("acme", "crsp")
	if !ok {
		t.Fatal("no pool group")
	}
	e.fake.SetGroupRepos("acme", g.ID, []int64{201})
	e.advance(actionsTTL + 1)
	v = get(200)
	if a := v.ActionsSettings; a.OrgPolicy != OrgGroupNotGranted || a.SelfHostedAllowed || a.GroupName != "crsp" {
		t.Fatalf("group: %+v", a)
	}
	if p := v.Problem; p == nil || p.Code != ProblemRunnerGroupNotOpen || p.Actions[0].ID != ActionRepairPool {
		t.Fatalf("group problem: %+v", p)
	}
	// A repository that is not on the pool does not need the group.
	if a := get(202).ActionsSettings; a.OrgPolicy != OrgAllowed {
		t.Fatalf("not on pool: %+v", a)
	}
}

func TestOrgPolicySilentWhenPersonalOrUnreadable(t *testing.T) {
	e := newEnv(t)
	e.orgWorld()
	ctx := context.Background()
	v, err := e.svc.Get(ctx, adminP, 100) // alice/web: personal account
	if err != nil || v.ActionsSettings == nil || v.ActionsSettings.OrgPolicy != "" || v.Problem != nil {
		t.Fatalf("personal: %v %+v %+v", err, v.ActionsSettings, v.Problem)
	}
	e.fake.OrgActions["acme"] = "denied"
	v, err = e.svc.Get(ctx, adminP, 200)
	if err != nil || v.ActionsSettings.OrgPolicy != "" || v.ActionsSettings.State != ActionsOK || v.Problem != nil {
		t.Fatalf("denied: %v %+v %+v", err, v.ActionsSettings, v.Problem)
	}
}
