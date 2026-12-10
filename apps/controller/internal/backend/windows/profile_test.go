package windows

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/persistent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys/sysfake"
)

const (
	sidA = "S-1-5-21-1111-2222-3333-1004"
	sidB = "S-1-5-21-1111-2222-3333-1005"
	sidC = "S-1-5-21-1111-2222-3333-1006"
)

// CRSP805: which profiles qualify for deletion.
func TestOrphanProfilesSelection(t *testing.T) {
	local := []string{sidA, "S-1-5-21-1111-2222-3333-500"}
	profiles := []Profile{
		{SID: sidA, Path: `C:\Users\crsp-gameroompc-aaaa`},                                  // account exists: kept
		{SID: sidB, Path: `C:\Users\crsp-gameroompc-bbbb`},                                  // account gone: deleted
		{SID: sidC, Path: `C:\Users\crsp-gameroompc-cccc.GAMEROOMPC`},                       // account gone, machine suffix: deleted
		{SID: "S-1-5-21-1111-2222-3333-1007", Path: `C:\Users\CRSP-Upper-1`},                // case does not matter: deleted
		{SID: "S-1-5-21-1111-2222-3333-1008", Path: `C:\Users\crsp-loaded-1`, Loaded: true}, // loaded: never
		{SID: "S-1-5-21-1111-2222-3333-1009", Path: `C:\Users\luis`},                        // not a crsp profile: never
		{SID: "S-1-5-21-1111-2222-3333-1010", Path: `C:\Users\mycrsp-box`},                  // prefix inside the name: never
		{SID: "S-1-5-18", Path: `C:\Users\crsp-system`},                                     // not a local user SID: never
		{SID: "", Path: `C:\Users\crsp-nosid`},                                              // no SID: never
		{SID: "S-1-5-21-1111-2222-3333-1011", Path: `C:\Users\crsp-trailing-1\`},            // trailing slash: deleted
	}
	var got []string
	for _, p := range OrphanProfiles(profiles, local) {
		got = append(got, p.SID)
	}
	want := []string{sidB, sidC, "S-1-5-21-1111-2222-3333-1007", "S-1-5-21-1111-2222-3333-1011"}
	if strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("picked %v, want %v", got, want)
	}
}

// An empty account list means the list failed: nothing is deleted.
func TestOrphanProfilesNeedsAccountList(t *testing.T) {
	if got := OrphanProfiles([]Profile{{SID: sidB, Path: `C:\Users\crsp-x-1`}}, nil); len(got) != 0 {
		t.Fatalf("picked %v with no account list", got)
	}
}

type delFake struct {
	sids []string
	fail map[string]bool
}

func (d *delFake) del(sid string) error {
	d.sids = append(d.sids, sid)
	if d.fail[sid] {
		return errors.New("in use")
	}
	return nil
}

const profileList = `{"users":["` + sidA + `"],"profiles":[` +
	`{"sid":"` + sidA + `","path":"C:\\Users\\crsp-gameroompc-aaaa","loaded":false},` +
	`{"sid":"` + sidB + `","path":"C:\\Users\\crsp-gameroompc-bbbb","loaded":false},` +
	`{"sid":"` + sidC + `","path":"C:\\Users\\crsp-gameroompc-cccc.GAMEROOMPC","loaded":false},` +
	`{"sid":"S-1-5-21-1-2-3-1100","path":"C:\\Users\\luis","loaded":false}]}`

// The heal cleanup deletes only the crsp profiles whose account is gone, and carries on after a failure.
func TestCleanProfilesDeletesOrphans(t *testing.T) {
	r := newRig(t)
	d := &delFake{fail: map[string]bool{sidB: true}}
	r.b.cfg.DeleteProfile = d.del
	r.cmd.Rules = []sysfake.Rule{{Match: "Win32_UserProfile", Result: sys.Result{Stdout: profileList}}}
	gone, err := r.b.CleanProfiles(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(d.sids, ",") != sidB+","+sidC {
		t.Fatalf("delete calls %v", d.sids)
	}
	if len(gone) != 1 || !strings.Contains(gone[0], "cccc") {
		t.Fatalf("deleted %v", gone)
	}
}

func TestCleanProfilesListFailureDeletesNothing(t *testing.T) {
	r := newRig(t)
	d := &delFake{}
	r.b.cfg.DeleteProfile = d.del
	r.cmd.Rules = []sysfake.Rule{{Match: "Win32_UserProfile", Result: sys.Result{ExitCode: 1, Stderr: "boom"}}}
	if _, err := r.b.CleanProfiles(context.Background()); err == nil {
		t.Fatal("a failed list is an error")
	}
	if len(d.sids) != 0 {
		t.Fatalf("deleted %v after a failed list", d.sids)
	}
}

// Removing a runner removes its profile, by SID, after the account and the service.
func TestCleanUpDeletesProfileByRunnerSID(t *testing.T) {
	r := newRig(t)
	spec := r.spec()
	if err := start(t, r, spec, backend.StartConfig{Registration: "REGTOKEN"}); err != nil {
		t.Fatal(err)
	}
	svc := persistent.ServiceName(spec.GitHubURL, spec.Name)
	d := &delFake{}
	r.b.cfg.DeleteProfile = d.del
	r.cmd.Rules = withSID([]sysfake.Rule{{Match: "Win32_Service -Filter \"Name LIKE", Result: sys.Result{Stdout: `{"Name":"` + svc + `","State":"Running","PathName":"\"C:\\ProgramData\\crsp\\runners\\box-1\\bin\\RunnerService.exe\"","StartName":".\\crsp-box-1"}`}}})
	if err := r.b.CleanUp(context.Background(), backend.Handle{Ref: svc}); err != nil {
		t.Fatal(err)
	}
	if len(d.sids) != 1 || d.sids[0] != testSID {
		t.Fatalf("profile deleted for %v, want [%s]", d.sids, testSID)
	}
	if idx(r, "Remove-LocalUser") < 0 {
		t.Fatal("account not removed")
	}
}

// A profile that cannot be deleted does not fail the removal.
func TestCleanUpCarriesOnWhenProfileDeleteFails(t *testing.T) {
	r := newRig(t)
	spec := r.spec()
	if err := start(t, r, spec, backend.StartConfig{Registration: "REGTOKEN"}); err != nil {
		t.Fatal(err)
	}
	svc := persistent.ServiceName(spec.GitHubURL, spec.Name)
	d := &delFake{fail: map[string]bool{testSID: true}}
	r.b.cfg.DeleteProfile = d.del
	r.cmd.Rules = withSID([]sysfake.Rule{{Match: "Win32_Service -Filter \"Name LIKE", Result: sys.Result{Stdout: `{"Name":"` + svc + `","State":"Running","PathName":"\"C:\\ProgramData\\crsp\\runners\\box-1\\bin\\RunnerService.exe\"","StartName":".\\crsp-box-1"}`}}})
	if err := r.b.CleanUp(context.Background(), backend.Handle{Ref: svc}); err != nil {
		t.Fatalf("CleanUp failed over a profile: %v", err)
	}
	logged := strings.Join(r.logs, "\n")
	if !strings.Contains(logged, "could not delete the profile") {
		t.Fatalf("failure not logged: %s", logged)
	}
}

// The heal pass looks for orphan profiles once an hour, not on every pass.
func TestHealCleansProfilesOncePerHour(t *testing.T) {
	r := newRig(t)
	d := &delFake{}
	r.b.cfg.DeleteProfile = d.del
	r.cmd.Rules = []sysfake.Rule{
		{Match: "Name LIKE", Result: sys.Result{Stdout: "[]"}},
		{Match: "Win32_UserProfile", Result: sys.Result{Stdout: profileList}},
	}
	clock := time.Date(2026, 12, 10, 12, 0, 0, 0, time.UTC)
	r.b.now = func() time.Time { return clock }
	if _, err := r.b.HealServices(context.Background()); err != nil {
		t.Fatal(err)
	}
	n := len(d.sids)
	if n != 2 {
		t.Fatalf("first pass deleted %v", d.sids)
	}
	clock = clock.Add(10 * time.Minute)
	_, _ = r.b.HealServices(context.Background())
	if len(d.sids) != n {
		t.Fatalf("second pass within the hour deleted again: %v", d.sids)
	}
	clock = clock.Add(ProfileCleanEvery)
	_, _ = r.b.HealServices(context.Background())
	if len(d.sids) <= n {
		t.Fatalf("a pass an hour later did not look again: %v", d.sids)
	}
}
