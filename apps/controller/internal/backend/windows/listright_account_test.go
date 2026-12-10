package windows

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/persistent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys/sysfake"
)

const (
	grantRoot   = `icacls C:\ProgramData\crsp\runners /grant *` + testSID + `:(RX)`
	grantParent = `icacls C:\ProgramData\crsp /grant *` + testSID + `:(RX)`
	revokeRoot  = `icacls C:\ProgramData\crsp\runners /remove:g *` + testSID
	revokeUp    = `icacls C:\ProgramData\crsp /remove:g *` + testSID
)

func callTexts(cmds []sys.Command, pick func(sys.Command) bool) []string {
	var out []string
	for _, c := range cmds {
		if pick(c) {
			out = append(out, c.String())
		}
	}
	return out
}

func isAccountGrant(c sys.Command) bool {
	return c.Name == "icacls" && strings.Contains(c.String(), "/grant *")
}

// R5.183: on an add the account gets list folder and traverse on the runners
// folder and the folder above it, by SID, with no inheritance and no read of
// files, after the account exists and before the service is made.
func TestAccountGetsListRightOnCreate(t *testing.T) {
	r := newRig(t)
	if err := start(t, r, r.spec(), backend.StartConfig{Registration: "REGTOKEN"}); err != nil {
		t.Fatal(err)
	}
	got := callTexts(r.cmd.Calls, isAccountGrant)
	if strings.Join(got, "\n") != grantRoot+"\n"+grantParent {
		t.Fatalf("calls = %q", got)
	}
	for _, g := range got {
		if strings.ContainsAny(g, "()") && !strings.HasSuffix(g, ":(RX)") {
			t.Errorf("extra flags: %s", g)
		}
		if strings.Contains(g, "crsp-box-1") {
			t.Errorf("the name is used, not the SID: %s", g)
		}
	}
	first := -1
	for i, c := range r.cmd.Calls {
		if isAccountGrant(c) {
			first = i
			break
		}
	}
	if first < idx(r, "New-LocalUser") || first > idx(r, "New-Service") {
		t.Errorf("grant at %d, outside account..service", first)
	}
}

// R5.183: a failed grant stops the add before the folder is locked or the
// service made, and the clean-up takes the grant back and names nothing left.
func TestAccountListRightFailureStopsTheAdd(t *testing.T) {
	r := newRig(t)
	r.cmd.Rules = withSID([]sysfake.Rule{{Match: "/grant *" + testSID, Result: sys.Result{ExitCode: 5, Stderr: "Access is denied."}}})
	err := start(t, r, r.spec(), backend.StartConfig{Registration: "REGTOKEN"})
	if err == nil || !strings.Contains(err.Error(), "list") || !strings.Contains(err.Error(), "Access is denied") {
		t.Fatalf("err = %v", err)
	}
	if idx(r, "New-Service") >= 0 || idx(r, "SetAccessRuleProtection") >= 0 {
		t.Error("the add went on after the failed grant")
	}
	if len(callTexts(r.cmd.Calls, func(c sys.Command) bool { return c.Name == "takeown" })) != 0 {
		t.Error("the folder was reset after the failed grant")
	}
	got := callTexts(r.cmd.Calls, func(c sys.Command) bool { return strings.Contains(c.String(), "/remove:g") })
	if strings.Join(got, "\n") != revokeRoot+"\n"+revokeUp {
		t.Errorf("revoke = %q", got)
	}
}

// R5.183: removing the runner takes the grant back by SID before the account
// goes, and a second clean-up (no account, no SID) still passes.
func TestAccountListRightRevokedOnRemove(t *testing.T) {
	r := newRig(t)
	spec := r.spec()
	if err := start(t, r, spec, backend.StartConfig{Registration: "REGTOKEN"}); err != nil {
		t.Fatal(err)
	}
	svc := persistent.ServiceName(spec.GitHubURL, spec.Name)
	row := `{"Name":"` + svc + `","State":"Running","PathName":"\"C:\\ProgramData\\crsp\\runners\\box-1\\bin\\RunnerService.exe\"","StartName":".\\crsp-box-1"}`
	r.cmd.Rules = withSID([]sysfake.Rule{{Match: "Name LIKE", Result: sys.Result{Stdout: row}}})
	n := len(r.cmd.Calls)
	if err := r.b.CleanUp(context.Background(), backend.Handle{Ref: svc}); err != nil {
		t.Fatal(err)
	}
	after := r.cmd.Calls[n:]
	got := callTexts(after, func(c sys.Command) bool { return strings.Contains(c.String(), "/remove:g") })
	if strings.Join(got, "\n") != revokeRoot+"\n"+revokeUp {
		t.Fatalf("revoke = %q", got)
	}
	rev, rm := -1, -1
	for i, c := range after {
		if strings.Contains(c.String(), "/remove:g") && rev < 0 {
			rev = i
		}
		if strings.Contains(c.Stdin, "Remove-LocalUser") {
			rm = i
		}
	}
	if rev < 0 || rm < rev {
		t.Errorf("revoke at %d, account removed at %d", rev, rm)
	}
}

// R5.183: a revoke that fails is an error of the clean-up.
func TestAccountListRightRevokeFailureIsReported(t *testing.T) {
	r := newRig(t)
	spec := r.spec()
	if err := start(t, r, spec, backend.StartConfig{Registration: "REGTOKEN"}); err != nil {
		t.Fatal(err)
	}
	svc := persistent.ServiceName(spec.GitHubURL, spec.Name)
	row := `{"Name":"` + svc + `","State":"Running","PathName":"\"C:\\ProgramData\\crsp\\runners\\box-1\\bin\\RunnerService.exe\"","StartName":".\\crsp-box-1"}`
	r.cmd.Rules = withSID([]sysfake.Rule{
		{Match: "/remove:g", Result: sys.Result{ExitCode: 5, Stderr: "Access is denied."}},
		{Match: "Name LIKE", Result: sys.Result{Stdout: row}},
	})
	err := r.b.CleanUp(context.Background(), backend.Handle{Ref: svc})
	if err == nil || !strings.Contains(err.Error(), "Access is denied") {
		t.Fatalf("err = %v", err)
	}
}

func listRightRepairRig(t *testing.T, has bool) (*rig, *scripted) {
	t.Helper()
	return stoppedRigFn(t, func(_ int, c sys.Command) sys.Result {
		switch {
		case strings.Contains(c.Stdin, "SID.Value"):
			return sys.Result{Stdout: testSID + "\r\n"}
		case strings.Contains(c.String(), "/findsid"):
			if has {
				return sys.Result{Stdout: "SID Found: " + c.Args[0] + "\r\n"}
			}
			return sys.Result{Stdout: "No files with a matching SID were found.\r\n"}
		}
		return sys.Result{Stdout: "regranted=False\r\n"}
	})
}

// R5.183: a runner whose account lacks the grant gets it once at start, with
// one log line; the next pass finds it and does nothing.
func TestHealRepairsTheListRightOnce(t *testing.T) {
	has := false
	r, sc := listRightRepairRig(t, false)
	sc.fn = wrapFindsid(sc.fn, &has)
	if _, err := r.b.HealServices(context.Background()); err != nil {
		t.Fatal(err)
	}
	got := callTexts(sc.calls, isAccountGrant)
	if strings.Join(got, "\n") != grantRoot+"\n"+grantParent {
		t.Fatalf("grants = %q", got)
	}
	lines := 0
	for _, l := range r.logs {
		if strings.HasPrefix(l, "acl: gave crsp-box-1 the right to list") {
			lines++
		}
	}
	if lines != 1 {
		t.Errorf("log lines = %d (%v)", lines, r.logs)
	}
	has = true
	if _, err := r.b.HealServices(context.Background()); err != nil {
		t.Fatal(err)
	}
	// CRSP803: the next pass grants again (an old (RD,X) entry lacks
	// SYNCHRONIZE), but says nothing: the log line is for a missing entry only.
	if n := len(callTexts(sc.calls, isAccountGrant)); n != 4 {
		t.Errorf("second pass: %d grants, want 4", n)
	}
	lines = 0
	for _, l := range r.logs {
		if strings.HasPrefix(l, "acl: gave crsp-box-1 the right to list") {
			lines++
		}
	}
	if lines != 1 {
		t.Errorf("log lines after the second pass = %d (%v)", lines, r.logs)
	}
}

// CRSP803: a runner that has an entry is granted again on every pass, with
// (RX), and no log line: the installer wipes the entry on every update and an
// old (RD,X) entry lacks SYNCHRONIZE.
func TestHealGrantsAnExistingEntryAgainQuietly(t *testing.T) {
	r, sc := listRightRepairRig(t, true)
	if _, err := r.b.HealServices(context.Background()); err != nil {
		t.Fatal(err)
	}
	got := callTexts(sc.calls, isAccountGrant)
	if strings.Join(got, "\n") != grantRoot+"\n"+grantParent {
		t.Errorf("grants = %q", got)
	}
	for _, l := range r.logs {
		if strings.HasPrefix(l, "acl: gave") {
			t.Errorf("a quiet pass logged: %s", l)
		}
	}
}

// R5.183: a repair that fails is logged and does not stop the pass: the
// service is still started.
func TestHealRepairFailureIsLoggedAndPassGoesOn(t *testing.T) {
	r, sc := stoppedRigFn(t, func(_ int, c sys.Command) sys.Result {
		switch {
		case strings.Contains(c.Stdin, "SID.Value"):
			return sys.Result{Stdout: testSID + "\r\n"}
		case strings.Contains(c.String(), "/findsid"):
			return sys.Result{Stdout: "No files with a matching SID were found.\r\n"}
		case isAccountGrant(c):
			return sys.Result{ExitCode: 5, Stderr: "Access is denied."}
		}
		return sys.Result{Stdout: "regranted=False\r\n"}
	})
	got, err := r.b.HealServices(context.Background())
	if err != nil || len(got) != 1 || !got[0].Running {
		t.Fatalf("got %+v err %v", got, err)
	}
	found := false
	for _, l := range r.logs {
		if strings.Contains(l, "could not repair the list right") && strings.Contains(l, "Access is denied") {
			found = true
		}
	}
	if !found {
		t.Errorf("logs = %v", r.logs)
	}
	_ = sc
}

// wrapFindsid makes the findsid answer follow *has, after a grant.
func wrapFindsid(inner func(int, sys.Command) sys.Result, has *bool) func(int, sys.Command) sys.Result {
	return func(n int, c sys.Command) sys.Result {
		if strings.Contains(c.String(), "/findsid") {
			if *has {
				return sys.Result{Stdout: "SID Found: " + c.Args[0] + "\r\n"}
			}
			return sys.Result{Stdout: "No files with a matching SID were found.\r\n"}
		}
		return inner(n, c)
	}
}

func stoppedRigFn(t *testing.T, fn func(n int, c sys.Command) sys.Result) (*rig, *scripted) {
	t.Helper()
	r, sc, _ := stoppedRig(t, fn)
	return r, sc
}
