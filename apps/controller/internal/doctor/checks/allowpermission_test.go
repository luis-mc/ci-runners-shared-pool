package checks

import (
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// LOOK241: a finding about a missing App permission carries one open_url action: the installation page on GitHub and
// the permission to allow. A finding with every permission carries none.
func TestAppPermissionsFindingOffersAllowPermissionAction(t *testing.T) {
	g := newGH()
	g.inst[7] = github.Installation{ID: 7, AccountLogin: "o", AccountType: "User",
		Permissions: map[string]string{"administration": "write", "actions": "read", "actions_variables": "write", "contents": "read", "metadata": "read"}}
	env := doctor.Env{GitHub: g, Fleet: &fleet{repos: []doctor.Repository{repo(1, "o/a", nil)}}}
	fs := run(t, env, "github.app.permissions")
	if len(fs) != 1 || fs[0].Action == nil {
		t.Fatalf("findings = %+v", fs)
	}
	a := fs[0].Action
	if a.ID != doctor.ActionOpenURL || a.Label != "allow_permission" || a.URL != "https://github.com/settings/installations/7" {
		t.Fatalf("action = %+v", a)
	}
	if len(a.Permissions) != 1 || a.Permissions[0] != (doctor.PermissionNeed{Name: "actions", Level: "write"}) {
		t.Fatalf("permissions = %+v", a.Permissions)
	}
}

func TestAppPermissionsOrganizationActionUsesOrganizationPage(t *testing.T) {
	g := newGH()
	g.inst[10] = github.Installation{ID: 10, AccountLogin: "org", AccountType: "Organization",
		Permissions: map[string]string{"administration": "read", "actions": "read", "contents": "read", "metadata": "read"}}
	r := repo(4, "org/d", nil)
	r.InstallationID = 10
	env := doctor.Env{GitHub: g, Fleet: &fleet{repos: []doctor.Repository{r}}}
	fs := run(t, env, "github.app.permissions")
	if len(fs) != 1 || fs[0].Action == nil || fs[0].Action.URL != "https://github.com/organizations/org/settings/installations/10" {
		t.Fatalf("findings = %+v", fs)
	}
	names := []string{}
	for _, p := range fs[0].Action.Permissions {
		names = append(names, p.Name)
	}
	if len(names) < 3 || names[0] != "actions" {
		t.Fatalf("permissions not sorted or incomplete: %v", names)
	}
}

func TestAppPermissionsOKHasNoAction(t *testing.T) {
	g := newGH()
	full := map[string]string{"administration": "write", "actions": "write", "actions_variables": "write", "contents": "read", "metadata": "read"}
	g.inst[7] = github.Installation{ID: 7, AccountLogin: "o", AccountType: "User", Permissions: full}
	env := doctor.Env{GitHub: g, Fleet: &fleet{repos: []doctor.Repository{repo(1, "o/a", nil)}}}
	for _, f := range run(t, env, "github.app.permissions") {
		if f.Action != nil {
			t.Fatalf("finding with every permission has an action: %+v", f)
		}
	}
}
