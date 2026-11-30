package api

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// After setup, a caller without a session reads only what the sign-in page
// needs; a signed-in caller still reads the whole answer.
func TestSetupStateForACallerWithoutASession(t *testing.T) {
	h := newHarness(t)
	// Before setup is done the answer is unchanged: the wizard needs it.
	_, b := h.do("GET", "/api/v1/setup", nil, nil, nil)
	var before map[string]any
	_ = json.Unmarshal(b, &before)
	if _, ok := before["steps"]; !ok {
		t.Fatalf("before setup the steps are there: %s", b)
	}
	owner, _ := h.setup(1, "alice")

	_, b = h.do("GET", "/api/v1/setup", nil, nil, nil)
	var out map[string]any
	_ = json.Unmarshal(b, &out)
	if out["has_app"] != true || out["has_owner"] != true {
		t.Fatalf("the sign-in page still learns that setup is done: %s", b)
	}
	for _, k := range []string{"app", "steps"} {
		if _, ok := out[k]; ok {
			t.Errorf("the signed-out answer holds %q: %s", k, b)
		}
	}
	for _, word := range []string{"alice", "owner_login", "slug", "permissions", "html_url"} {
		if strings.Contains(string(b), word) {
			t.Errorf("the signed-out answer holds %q: %s", word, b)
		}
	}

	_, b = h.do("GET", "/api/v1/setup", nil, owner, nil)
	out = nil
	_ = json.Unmarshal(b, &out)
	app, _ := out["app"].(map[string]any)
	if app == nil || app["slug"] == nil || app["owner_login"] == nil || out["steps"] == nil {
		t.Fatalf("a signed-in caller reads the whole answer: %s", b)
	}
}

func TestCliLoginConfigWithoutASessionHoldsNoAccountPage(t *testing.T) {
	h := newHarness(t)
	h.setup(1, "alice")
	_, b := h.do("GET", "/api/v1/auth/cli/config", nil, nil, nil)
	var out map[string]any
	_ = json.Unmarshal(b, &out)
	for _, k := range []string{"client_id", "device_code_url", "verification_url"} {
		if out[k] == nil {
			t.Errorf("the CLI needs %q before it signs in: %s", k, b)
		}
	}
	if _, ok := out["settings_url"]; ok {
		t.Errorf("settings_url without a session: %s", b)
	}
}

// The restart check of the updater reads the version from the computer it runs
// on; the network and signed-out callers on it get the status only.
func TestHealthVersionStaysOnThisComputerAndWithASession(t *testing.T) {
	h := newHarness(t)
	owner, _ := h.setup(1, "alice")
	// The test client reaches the server over loopback: the version is there.
	_, b := h.do("GET", "/healthz", nil, nil, nil)
	if !strings.Contains(string(b), `"version":"test"`) {
		t.Fatalf("loopback caller: %s", b)
	}
	_, b = h.do("GET", "/healthz", nil, owner, nil)
	if !strings.Contains(string(b), `"version":"test"`) {
		t.Fatalf("signed-in caller: %s", b)
	}
	if fromThisComputer(nil) {
		t.Fatal("no request is not this computer")
	}
	for _, c := range []struct {
		addr, host string
		want       bool
	}{
		{"127.0.0.1:5000", "127.0.0.1:8460", true},
		{"[::1]:5000", "[::1]:8460", true},
		{"127.0.0.1:5000", "pool.lan:8460", false},
		{"127.0.0.1:5000", "", false},
		{"192.168.1.20:5000", "127.0.0.1:8460", false},
		{"", "127.0.0.1:8460", false},
	} {
		r := &http.Request{RemoteAddr: c.addr, Host: c.host}
		if got := fromThisComputer(r); got != c.want {
			t.Errorf("RemoteAddr %q Host %q: %v, want %v", c.addr, c.host, got, c.want)
		}
	}
}

func TestHealthOfACallerOnTheNetworkHasNoVersion(t *testing.T) {
	s := &server{opts: Options{DB: okPinger{}, Version: "test"}}
	r := &http.Request{RemoteAddr: "192.168.1.20:5000"}
	out, err := s.GetHealth(context.WithValue(context.Background(), keyRequest, r), gen.GetHealthRequestObject{})
	if err != nil {
		t.Fatal(err)
	}
	h, ok := out.(gen.GetHealth200JSONResponse)
	if !ok || h.Version != nil {
		t.Fatalf("a caller on the network: %#v", out)
	}
}
