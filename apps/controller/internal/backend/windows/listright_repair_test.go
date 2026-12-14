package windows

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// OPS120: a runner whose service account is a crsp account but whose folder has
// no readable metadata is not "managed", and the heal pass used to skip it, so
// its job failed with "Permission to read the directory contents is required".
// The list-right repair covers every crsp runner service under the runners
// folder, whatever the metadata says, and starts nothing.
func unmanagedRig(t *testing.T, startName, folder string) (*rig, *scripted) {
	t.Helper()
	r, sc := runningRig(t)
	row := `{"Name":"actions.runner.org-repo.ghost-1","State":"Stopped","PathName":"\"` + strings.ReplaceAll(folder, `\`, `\\`) + `\\bin\\RunnerService.exe\"","StartName":"` + strings.ReplaceAll(startName, `\`, `\\`) + `"}`
	sc.fn = func(_ int, c sys.Command) sys.Result {
		switch {
		case strings.Contains(c.Stdin, "Name LIKE"):
			return sys.Result{Stdout: row}
		case strings.Contains(c.Stdin, "SID.Value"):
			return sys.Result{Stdout: testSID + "\r\n"}
		case strings.Contains(c.String(), "/findsid"):
			return sys.Result{Stdout: "No files with a matching SID\r\n"}
		}
		return sys.Result{Stdout: "regranted=False\r\n"}
	}
	return r, sc
}

func TestRepairListRightsCoversARunnerWithNoMetadata(t *testing.T) {
	r, sc := unmanagedRig(t, `.\crsp-ghost-1`, `C:\ProgramData\crsp\runners\ghost-1`)
	n, err := r.b.RepairListRights(context.Background())
	if err != nil || n != 1 {
		t.Fatalf("n=%d err=%v", n, err)
	}
	if got := callTexts(sc.calls, isAccountGrant); strings.Join(got, "\n") != grantRoot+"\n"+grantParent {
		t.Fatalf("account grants = %q", got)
	}
	group := callTexts(sc.calls, isListRight)
	if len(group) != 2 {
		t.Fatalf("group grants = %q", group)
	}
	for _, c := range sc.calls {
		if strings.Contains(c.Stdin, "Start-Service") {
			t.Fatalf("the repair started a service: %s", c.Stdin)
		}
	}
}

// Never a right for a service that is not a crsp runner account, and never for
// a folder outside the runners folder.
func TestRepairListRightsSkipsForeignAccountsAndFolders(t *testing.T) {
	for _, tc := range []struct{ name, account, folder string }{
		{"foreign account", `.\someone`, `C:\ProgramData\crsp\runners\ghost-1`},
		{"local system", `LocalSystem`, `C:\ProgramData\crsp\runners\ghost-1`},
		{"other folder", `.\crsp-ghost-1`, `C:\actions-runner`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r, sc := unmanagedRig(t, tc.account, tc.folder)
			n, err := r.b.RepairListRights(context.Background())
			if err != nil || n != 0 {
				t.Fatalf("n=%d err=%v", n, err)
			}
			if g := callTexts(sc.calls, isAccountGrant); len(g) != 0 {
				t.Fatalf("grants = %q", g)
			}
			if g := callTexts(sc.calls, isListRight); len(g) != 0 {
				t.Fatalf("group grants = %q", g)
			}
		})
	}
}

func TestHealGivesTheListRightToARunnerWithNoMetadata(t *testing.T) {
	r, sc := unmanagedRig(t, `.\crsp-ghost-1`, `C:\ProgramData\crsp\runners\ghost-1`)
	if _, err := r.b.HealServices(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got := callTexts(sc.calls, isAccountGrant); strings.Join(got, "\n") != grantRoot+"\n"+grantParent {
		t.Fatalf("account grants = %q", got)
	}
	if got := callTexts(sc.calls, isListRight); len(got) != 2 {
		t.Fatalf("group grants = %q", got)
	}
}

// The plan never reads a file and never inherits: only the two folders, only
// (RX), never a recursive or inherited flag, never the runner folder itself.
func TestListRightPlanIsTwoFoldersNoInheritance(t *testing.T) {
	plan := ListRightPlan(`C:\ProgramData\crsp\runners`)
	if len(plan) != 2 {
		t.Fatalf("plan = %v", plan)
	}
	for _, c := range plan {
		s := c.String()
		if !strings.Contains(s, ":(RX)") || strings.Contains(s, "(OI)") || strings.Contains(s, "(CI)") || strings.Contains(s, "/T") || strings.Contains(s, "(F)") || strings.Contains(s, "(M)") {
			t.Errorf("wrong grant: %s", s)
		}
		if !strings.Contains(s, runners.RunnersGroup) {
			t.Errorf("not the runner group: %s", s)
		}
	}
	if strings.Contains(plan[0].String()+plan[1].String(), "secrets") {
		t.Error("plan touches a secrets folder")
	}
}
