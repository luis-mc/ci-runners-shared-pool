package main

import (
	"context"
	"errors"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/tray"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/trayserver"
)

type fakeRoles struct {
	users    map[string]auth.User // by OS user
	hasOwner bool
	stateErr error
}

func (f fakeRoles) RoleOfOSUser(_ context.Context, machineID, osUser string) (auth.User, error) {
	if machineID != trayMachineID {
		return auth.User{}, auth.ErrNotFound
	}
	u, ok := f.users[osUser]
	if !ok {
		return auth.User{}, auth.ErrNotFound
	}
	return u, nil
}

func (f fakeRoles) State(context.Context) (auth.SetupState, error) {
	return auth.SetupState{HasOwner: f.hasOwner}, f.stateErr
}

// recorder is the backend behind the guard: it records what ran.
type recorder struct {
	calls  []string
	caller trayserver.Caller
}

func (r *recorder) note(name string, c trayserver.Caller) (tray.Response, error) {
	r.calls = append(r.calls, name)
	r.caller = c
	return tray.Response{}, nil
}
func (r *recorder) Status(context.Context) (tray.Response, error) { return r.note("status", r.caller) }
func (r *recorder) Check(_ context.Context, c trayserver.Caller) (tray.Response, error) {
	return r.note("check", c)
}
func (r *recorder) Install(_ context.Context, c trayserver.Caller) (tray.Response, error) {
	return r.note("install", c)
}
func (r *recorder) Cancel(_ context.Context, c trayserver.Caller) (tray.Response, error) {
	return r.note("cancel", c)
}
func (r *recorder) SetMode(_ context.Context, c trayserver.Caller, _ string) (tray.Response, error) {
	return r.note("mode", c)
}
func (r *recorder) Pause(_ context.Context, c trayserver.Caller, _ string) (tray.Response, error) {
	return r.note("pause", c)
}
func (r *recorder) Resume(_ context.Context, c trayserver.Caller) (tray.Response, error) {
	return r.note("resume", c)
}
func (r *recorder) Link(_ context.Context, c trayserver.Caller, _ string) (string, error) {
	_, err := r.note("link", c)
	return "https://console.test/", err
}

type trayCall struct {
	name string
	run  func(g guardedTray, c trayserver.Caller) error
}

var changingCalls = []trayCall{
	{"check", func(g guardedTray, c trayserver.Caller) error {
		_, err := g.Check(context.Background(), c)
		return err
	}},
	{"install", func(g guardedTray, c trayserver.Caller) error {
		_, err := g.Install(context.Background(), c)
		return err
	}},
	{"cancel", func(g guardedTray, c trayserver.Caller) error {
		_, err := g.Cancel(context.Background(), c)
		return err
	}},
	{"mode", func(g guardedTray, c trayserver.Caller) error {
		_, err := g.SetMode(context.Background(), c, "paused")
		return err
	}},
	{"pause", func(g guardedTray, c trayserver.Caller) error {
		_, err := g.Pause(context.Background(), c, "until_resumed")
		return err
	}},
	{"resume", func(g guardedTray, c trayserver.Caller) error {
		_, err := g.Resume(context.Background(), c)
		return err
	}},
}

func newGuard(roles fakeRoles) (guardedTray, *recorder) {
	rec := &recorder{}
	return guardedTray{Next: rec, Roles: roles}, rec
}

// tray R5.9: a call that changes something needs a tray linked to a console user
// with the role the console asks for; nothing changes without it.
func TestTrayCallsNeedTheConsoleRole(t *testing.T) {
	roles := fakeRoles{hasOwner: true, users: map[string]auth.User{
		"S-viewer": {Login: "vera", Role: auth.RoleViewer},
		"S-admin":  {Login: "adam", Role: auth.RoleAdmin},
		"S-owner":  {Login: "olga", Role: auth.RoleOwner},
	}}
	for _, call := range changingCalls {
		t.Run(call.name, func(t *testing.T) {
			g, rec := newGuard(roles)
			for _, os := range []string{"S-unlinked", "S-viewer"} {
				err := call.run(g, trayserver.Caller{OSUser: os, Local: true})
				if err == nil || err.Error() != trayNotAllowedAdmin {
					t.Fatalf("%s: %v", os, err)
				}
			}
			if len(rec.calls) != 0 {
				t.Fatalf("a refused call changed something: %v", rec.calls)
			}
			for _, os := range []string{"S-admin", "S-owner"} {
				if err := call.run(g, trayserver.Caller{OSUser: os}); err != nil {
					t.Fatalf("%s: %v", os, err)
				}
			}
			if len(rec.calls) != 2 || rec.calls[0] != call.name {
				t.Fatalf("an admin and the owner run it: %v", rec.calls)
			}
			if rec.caller.ConsoleUser != "olga" || rec.caller.OSUser != "S-owner" {
				t.Fatalf("the audit actor names the OS user and the console user: %+v", rec.caller)
			}
		})
	}
}

// A role that was taken away, or a user who was removed, counts at the next call.
func TestTrayRoleIsReadAtEachCall(t *testing.T) {
	users := map[string]auth.User{"S-a": {Login: "adam", Role: auth.RoleAdmin}}
	g, rec := newGuard(fakeRoles{hasOwner: true, users: users})
	if _, err := g.Pause(context.Background(), trayserver.Caller{OSUser: "S-a"}, "one_hour"); err != nil {
		t.Fatal(err)
	}
	users["S-a"] = auth.User{Login: "adam", Role: auth.RoleViewer}
	if _, err := g.Pause(context.Background(), trayserver.Caller{OSUser: "S-a"}, "one_hour"); err == nil {
		t.Fatal("a demoted user still paused")
	}
	if len(rec.calls) != 1 {
		t.Fatalf("%v", rec.calls)
	}
}

func TestTrayStatusStaysOpen(t *testing.T) {
	g, rec := newGuard(fakeRoles{hasOwner: true})
	c := trayserver.Caller{OSUser: "S-unlinked"}
	if _, err := g.Status(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(rec.calls) != 1 {
		t.Fatalf("%v %+v", rec.calls, c)
	}
}

// The role of each tray call is the one the console asks for, from the same table.
func TestTrayCallsUseTheConsoleRoles(t *testing.T) {
	for op, want := range map[string]auth.Role{opTrayInstall: auth.RoleAdmin, opTrayCancel: auth.RoleAdmin, opTrayMachine: auth.RoleAdmin, opTrayCheck: auth.RoleAdmin} {
		got, ok := api.MinimumRole(op)
		if !ok || got != want {
			t.Errorf("%s: %v %v, want %v", op, got, ok, want)
		}
	}
}

// Before the console has an owner, the one-time setup code goes only to a
// caller the OS vouches for as the person at this machine.
func TestTraySetupLinkOnlyToALocalCaller(t *testing.T) {
	g, rec := newGuard(fakeRoles{hasOwner: false})
	err := func() error {
		_, err := g.Link(context.Background(), trayserver.Caller{OSUser: "S-job", Local: false}, "/")
		return err
	}()
	if err == nil || err.Error() != trayNotAllowedSetup {
		t.Fatalf("a caller that is not local got the setup link: %v", err)
	}
	if len(rec.calls) != 0 {
		t.Fatalf("%v", rec.calls)
	}
	if _, err := g.Link(context.Background(), trayserver.Caller{OSUser: "S-me", Local: true}, "/"); err != nil {
		t.Fatal(err)
	}
	// With an owner, the link of any caller is its own sign-in link (or the
	// linking sign-in): the setup code is not in play.
	g, rec = newGuard(fakeRoles{hasOwner: true})
	if _, err := g.Link(context.Background(), trayserver.Caller{OSUser: "S-job"}, "/"); err != nil || len(rec.calls) != 1 {
		t.Fatalf("%v %v", err, rec.calls)
	}
	// An unreadable sign-in state refuses.
	g, _ = newGuard(fakeRoles{stateErr: errors.New("db")})
	if _, err := g.Link(context.Background(), trayserver.Caller{OSUser: "S-me", Local: true}, "/"); err == nil {
		t.Fatal("state error")
	}
}
