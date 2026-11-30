package api

import (
	"context"
	"net/url"
	"strings"
	"testing"
)

// signInWithTicket signs a user in through the sign-in that a tray started.
func (h *harness) signInWithTicket(userID int64, ticket string) (cookies, string, string) {
	h.t.Helper()
	c := cookies{}
	res, _ := h.do("GET", "/auth/github/login?bind_tray="+url.QueryEscape(ticket), nil, c, nil)
	if res.StatusCode != 302 {
		h.t.Fatalf("login: %d", res.StatusCode)
	}
	loc, _ := url.Parse(res.Header.Get("Location"))
	q := loc.Query()
	code := "tray-" + q.Get("state")[:6]
	h.fake.IssueOAuthCode(code, userID, q.Get("code_challenge"))
	res, _ = h.do("GET", "/auth/github/callback?code="+code+"&state="+url.QueryEscape(q.Get("state")), nil, c, nil)
	if res.StatusCode != 302 {
		h.t.Fatalf("callback: %d", res.StatusCode)
	}
	next := res.Header.Get("Location")
	_, csrf := h.signInKnown(c)
	return c, csrf, next
}

// signInKnown reads the CSRF token of a session that already exists.
func (h *harness) signInKnown(c cookies) (cookies, string) {
	h.t.Helper()
	res, b := h.do("GET", "/api/v1/me", nil, c, nil)
	if res.StatusCode != 200 {
		h.t.Fatalf("me: %d %s", res.StatusCode, b)
	}
	i := strings.Index(string(b), `"csrf":"`)
	rest := string(b)[i+len(`"csrf":"`):]
	return c, rest[:strings.Index(rest, `"`)]
}

// tray R5.9: signing in from the tray binds nothing; the link is written only
// by the confirm call that carries the session's CSRF token.
func TestTrayLinkIsWrittenOnlyOnConfirm(t *testing.T) {
	h := newHarness(t)
	h.setup(1, "alice")
	h.fake.AddUser(2, "bob")
	owner, csrfO := h.signIn(1, cookies{})
	if res, b := h.do("POST", "/api/v1/users", map[string]string{"login": "bob", "role": "viewer"}, owner, map[string]string{"X-CSRF-Token": csrfO}); res.StatusCode != 201 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	ctx := context.Background()
	ticket := h.auth.CreateBindTicketFor("controller", "S-1-5-21-9", "job-runner")
	bob, csrf, next := h.signInWithTicket(2, ticket)
	if !strings.HasPrefix(next, "/tray/link?ticket=") {
		t.Fatalf("the sign-in leads to the confirm page: %s", next)
	}
	if _, err := h.astore.GetTrayBinding(ctx, "controller", "S-1-5-21-9"); err == nil {
		t.Fatal("signing in must not link the tray")
	}
	res, b := h.do("GET", "/api/v1/auth/tray-link?ticket="+url.QueryEscape(ticket), nil, bob, nil)
	if res.StatusCode != 200 || !strings.Contains(string(b), "job-runner") || !strings.Contains(string(b), "bob") {
		t.Fatalf("the page names the account and the user: %d %s", res.StatusCode, b)
	}
	body := map[string]string{"ticket": ticket}
	if res, _ := h.do("POST", "/api/v1/auth/tray-link", body, bob, map[string]string{"X-CSRF-Token": "wrong"}); res.StatusCode != 403 {
		t.Fatalf("a wrong CSRF token: %d", res.StatusCode)
	}
	if _, err := h.astore.GetTrayBinding(ctx, "controller", "S-1-5-21-9"); err == nil {
		t.Fatal("a refused confirm must not link the tray")
	}
	// Another signed-in session cannot confirm the ticket.
	if res, _ := h.do("POST", "/api/v1/auth/tray-link", body, owner, map[string]string{"X-CSRF-Token": csrfO}); res.StatusCode != 404 {
		t.Fatalf("another session: %d", res.StatusCode)
	}
	if res, b := h.do("POST", "/api/v1/auth/tray-link", body, bob, map[string]string{"X-CSRF-Token": csrf}); res.StatusCode != 204 {
		t.Fatalf("confirm: %d %s", res.StatusCode, b)
	}
	bind, err := h.astore.GetTrayBinding(ctx, "controller", "S-1-5-21-9")
	if err != nil || bind.UserID != 2 {
		t.Fatalf("linked to the signed-in user: %+v %v", bind, err)
	}
	// The user sees the link and removes it.
	res, b = h.do("GET", "/api/v1/auth/tray-links", nil, bob, nil)
	if res.StatusCode != 200 || !strings.Contains(string(b), "S-1-5-21-9") {
		t.Fatalf("list: %d %s", res.StatusCode, b)
	}
	id := between(string(b), `"id":"`, `"`)
	if res, _ := h.do("DELETE", "/api/v1/auth/tray-links/"+id, nil, bob, map[string]string{"X-CSRF-Token": csrf}); res.StatusCode != 204 {
		t.Fatalf("remove: %d", res.StatusCode)
	}
	if _, err := h.astore.GetTrayBinding(ctx, "controller", "S-1-5-21-9"); err == nil {
		t.Fatal("removed")
	}
}

func TestTrayLinkCancelDropsTheTicket(t *testing.T) {
	h := newHarness(t)
	h.setup(1, "alice")
	ticket := h.auth.CreateBindTicketFor("controller", "S-1-5-21-8", "job-runner")
	owner, csrf, _ := h.signInWithTicket(1, ticket)
	if res, _ := h.do("POST", "/api/v1/auth/tray-link/cancel", map[string]string{"ticket": ticket}, owner, map[string]string{"X-CSRF-Token": csrf}); res.StatusCode != 204 {
		t.Fatalf("cancel: %d", res.StatusCode)
	}
	if res, _ := h.do("POST", "/api/v1/auth/tray-link", map[string]string{"ticket": ticket}, owner, map[string]string{"X-CSRF-Token": csrf}); res.StatusCode != 404 {
		t.Fatalf("confirm after cancel: %d", res.StatusCode)
	}
	if _, err := h.astore.GetTrayBinding(context.Background(), "controller", "S-1-5-21-8"); err == nil {
		t.Fatal("cancel must not link the tray")
	}
}

func between(s, a, b string) string {
	i := strings.Index(s, a)
	if i < 0 {
		return ""
	}
	s = s[i+len(a):]
	j := strings.Index(s, b)
	if j < 0 {
		return ""
	}
	return s[:j]
}
