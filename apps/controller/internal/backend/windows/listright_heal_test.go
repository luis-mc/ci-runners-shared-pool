package windows

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/persistent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// runningRig is stoppedRig with a service that is running.
func runningRig(t *testing.T) (*rig, *scripted) {
	t.Helper()
	r := newRig(t)
	spec := r.spec()
	if err := start(t, r, spec, backend.StartConfig{Registration: "REGTOKEN"}); err != nil {
		t.Fatal(err)
	}
	svc := persistent.ServiceName(spec.GitHubURL, spec.Name)
	row := `{"Name":"` + svc + `","State":"Running","PathName":"\"C:\\ProgramData\\crsp\\runners\\box-1\\bin\\RunnerService.exe\"","StartName":".\\crsp-box-1"}`
	sc := &scripted{}
	sc.fn = func(_ int, c sys.Command) sys.Result {
		switch {
		case strings.Contains(c.Stdin, "Name LIKE"):
			return sys.Result{Stdout: row}
		case strings.Contains(c.Stdin, "SID.Value"):
			return sys.Result{Stdout: testSID + "\r\n"}
		case strings.Contains(c.String(), "/findsid"):
			return sys.Result{Stdout: "SID Found: " + c.Args[0] + "\r\n"}
		}
		return sys.Result{Stdout: "regranted=False\r\n"}
	}
	d := r.b.d
	d.Cmd = sc
	r.b = New(d, Config{Root: r.b.cfg.Root, NewPassword: r.b.cfg.NewPassword})
	return r, sc
}

// CRSP803: the installer resets the data folder on every update and wipes the
// list grants; the heal pass gives the group and the account their right again
// even when every service is running, on every pass.
func TestHealGrantsTheListRightsOnEveryPassEvenWhenServicesRun(t *testing.T) {
	r, sc := runningRig(t)
	for pass := 1; pass <= 2; pass++ {
		before := len(sc.calls)
		got, err := r.b.HealServices(context.Background())
		if err != nil || len(got) != 1 || !got[0].Running {
			t.Fatalf("pass %d: %+v %v", pass, got, err)
		}
		group := callTexts(sc.calls[before:], isListRight)
		want := []string{
			`icacls C:\ProgramData\crsp\runners /grant ` + runners.RunnersGroup + `:(RX) /C`,
			`icacls C:\ProgramData\crsp /grant ` + runners.RunnersGroup + `:(RX) /C`,
		}
		if strings.Join(group, "\n") != strings.Join(want, "\n") {
			t.Errorf("pass %d group grants = %q", pass, group)
		}
		if acct := callTexts(sc.calls[before:], isAccountGrant); strings.Join(acct, "\n") != grantRoot+"\n"+grantParent {
			t.Errorf("pass %d account grants = %q", pass, acct)
		}
	}
}
