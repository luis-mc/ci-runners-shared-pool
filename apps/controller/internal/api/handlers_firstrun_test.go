package api

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"path/filepath"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backup"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// firstRunReq is one request to the harness's handler with a chosen socket
// peer, Host and headers. The real server never lets a client pick its
// RemoteAddr; this does, to play a request from another computer.
type firstRunReq struct {
	method, path, remote, host, origin string
	headers                            map[string]string
	cookies                            cookies
	body                               string
}

func (h *harness) serveAs(q firstRunReq) *httptest.ResponseRecorder {
	h.t.Helper()
	var rd io.Reader
	if q.body != "" {
		rd = strings.NewReader(q.body)
	}
	req := httptest.NewRequestWithContext(context.Background(), q.method, "http://"+q.host+q.path, rd)
	req.RemoteAddr = q.remote
	req.Host = q.host
	if q.body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	if q.origin != "" {
		req.Header.Set("Origin", q.origin)
	}
	if q.cookies != nil {
		req.Header.Set("Cookie", q.cookies.header())
	}
	for k, v := range q.headers {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	h.srv.Config.Handler.ServeHTTP(rec, req)
	return rec
}

func localSetupFlag(t *testing.T, b []byte) bool {
	t.Helper()
	var st struct {
		LocalSetup *bool `json:"local_setup"`
	}
	if err := json.Unmarshal(b, &st); err != nil {
		t.Fatalf("%v: %s", err, b)
	}
	return st.LocalSetup != nil && *st.LocalSetup
}

const manifestBody = `{"account_type":"user","app_name":"crsp-test","console_urls":["http://127.0.0.1:8460"]}`

// A request that is not a direct one from this PC still needs the setup link
// (CRSP496): another computer, a loopback peer behind a proxy, a loopback peer
// reached under another name, and a change without an Origin.
func TestFirstRunWithoutLinkRefusedUnlessDirectLocal(t *testing.T) {
	h := newHarness(t)
	const local = "127.0.0.1:8460"
	cases := []struct {
		name                 string
		remote, host, origin string
		headers              map[string]string
		// stateLocal: a GET carries no Origin, so the setup state still
		// offers the local path; only the change without one is refused.
		stateLocal bool
	}{
		{name: "another computer", remote: "192.0.2.7:51000", host: local, origin: "http://" + local},
		{name: "another computer on IPv6", remote: "[2001:db8::7]:51000", host: local, origin: "http://" + local},
		{name: "loopback with X-Forwarded-For", remote: "127.0.0.1:51000", host: local, origin: "http://" + local,
			headers: map[string]string{"X-Forwarded-For": "192.0.2.7"}},
		{name: "loopback with a loopback X-Forwarded-For", remote: "127.0.0.1:51000", host: local, origin: "http://" + local,
			headers: map[string]string{"X-Forwarded-For": "127.0.0.1"}},
		{name: "loopback with Forwarded", remote: "[::1]:51000", host: local, origin: "http://" + local,
			headers: map[string]string{"Forwarded": "for=127.0.0.1"}},
		{name: "loopback with X-Real-IP", remote: "127.0.0.1:51000", host: local, origin: "http://" + local,
			headers: map[string]string{"X-Real-IP": "127.0.0.1"}},
		{name: "loopback with X-Forwarded-Host", remote: "127.0.0.1:51000", host: local, origin: "http://" + local,
			headers: map[string]string{"X-Forwarded-Host": "crsp.example"}},
		{name: "loopback reached under another name", remote: "127.0.0.1:51000", host: "crsp.example:8460", origin: "http://crsp.example:8460"},
		{name: "loopback without an Origin", remote: "127.0.0.1:51000", host: local, stateLocal: true},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			rec := h.serveAs(firstRunReq{method: "GET", path: "/api/v1/setup", remote: c.remote, host: c.host, headers: c.headers})
			if rec.Code != 200 || localSetupFlag(t, rec.Body.Bytes()) != c.stateLocal {
				t.Fatalf("setup state offers the local path: %d %s", rec.Code, rec.Body)
			}
			rec = h.serveAs(firstRunReq{method: "POST", path: "/api/v1/setup/local", remote: c.remote, host: c.host, origin: c.origin, headers: c.headers})
			if rec.Code != http.StatusForbidden || !strings.Contains(rec.Body.String(), "setup link") {
				t.Fatalf("local setup: %d %s", rec.Code, rec.Body)
			}
			if ck := rec.Header().Get("Set-Cookie"); ck != "" {
				t.Fatalf("a refused request got a cookie: %s", ck)
			}
			rec = h.serveAs(firstRunReq{method: "POST", path: "/api/v1/setup/github-app", remote: c.remote, host: c.host, origin: c.origin,
				headers: c.headers, body: manifestBody})
			if rec.Code != http.StatusUnauthorized {
				t.Fatalf("manifest without a setup link: %d %s", rec.Code, rec.Body)
			}
			rec = h.serveAs(firstRunReq{method: "GET", path: "/api/v1/setup/local/backups", remote: c.remote, host: c.host, headers: c.headers})
			if rec.Code != http.StatusForbidden { // no setup cookie in any case
				t.Fatalf("backups: %d %s", rec.Code, rec.Body)
			}
		})
	}
}

// A browser on this PC opens the first-run wizard without a setup link while
// there is no App, and the cookie it gets works like a redeemed link. Once the
// App exists the local path is closed (CRSP496).
func TestFirstRunOnThisPCWithoutLink(t *testing.T) {
	h := newHarness(t)
	for _, remote := range []string{"127.0.0.1:51000", "[::1]:51000"} {
		rec := h.serveAs(firstRunReq{method: "GET", path: "/api/v1/setup", remote: remote, host: "127.0.0.1:8460"})
		if rec.Code != 200 || !localSetupFlag(t, rec.Body.Bytes()) {
			t.Fatalf("%s: local path not offered: %d %s", remote, rec.Code, rec.Body)
		}
	}

	// The harness's own server listens on loopback; h.do sends a matching Origin.
	c := cookies{}
	res, b := h.do("POST", "/api/v1/setup/local", nil, c, nil)
	if res.StatusCode != 200 || c[auth.SetupCookieName] == "" || !strings.Contains(string(b), `"setup_link_redeemed":true`) {
		t.Fatalf("local setup: %d %s", res.StatusCode, b)
	}
	var ck *http.Cookie
	for _, k := range res.Cookies() {
		if k.Name == auth.SetupCookieName {
			ck = k
		}
	}
	if ck == nil || !ck.HttpOnly || ck.SameSite != http.SameSiteLaxMode {
		t.Fatalf("%+v", ck)
	}
	_, b = h.do("GET", "/api/v1/setup", nil, c, nil)
	if !strings.Contains(string(b), `"setup_link_redeemed":true`) {
		t.Fatalf("%s", b)
	}
	res, b = h.do("POST", "/api/v1/setup/github-app", map[string]any{"account_type": "user", "app_name": "crsp-test", "console_urls": []string{h.srv.URL}}, c, nil)
	if res.StatusCode != 200 {
		t.Fatalf("manifest with the local cookie: %d %s", res.StatusCode, b)
	}
	var form struct{ State string }
	_ = json.Unmarshal(b, &form)
	h.fake.IssueManifestCode("mc")
	if res, _ := h.do("GET", "/auth/github/app-created?code=mc&state="+url.QueryEscape(form.State), nil, c, nil); res.StatusCode != 302 {
		t.Fatalf("app-created: %d", res.StatusCode)
	}
	// The same browser signs in and becomes the owner, as with a setup link.
	h.fake.AddUser(1, "alice")
	c, _ = h.signIn(1, c)
	if _, b := h.do("GET", "/api/v1/me", nil, c, nil); !strings.Contains(string(b), `"role":"owner"`) {
		t.Fatalf("%s", b)
	}

	// With an App, nothing opens without a sign-in, even on this PC.
	res, b = h.do("GET", "/api/v1/setup", nil, nil, nil)
	if res.StatusCode != 200 || localSetupFlag(t, b) {
		t.Fatalf("local path offered after first run: %s", b)
	}
	if res, b := h.do("POST", "/api/v1/setup/local", nil, cookies{}, nil); res.StatusCode != http.StatusForbidden {
		t.Fatalf("local setup after first run: %d %s", res.StatusCode, b)
	}
}

// The App made, no owner yet: the local path stays closed (the setup link of
// the tray still works then).
func TestFirstRunLocalPathClosedOnceAppExists(t *testing.T) {
	h := newHarness(t)
	c := cookies{}
	if res, b := h.do("POST", "/api/v1/setup/local", nil, c, nil); res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	res, b := h.do("POST", "/api/v1/setup/github-app", map[string]any{"account_type": "user", "app_name": "crsp-test", "console_urls": []string{h.srv.URL}}, c, nil)
	if res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	var form struct{ State string }
	_ = json.Unmarshal(b, &form)
	h.fake.IssueManifestCode("mc")
	h.do("GET", "/auth/github/app-created?code=mc&state="+url.QueryEscape(form.State), nil, c, nil)
	if res, b := h.do("POST", "/api/v1/setup/local", nil, cookies{}, nil); res.StatusCode != http.StatusForbidden {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	if _, err := h.auth.NewLocalSetupCookie(context.Background()); err == nil {
		t.Fatal("the service made a local cookie with an App")
	}
}

// Restore from a backup during first run: the same restore as the owner's, and
// only through the local path with its cookie (CRSP496).
func TestFirstRunRestoreFromBackup(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	dir := t.TempDir()
	db, err := backup.OpenDB(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	ops := backup.Start(ctx, backup.StartOptions{DB: db, DataDir: dir, ConfigFile: filepath.Join(dir, "config.toml"), Version: "test", Logger: log})
	t.Cleanup(func() { _ = db.Close() })
	t.Cleanup(func() { cancel(); ops.Wait() })
	b, err := ops.Backup.RunBackup(ctx, audit.System)
	if err != nil {
		t.Fatal(err)
	}
	h := newHarnessWith(t, nil, func(_ *repos.Config, o *Options) { o.Backup = ops.Backup })

	// Without the local cookie: refused, even on this PC.
	if res, body := h.do("GET", "/api/v1/setup/local/backups", nil, cookies{}, nil); res.StatusCode != http.StatusForbidden {
		t.Fatalf("%d %s", res.StatusCode, body)
	}
	c := cookies{}
	if res, body := h.do("POST", "/api/v1/setup/local", nil, c, nil); res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, body)
	}
	// The cookie does not help from another computer.
	rec := h.serveAs(firstRunReq{method: "GET", path: "/api/v1/setup/local/backups", remote: "192.0.2.7:51000", host: "127.0.0.1:8460", cookies: c})
	if rec.Code != http.StatusForbidden {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	rec = h.serveAs(firstRunReq{method: "POST", path: "/api/v1/setup/local/backups/" + b.ID + "/restore?confirm=true", remote: "127.0.0.1:51000",
		host: "127.0.0.1:8460", origin: "http://127.0.0.1:8460", cookies: c, headers: map[string]string{"X-Forwarded-For": "192.0.2.7"}})
	if rec.Code != http.StatusForbidden {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}

	res, body := h.do("GET", "/api/v1/setup/local/backups", nil, c, nil)
	if res.StatusCode != 200 || !strings.Contains(string(body), b.ID) || !strings.Contains(string(body), `"state":"good"`) {
		t.Fatalf("%d %s", res.StatusCode, body)
	}
	res, body = h.do("POST", "/api/v1/setup/local/backups/"+b.ID+"/restore", nil, c, nil)
	if res.StatusCode != http.StatusConflict || errCode(body) != CodeNeedsConfirmation || !strings.Contains(string(body), "the database") {
		t.Fatalf("%d %s", res.StatusCode, body)
	}
	if res, body := h.do("POST", "/api/v1/setup/local/backups/..%5Cx/restore?confirm=true", nil, c, nil); res.StatusCode != http.StatusNotFound {
		t.Fatalf("a path as the backup id: %d %s", res.StatusCode, body)
	}
	res, body = h.do("POST", "/api/v1/setup/local/backups/"+b.ID+"/restore?confirm=true", nil, c, nil)
	if res.StatusCode != http.StatusAccepted || !strings.Contains(string(body), b.ID) {
		t.Fatalf("%d %s", res.StatusCode, body)
	}
}
