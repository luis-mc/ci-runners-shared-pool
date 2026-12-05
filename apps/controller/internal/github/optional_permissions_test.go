package github

import "testing"

func TestDiffGrantOptionalPermissions(t *testing.T) { // CRSP607
	need := []string{"contents_write", "pull_requests_write"}
	asked := map[string]string{"contents": "write"}
	accepted := map[string]string{"contents": "read", "pull_requests": "read"}
	g := DiffGrant(need, asked, accepted)
	if g.Ready || len(g.Missing) != 2 || g.Next != GrantStepAsk {
		t.Fatalf("%+v", g)
	}
	// contents is asked at write, pull_requests is not asked at all.
	if len(g.Steps[0].Permissions) != 1 || g.Steps[0].Permissions[0] != "pull_requests_write" {
		t.Errorf("ask step: %+v", g.Steps[0])
	}
	asked["pull_requests"] = "write"
	g = DiffGrant(need, asked, accepted)
	if g.Next != GrantStepAccept || len(g.Missing) != 2 {
		t.Errorf("accept: %+v", g)
	}
	accepted["contents"], accepted["pull_requests"] = "write", "write"
	if g = DiffGrant(need, asked, accepted); !g.Ready || g.Next != "" {
		t.Errorf("ready: %+v", g)
	}
}

func TestOptionalPermissionsAreNotRequired(t *testing.T) { // CRSP607: never shown as missing in App health
	have := map[string]string{}
	for k, v := range RequiredPermissions {
		have[k] = v
	}
	if m := MissingPermissions(have); len(m) != 0 {
		t.Fatalf("an App with exactly the required permissions misses %v", m)
	}
	for name := range OptionalPermissions {
		if _, ok := RequiredPermissions[name]; ok {
			t.Errorf("%s is in RequiredPermissions", name)
		}
	}
}

func TestGrantReadyWithWorkflowsWrite(t *testing.T) { // CRSP640
	need := PermissionsForRunsOnPR
	if !containsString(need, "workflows_write") {
		t.Fatalf("the runs-on pull request does not need workflows_write: %v", need)
	}
	asked := map[string]string{"contents": "write", "pull_requests": "write", "workflows": "write"}
	accepted := map[string]string{"contents": "write", "pull_requests": "write"}
	g := DiffGrant(need, asked, accepted)
	if g.Ready || g.Next != GrantStepAccept || len(g.Missing) != 1 || g.Missing[0] != "workflows_write" {
		t.Fatalf("workflows asked, not accepted: %+v", g)
	}
	accepted["workflows"] = "write"
	if g = DiffGrant(need, asked, accepted); !g.Ready {
		t.Errorf("ready: %+v", g)
	}
}

func containsString(l []string, s string) bool {
	for _, v := range l {
		if v == s {
			return true
		}
	}
	return false
}
