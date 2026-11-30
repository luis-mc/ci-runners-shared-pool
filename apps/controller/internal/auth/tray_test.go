package auth

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"
)

func TestTrayLinkOnceLoopbackOnly(t *testing.T) { // tray R5.7, R6.1
	e := newEnv(t)
	ctx := context.Background()
	e.ownerSignIn(1, "alice")
	code, err := e.svc.IssueLink(ctx, 1, LinkSignIn, "/machines")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.svc.RedeemLink(ctx, code, "192.168.1.9:5555"); !errors.Is(err, ErrLoopbackOnly) {
		t.Fatalf("from the network: %v", err)
	}
	si, err := e.svc.RedeemLink(ctx, code, "127.0.0.1:5555")
	if err != nil || si.ReturnTo != "/machines" || si.Principal.Source != "tray" || si.Principal.UserID != 1 {
		t.Fatalf("%+v %v", si, err)
	}
	if _, err := e.svc.RedeemLink(ctx, code, "127.0.0.1:5555"); !errors.Is(err, ErrBadCode) {
		t.Fatalf("used: %v", err)
	}
	if _, err := e.svc.Authenticate(ctx, si.Cookie); err != nil {
		t.Fatal("the link makes a working session")
	}
	if !hasAudit(e.store, "auth.link_failed") {
		t.Fatal("audit")
	}
	noSecretIn(t, e.store.Dump(), code)
}

func TestTrayLinkExpiresAfter60Seconds(t *testing.T) { // tray R6.1
	e := newEnv(t)
	ctx := context.Background()
	e.ownerSignIn(1, "alice")
	code, _ := e.svc.IssueLink(ctx, 1, LinkSignIn, "/")
	e.advance(LinkTTL + time.Second)
	if _, err := e.svc.RedeemLink(ctx, code, "[::1]:4000"); !errors.Is(err, ErrBadCode) {
		t.Fatal(err)
	}
	if LinkTTL != 60*time.Second {
		t.Fatal("60 seconds")
	}
}

func TestTrayLinkTargetSafe(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.ownerSignIn(1, "alice")
	code, _ := e.svc.IssueLink(ctx, 1, LinkSignIn, "//evil.example")
	si, _ := e.svc.RedeemLink(ctx, code, "127.0.0.1:1")
	if si.ReturnTo != "/" {
		t.Fatalf("%q", si.ReturnTo)
	}
	if _, err := e.svc.IssueLink(ctx, 1, "other", "/"); err == nil {
		t.Fatal("purpose")
	}
	if _, err := e.svc.IssueLink(ctx, 99, LinkSignIn, "/"); err == nil {
		t.Fatal("unknown user")
	}
	if len(code) < 22 {
		t.Fatalf("128 bits need 22 base64 characters, got %d", len(code))
	}
}

// bindSignIn signs a GitHub user in with a tray ticket and returns the result.
func (e *env) bindSignIn(t *testing.T, ticket string, id int64, code string) SignedIn {
	t.Helper()
	ctx := context.Background()
	start, err := e.svc.StartSignIn(ctx, SignInOptions{Origin: devConsole, BindTray: ticket})
	if err != nil {
		t.Fatal(err)
	}
	e.fake.IssueOAuthCode(code, id, mustQuery(t, start.RedirectURL, "code_challenge"))
	si, err := e.svc.CompleteSignIn(ctx, code, mustQuery(t, start.RedirectURL, "state"), devConsole)
	if err != nil {
		t.Fatal(err)
	}
	return si
}

func TestTrayBindingNeedsConfirmation(t *testing.T) { // tray R5.9
	e := newEnv(t)
	ctx := context.Background()
	owner := e.ownerSignIn(1, "alice").Principal
	e.addUser(owner, 2, "bob", RoleViewer)
	if _, err := e.svc.IssueLinkForOSUser(ctx, "m1", "S-1-5-21-1", "/"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("no binding yet: %v", err)
	}
	ticket := e.svc.CreateBindTicketFor("m1", "S-1-5-21-1", "ci-account")
	si := e.bindSignIn(t, ticket, 2, "bindcode")
	// Signing in alone binds nothing and leads to the confirm page.
	if _, err := e.svc.IssueLinkForOSUser(ctx, "m1", "S-1-5-21-1", "/"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("sign-in alone must not bind: %v", err)
	}
	if !strings.HasPrefix(si.ReturnTo, TrayLinkPath+"?ticket=") {
		t.Fatalf("return to the confirm page: %q", si.ReturnTo)
	}
	pr, err := e.svc.TrayBindPrompt(ctx, si.Principal, ticket)
	if err != nil || pr.Account != "ci-account" || pr.Login != "bob" {
		t.Fatalf("the page names the account and the user: %+v %v", pr, err)
	}
	// Another session cannot read or confirm it.
	other := e.signIn(1, "").Principal
	if _, err := e.svc.TrayBindPrompt(ctx, other, ticket); !errors.Is(err, ErrNotFound) {
		t.Fatalf("another session: %v", err)
	}
	if err := e.svc.ConfirmTrayBind(ctx, other, ticket); !errors.Is(err, ErrNotFound) {
		t.Fatalf("another session confirms: %v", err)
	}
	if err := e.svc.ConfirmTrayBind(ctx, si.Principal, ticket); err != nil {
		t.Fatal(err)
	}
	code, err := e.svc.IssueLinkForOSUser(ctx, "m1", "S-1-5-21-1", "/")
	if err != nil {
		t.Fatal(err)
	}
	rs, err := e.svc.RedeemLink(ctx, code, "127.0.0.1:9")
	if err != nil || rs.Principal.UserID != 2 {
		t.Fatalf("the link signs in as the linked user: %+v %v", rs, err)
	}
	if _, err := e.svc.IssueLinkForOSUser(ctx, "m1", "other-os-user", "/"); !errors.Is(err, ErrNotFound) {
		t.Fatal("binding is per OS user")
	}
	// A ticket works once.
	if err := e.svc.ConfirmTrayBind(ctx, si.Principal, ticket); !errors.Is(err, ErrNotFound) {
		t.Fatalf("a used ticket: %v", err)
	}
	if !hasAudit(e.store, "auth.tray_bound") {
		t.Fatal("audit")
	}
}

func TestTrayBindingCancelDropsTicket(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	owner := e.ownerSignIn(1, "alice").Principal
	e.addUser(owner, 2, "bob", RoleViewer)
	ticket := e.svc.CreateBindTicketFor("m1", "S-1-5-21-1", "ci-account")
	si := e.bindSignIn(t, ticket, 2, "c1")
	if err := e.svc.CancelTrayBind(ctx, si.Principal, ticket); err != nil {
		t.Fatal(err)
	}
	if err := e.svc.ConfirmTrayBind(ctx, si.Principal, ticket); !errors.Is(err, ErrNotFound) {
		t.Fatalf("confirm after cancel: %v", err)
	}
	if _, err := e.store.GetTrayBinding(ctx, "m1", "S-1-5-21-1"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("nothing linked: %v", err)
	}
}

func TestTrayBindingTicketTakenBySecondSignIn(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	owner := e.ownerSignIn(1, "alice").Principal
	e.addUser(owner, 2, "bob", RoleViewer)
	ticket := e.svc.CreateBindTicketFor("m1", "S-1-5-21-1", "ci-account")
	first := e.bindSignIn(t, ticket, 2, "t1")
	second := e.bindSignIn(t, ticket, 1, "t2")
	if strings.HasPrefix(second.ReturnTo, TrayLinkPath) {
		t.Fatalf("a claimed ticket is not offered again: %q", second.ReturnTo)
	}
	if err := e.svc.ConfirmTrayBind(ctx, second.Principal, ticket); !errors.Is(err, ErrNotFound) {
		t.Fatalf("second session: %v", err)
	}
	if err := e.svc.ConfirmTrayBind(ctx, first.Principal, ticket); err != nil {
		t.Fatal(err)
	}
}

func TestTrayBindingTicketExpires(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	owner := e.ownerSignIn(1, "alice").Principal
	e.addUser(owner, 2, "bob", RoleViewer)
	ticket := e.svc.CreateBindTicketFor("m1", "S-1-5-21-1", "")
	si := e.bindSignIn(t, ticket, 2, "x1")
	e.advance(StateTTL + time.Second)
	if err := e.svc.ConfirmTrayBind(ctx, si.Principal, ticket); !errors.Is(err, ErrNotFound) {
		t.Fatalf("old ticket: %v", err)
	}
}

func TestTrayLinksListAndRemove(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	owner := e.ownerSignIn(1, "alice").Principal
	bob := e.addUser(owner, 2, "bob", RoleViewer)
	e.addUser(owner, 3, "carol", RoleViewer)
	_ = e.store.UpsertTrayBinding(ctx, TrayBinding{MachineID: "m1", OSUserID: "S-1", UserID: bob.GitHubID})
	_ = e.store.UpsertTrayBinding(ctx, TrayBinding{MachineID: "m1", OSUserID: "S-2", UserID: 3})
	bobP := Principal{UserID: 2, Login: "bob", Role: RoleViewer}
	mine, err := e.svc.ListTrayBindings(ctx, bobP)
	if err != nil || len(mine) != 1 || mine[0].Login != "bob" {
		t.Fatalf("a user sees own links: %+v %v", mine, err)
	}
	all, _ := e.svc.ListTrayBindings(ctx, owner)
	if len(all) != 2 {
		t.Fatalf("an admin sees all: %+v", all)
	}
	if err := e.svc.RemoveTrayBinding(ctx, bobP, all[1].ID); !errors.Is(err, ErrForbidden) {
		t.Fatalf("not own link: %v", err)
	}
	if err := e.svc.RemoveTrayBinding(ctx, bobP, mine[0].ID); err != nil {
		t.Fatal(err)
	}
	if err := e.svc.RemoveTrayBinding(ctx, owner, all[1].ID); err != nil {
		t.Fatal(err)
	}
	if left, _ := e.svc.ListTrayBindings(ctx, owner); len(left) != 0 {
		t.Fatalf("%+v", left)
	}
	if err := e.svc.RemoveTrayBinding(ctx, owner, "!!"); !errors.Is(err, ErrNotFound) {
		t.Fatal(err)
	}
}
