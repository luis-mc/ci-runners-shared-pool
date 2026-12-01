package api

import (
	"context"
	"crypto/x509"
	"encoding/json"
	"encoding/pem"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
)

// redeemed is a setup cookie, the way the setup link gives it.
func (h *harness) redeemed() cookies {
	h.t.Helper()
	code, err := h.auth.NewSetupCode(context.Background())
	if err != nil || code == "" {
		h.t.Fatal(code, err)
	}
	c := cookies{}
	if res, b := h.do("POST", "/api/v1/setup/redeem", map[string]string{"code": code}, c, nil); res.StatusCode != 200 {
		h.t.Fatalf("redeem: %d %s", res.StatusCode, b)
	}
	return c
}

func TestCheckAppNameEndpoint(t *testing.T) { // CRSP496
	h := newHarness(t)
	body := map[string]any{"app_name": "crsp-home"}
	if res, b := h.do("POST", "/api/v1/setup/github-app/name-check", body, nil, nil); res.StatusCode != 401 {
		t.Fatalf("the name check needs the setup cookie: %d %s", res.StatusCode, b)
	}
	c := h.redeemed()
	h.fake.TakenSlugs = map[string]bool{"crsp-home": true}
	res, b := h.do("POST", "/api/v1/setup/github-app/name-check", body, c, nil)
	if res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	var got struct {
		Checked, Taken bool
		Suggestion     string
	}
	_ = json.Unmarshal(b, &got)
	if !got.Checked || !got.Taken || got.Suggestion != "crsp-home-2" {
		t.Fatalf("%s", b)
	}
	if res, b := h.do("POST", "/api/v1/setup/github-app/name-check", map[string]any{"app_name": "bad/name"}, c, nil); res.StatusCode != 400 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
}

func TestUseExistingAppEndpoint(t *testing.T) { // CRSP496
	h := newHarness(t)
	h.fake.ClientSecret = "cs-" + auth.RandomToken(12)
	h.fake.CallbackURLs = map[string]bool{h.srv.URL + auth.CallbackPath: true}
	key := string(pem.EncodeToMemory(&pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(testKey())}))
	body := map[string]any{"account_type": "user", "app_id": h.fake.AppID, "pem": key,
		"client": map[string]string{"secret": h.fake.ClientSecret}, "console_urls": []string{h.srv.URL}}
	if res, b := h.do("POST", "/api/v1/setup/github-app/existing", body, nil, nil); res.StatusCode != 401 {
		t.Fatalf("using an App needs the setup cookie: %d %s", res.StatusCode, b)
	}
	c := h.redeemed()

	// An organization the App does not belong to: a 400 naming the fix, nothing kept.
	org := map[string]any{}
	for k, v := range body {
		org[k] = v
	}
	org["account_type"], org["organization"] = "organization", "octo-org"
	res, b := h.do("POST", "/api/v1/setup/github-app/existing", org, c, nil)
	if res.StatusCode != 400 || errCode(b) != CodeBadRequest || !strings.Contains(string(b), "not to the organization octo-org") {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	if strings.Contains(string(b), h.fake.ClientSecret) || strings.Contains(string(b), "PRIVATE KEY") {
		t.Fatal("an answer never carries a secret")
	}
	if len(h.secrets.Keys()) != 0 {
		t.Fatalf("%v", h.secrets.Keys())
	}

	res, b = h.do("POST", "/api/v1/setup/github-app/existing", body, c, nil)
	if res.StatusCode != 200 || !strings.Contains(string(b), `"slug":"crsp-dev-fake"`) {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	if strings.Contains(string(b), h.fake.ClientSecret) || strings.Contains(string(b), "PRIVATE KEY") {
		t.Fatal("an answer never carries a secret")
	}
	_, b = h.do("GET", "/api/v1/setup", nil, c, nil)
	if !strings.Contains(string(b), `"has_app":true`) {
		t.Fatalf("%s", b)
	}
	if len(h.secrets.Keys()) != 2 {
		t.Fatalf("key and client secret in the OS store: %v", h.secrets.Keys())
	}
	// The owner signs in with the App made earlier, as after the manifest.
	h.fake.AddUser(1, "alice")
	if _, csrf := h.signIn(1, c); csrf == "" {
		t.Fatal("signed in")
	}
	if res, b := h.do("POST", "/api/v1/setup/github-app/existing", body, c, nil); res.StatusCode == 200 {
		t.Fatalf("a second App: %d %s", res.StatusCode, b)
	}
}
