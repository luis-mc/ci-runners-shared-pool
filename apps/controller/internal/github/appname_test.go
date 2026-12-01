package github

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"errors"
	"net/http"
	"testing"
)

func TestAppSlug(t *testing.T) { // CRSP496
	for in, want := range map[string]string{
		"crsp-home":      "crsp-home",
		"CRSP Home":      "crsp-home",
		"  my  App  2 ":  "my-app-2",
		"team_runners-1": "team_runners-1",
		"-a--b-":         "a-b",
	} {
		if got := AppSlug(in); got != want {
			t.Errorf("AppSlug(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestAppNameTaken(t *testing.T) { // CRSP496
	e := newEnv(t)
	ctx := context.Background()
	e.fake.TakenSlugs = map[string]bool{"crsp-home": true}
	if taken, err := e.client.AppNameTaken(ctx, "crsp-home"); err != nil || !taken {
		t.Fatalf("an App with the slug: %v %v", taken, err)
	}
	if taken, err := e.client.AppNameTaken(ctx, "crsp-home-2"); err != nil || taken {
		t.Fatalf("a free slug: %v %v", taken, err)
	}
	// The lookup is GitHub's public endpoint: it sends no credentials.
	for _, r := range e.fake.Requests() {
		if r.Path == "/apps/crsp-home" && r.Header.Get("Authorization") != "" {
			t.Fatal("the name lookup must not send credentials")
		}
	}
	e.fake.FailNext(http.StatusBadGateway)
	if _, err := e.client.AppNameTaken(ctx, "crsp-home"); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("GitHub down is an error, not a verdict: %v", err)
	}
}

func TestReadAppWithKey(t *testing.T) { // CRSP496
	e := newEnv(t)
	ctx := context.Background()
	app, err := e.client.ReadAppWithKey(ctx, e.fake.AppID, pemOf(sharedKey(t)))
	if err != nil || app.ID != e.fake.AppID || app.Slug == "" || app.ClientID == "" || len(app.Permissions) == 0 {
		t.Fatalf("%+v %v", app, err)
	}
	other, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.client.ReadAppWithKey(ctx, e.fake.AppID, pemOf(other)); !errors.Is(err, ErrKeyRefused) {
		t.Fatalf("another key: %v", err)
	}
	if _, err := e.client.ReadAppWithKey(ctx, e.fake.AppID+1, pemOf(sharedKey(t))); !errors.Is(err, ErrKeyRefused) {
		t.Fatalf("another App id: %v", err)
	}
	if _, err := e.client.ReadAppWithKey(ctx, e.fake.AppID, []byte("not "+"a key")); !errors.Is(err, ErrBadKey) {
		t.Fatalf("not a key: %v", err)
	}
}

func TestCheckClientSecret(t *testing.T) { // CRSP496
	e := newEnv(t)
	ctx := context.Background()
	if err := e.client.CheckClientSecret(ctx, "Iv1.client", e.fake.ClientSecret); err != nil {
		t.Fatalf("the right secret: %v", err)
	}
	if err := e.client.CheckClientSecret(ctx, "Iv1.client", e.fake.ClientSecret+"x"); !errors.Is(err, ErrClientSecretRefused) {
		t.Fatalf("a wrong secret: %v", err)
	}
	for _, r := range e.fake.Requests() {
		if r.Query != "" {
			t.Fatalf("the secret check must not carry a query: %q", r.Query)
		}
	}
}

func TestCheckRedirectURIFor(t *testing.T) { // CRSP496, OPS16
	e := newEnv(t)
	ctx := context.Background()
	cb := "http://127.0.0.1:8460/auth/github/callback"
	e.fake.CallbackURLs = map[string]bool{cb: true}
	if ok, err := e.client.CheckRedirectURIFor(ctx, "Iv1.client", cb); err != nil || !ok {
		t.Fatalf("a known callback: %v %v", ok, err)
	}
	if ok, err := e.client.CheckRedirectURIFor(ctx, "Iv1.client", "https://pool.lan:8460/auth/github/callback"); err != nil || ok {
		t.Fatalf("an unknown callback: %v %v", ok, err)
	}
	if _, err := e.client.CheckRedirectURIFor(ctx, "", cb); err == nil {
		t.Fatal("no client id")
	}
}
