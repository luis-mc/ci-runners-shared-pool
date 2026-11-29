package auth

import (
	"context"
	"errors"
	"net/url"
	"testing"
)

const foreignConsole = "https://rebind.example:8460"

func TestSignInStartsOnlyOnOwnAddresses(t *testing.T) {
	ctx := context.Background()
	e := newEnv(t)
	e.withApp()
	e.withProbe()
	_, err := e.svc.StartSignIn(ctx, SignInOptions{Origin: foreignConsole, SameMachine: true})
	if !errors.Is(err, ErrNotOwnAddress) {
		t.Fatalf("a start address that is not the controller's own: want ErrNotOwnAddress, got %v", err)
	}
	if n := len(e.svc.states.m); n != 0 {
		t.Fatalf("a refused start left %d state entries", n)
	}
	s, err := e.svc.StartSignIn(ctx, SignInOptions{Origin: lanConsole, SameMachine: true})
	if err != nil || s.HandoffBind == "" {
		t.Fatalf("a start on the LAN address of the controller: %v %q", err, s.HandoffBind)
	}
}

func TestStoredHandoffAddressIsCheckedAtCallbackAndRedeem(t *testing.T) {
	ctx := context.Background()
	// At the callback: a stored row with a foreign origin builds no redirect.
	e := newEnv(t)
	e.withApp()
	e.withProbe()
	e.fake.AddUser(1, "alice")
	setup, _ := e.svc.NewSetupCode(ctx)
	cookie, err := e.svc.RedeemSetupCode(ctx, setup)
	if err != nil {
		t.Fatal(err)
	}
	start, err := e.svc.StartSignIn(ctx, SignInOptions{Origin: lanConsole, SameMachine: true, SetupCookie: cookie})
	if err != nil {
		t.Fatal(err)
	}
	u, _ := url.Parse(start.RedirectURL)
	state := u.Query().Get("state")
	data, ok := e.svc.states.peek("signin", state)
	if !ok {
		t.Fatal("no stored sign-in")
	}
	data["handoff_origin"] = foreignConsole
	e.fake.IssueOAuthCode("hc", 1, u.Query().Get("code_challenge"))
	si, err := e.svc.CompleteSignIn(ctx, "hc", state, devConsole)
	if err == nil || si.Handoff != nil || si.Cookie != "" {
		t.Fatalf("callback with a foreign stored origin: %+v %v", si, err)
	}

	// At the redeem: a stored handoff row with a foreign origin is refused,
	// even when the request names the same origin.
	e2 := newEnv(t)
	start2, si2, state2 := e2.handoffRun(t)
	d, ok := e2.svc.states.peek("handoff", si2.Handoff.Code)
	if !ok {
		t.Fatal("no stored handoff")
	}
	d["origin"] = foreignConsole
	if _, err := e2.svc.RedeemHandoff(ctx, si2.Handoff.Code, state2, foreignConsole, start2.HandoffBind); !errors.Is(err, ErrBadCode) {
		t.Fatalf("redeem with a foreign stored origin: %v", err)
	}
}
