package auth

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

// lifetimeEnv is the test env with a settable lifetime (D163).
func lifetimeEnv(t *testing.T, l SessionLifetime) *env {
	t.Helper()
	e := newEnv(t)
	e.svc.cfg.LoadSessionLifetime = func(context.Context) (SessionLifetime, error) { return l, nil }
	return e
}

func wantEnded(t *testing.T, err error, reason string) {
	t.Helper()
	if !errors.Is(err, ErrUnauthenticated) {
		t.Fatalf("an ended session answers as signed out: %v", err)
	}
	se, ok := SessionEnded(err)
	if !ok || se.Reason != reason {
		t.Fatalf("reason %+v, want %s", se, reason)
	}
}

func TestSessionLifetimeDefaultsAndRanges(t *testing.T) { // D163
	d := DefaultSessionLifetime()
	if d.Idle != 12*time.Hour || d.MaxAge != 7*24*time.Hour {
		t.Fatalf("defaults %+v", d)
	}
	if MinSessionIdle != 15*time.Minute || MaxSessionIdle != 30*24*time.Hour ||
		MinSessionMaxAge != time.Hour || MaxSessionMaxAge != 90*24*time.Hour {
		t.Fatal("ranges: idle 15 minutes to 30 days, maximum 1 hour to 90 days")
	}
	for _, c := range []struct {
		l    SessionLifetime
		bad  int
		name string
	}{
		{d, 0, "defaults"},
		{SessionLifetime{MinSessionIdle, MinSessionMaxAge}, 0, "lowest"},
		{SessionLifetime{MaxSessionIdle, MaxSessionMaxAge}, 0, "highest"},
		{SessionLifetime{MinSessionIdle - time.Minute, d.MaxAge}, 1, "idle too short"},
		{SessionLifetime{MaxSessionIdle + time.Minute, d.MaxAge}, 1, "idle too long"},
		{SessionLifetime{d.Idle, MinSessionMaxAge - time.Minute}, 1, "maximum too short"},
		{SessionLifetime{d.Idle, MaxSessionMaxAge + time.Minute}, 1, "maximum too long"},
		{SessionLifetime{0, 0}, 2, "never is not offered"},
	} {
		if got := len(c.l.Check()); got != c.bad {
			t.Errorf("%s: %d problems, want %d", c.name, got, c.bad)
		}
	}
	// A stored value out of range falls back to the default, never to "no limit".
	if got := (SessionLifetime{}).orDefault(); got != d {
		t.Fatalf("orDefault %+v", got)
	}
}

func TestSessionEndsAfterIdleTime(t *testing.T) { // D163
	e := lifetimeEnv(t, SessionLifetime{Idle: 15 * time.Minute, MaxAge: 7 * 24 * time.Hour})
	ctx := context.Background()
	si := e.ownerSignIn(1, "alice")
	e.advance(14 * time.Minute)
	if _, err := e.svc.Authenticate(ctx, si.Cookie); err != nil {
		t.Fatalf("still within the idle time: %v", err)
	}
	e.advance(time.Minute)
	_, err := e.svc.Authenticate(ctx, si.Cookie)
	wantEnded(t, err, EndedIdle)
	if se, _ := SessionEnded(err); se.Idle != 15*time.Minute {
		t.Fatalf("the sentence names the idle setting: %v", se.Idle)
	}
	if !e.store.SessionEnded(Hash(si.Cookie)) {
		t.Fatal("the session is ended in the store")
	}
	if !hasAudit(e.store, "auth.session_ended") {
		t.Fatal("audit")
	}
	// Ended stays ended: the next request is plain signed out.
	if _, err := e.svc.Authenticate(ctx, si.Cookie); !errors.Is(err, ErrUnauthenticated) {
		t.Fatal(err)
	}
}

func TestSessionEndsAtMaximumAgeEvenWhenActive(t *testing.T) { // D163: activity extends idle, not the maximum
	e := lifetimeEnv(t, SessionLifetime{Idle: time.Hour, MaxAge: 3 * time.Hour})
	ctx := context.Background()
	si := e.ownerSignIn(1, "alice")
	start := e.clock()
	// Used every 40 minutes: the idle hour never runs out, so only the maximum can end it.
	for e.clock().Sub(start) < 3*time.Hour-40*time.Minute {
		e.advance(40 * time.Minute)
		if _, err := e.svc.AuthenticateSession(ctx, si.Cookie, true); err != nil {
			t.Fatalf("at %v the session is still within both limits: %v", e.clock().Sub(start), err)
		}
	}
	e.advance(3*time.Hour - e.clock().Sub(start))
	_, err := e.svc.AuthenticateSession(ctx, si.Cookie, true)
	wantEnded(t, err, EndedMaxAge)
}

func TestActivityExtendsIdleTime(t *testing.T) { // D163
	e := lifetimeEnv(t, SessionLifetime{Idle: 15 * time.Minute, MaxAge: 7 * 24 * time.Hour})
	ctx := context.Background()
	si := e.ownerSignIn(1, "alice")
	for range 8 { // two hours of use, ten minutes apart
		e.advance(10 * time.Minute)
		if _, err := e.svc.AuthenticateSession(ctx, si.Cookie, true); err != nil {
			t.Fatalf("activity keeps the session: %v", err)
		}
	}
	e.advance(15 * time.Minute)
	_, err := e.svc.Authenticate(ctx, si.Cookie)
	wantEnded(t, err, EndedIdle)
}

func TestPollingDoesNotExtendIdleTime(t *testing.T) { // D163: polling and live updates are not use
	e := lifetimeEnv(t, SessionLifetime{Idle: 15 * time.Minute, MaxAge: 7 * 24 * time.Hour})
	ctx := context.Background()
	si := e.ownerSignIn(1, "alice")
	// A page left open polls every 5 s and its live stream re-checks the session: no input in between.
	poll := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/overview", nil)
	for i := 0; i < 14*60/5; i++ {
		e.advance(5 * time.Second)
		if _, err := e.svc.AuthenticateSession(ctx, si.Cookie, IsActivity(poll)); err != nil {
			t.Fatalf("within the idle time: %v", err)
		}
		if _, err := e.svc.Authenticate(ctx, si.Cookie); err != nil { // the stream's re-check
			t.Fatal(err)
		}
	}
	e.advance(time.Minute)
	_, err := e.svc.AuthenticateSession(ctx, si.Cookie, IsActivity(poll))
	wantEnded(t, err, EndedIdle)
}

func TestIsActivityTellsUseFromPolling(t *testing.T) { // D163
	get := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/overview", nil)
	if IsActivity(get) {
		t.Fatal("a GET without the header is polling")
	}
	get.Header.Set(ActivityHeader, "1")
	if !IsActivity(get) {
		t.Fatal("a GET after input in the page is use")
	}
	for _, m := range []string{http.MethodPost, http.MethodPut, http.MethodPatch, http.MethodDelete} {
		if !IsActivity(httptest.NewRequestWithContext(t.Context(), m, "/api/v1/x", nil)) {
			t.Fatalf("%s is use", m)
		}
	}
	if IsActivity(nil) {
		t.Fatal("nil")
	}
}

func TestSignOutOthersEndsEveryOtherSessionAndCounts(t *testing.T) { // D163
	e := newEnv(t)
	ctx := context.Background()
	first := e.ownerSignIn(1, "alice")
	second := e.signIn(1, "")
	third := e.signIn(1, "")
	n, err := e.svc.SignOutOthers(ctx, third.Principal)
	if err != nil || n != 2 {
		t.Fatalf("ended %d, want 2: %v", n, err)
	}
	for _, c := range []string{first.Cookie, second.Cookie} {
		if _, err := e.svc.Authenticate(ctx, c); !errors.Is(err, ErrUnauthenticated) {
			t.Fatalf("other session still works: %v", err)
		}
	}
	if _, err := e.svc.Authenticate(ctx, third.Cookie); err != nil {
		t.Fatalf("the current session stays: %v", err)
	}
	if n, _ := e.svc.SignOutOthers(ctx, third.Principal); n != 0 {
		t.Fatalf("again: %d", n)
	}
	if !hasAudit(e.store, "auth.signout_others") {
		t.Fatal("audit")
	}
	if _, err := e.svc.SignOutOthers(ctx, Principal{UserID: 1, Source: "cli"}); err == nil {
		t.Fatal("a CLI token has no session to keep")
	}
}

func TestTraySessionExpiresLikeAWebSession(t *testing.T) { // D163: the tray link's session uses the same store
	e := lifetimeEnv(t, SessionLifetime{Idle: time.Hour, MaxAge: 2 * time.Hour})
	ctx := context.Background()
	e.ownerSignIn(1, "alice")
	code, err := e.svc.IssueLink(ctx, 1, LinkSignIn, "/machines")
	if err != nil {
		t.Fatal(err)
	}
	si, err := e.svc.RedeemLink(ctx, code, "127.0.0.1:5555")
	if err != nil || si.Principal.Source != "tray" {
		t.Fatalf("%+v %v", si, err)
	}
	e.advance(time.Hour)
	_, err = e.svc.Authenticate(ctx, si.Cookie)
	wantEnded(t, err, EndedIdle)
}

func TestBadStoredLifetimeUsesTheDefault(t *testing.T) { // D163: a bad value never means "never"
	e := lifetimeEnv(t, SessionLifetime{})
	ctx := context.Background()
	si := e.ownerSignIn(1, "alice")
	e.advance(12 * time.Hour)
	_, err := e.svc.Authenticate(ctx, si.Cookie)
	wantEnded(t, err, EndedIdle)
	e2 := newEnv(t)
	e2.svc.cfg.LoadSessionLifetime = func(context.Context) (SessionLifetime, error) { return SessionLifetime{}, errors.New("db") }
	si2 := e2.ownerSignIn(1, "alice")
	e2.advance(7 * 24 * time.Hour)
	_, err = e2.svc.AuthenticateSession(ctx, si2.Cookie, true)
	if !errors.Is(err, ErrUnauthenticated) {
		t.Fatalf("a read error uses the default limits: %v", err)
	}
}

func TestSetSessionLifetimeIsOwnerOnlyAndInForceAtOnce(t *testing.T) { // D163
	e := newEnv(t)
	ctx := context.Background()
	stored := DefaultSessionLifetime()
	reads := 0
	e.svc.cfg.LoadSessionLifetime = func(context.Context) (SessionLifetime, error) { reads++; return stored, nil }
	e.svc.cfg.SaveSessionLifetime = func(_ context.Context, _ Principal, l SessionLifetime) error { stored = l; return nil }
	si := e.ownerSignIn(1, "alice")
	for range 10 {
		_ = e.svc.SessionLifetime(ctx)
	}
	if reads != 1 {
		t.Fatalf("the setting is read once per %v, not per request: %d reads", lifetimeEvery, reads)
	}
	short := SessionLifetime{Idle: 15 * time.Minute, MaxAge: time.Hour}
	if err := e.svc.SetSessionLifetime(ctx, Principal{UserID: 2, Role: RoleAdmin}, short); !errors.Is(err, ErrForbidden) {
		t.Fatalf("an admin may not change it: %v", err)
	}
	var inv *InvalidError
	if err := e.svc.SetSessionLifetime(ctx, si.Principal, SessionLifetime{}); !errors.As(err, &inv) {
		t.Fatalf("out of range: %v", err)
	}
	if err := e.svc.SetSessionLifetime(ctx, si.Principal, short); err != nil {
		t.Fatal(err)
	}
	if got := e.svc.SessionLifetime(ctx); got != short {
		t.Fatalf("in force at once: %+v", got)
	}
	e.advance(15 * time.Minute)
	_, err := e.svc.Authenticate(ctx, si.Cookie)
	wantEnded(t, err, EndedIdle)
}
