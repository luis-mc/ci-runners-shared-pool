package api

import (
	"context"
	"crypto/tls"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/ownaddr"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// ownHarness is a harness whose server answers only to its own addresses:
// the loopback address of the test server and the name pool.lan.
func ownHarness(t *testing.T) (*harness, string) {
	t.Helper()
	set := ownaddr.New(ownaddr.Options{Names: []string{"pool.lan"}, Addrs: func() ([]net.Addr, error) { return nil, nil }})
	h := newHarnessWith(t, nil, func(_ *repos.Config, o *Options) { o.Own = set })
	u, _ := url.Parse(h.srv.URL)
	set.AddPort(u.Port())
	return h, u.Port()
}

func TestRequestForAForeignHostIsMisdirected(t *testing.T) {
	h, port := ownHarness(t)
	for _, path := range []string{"/api/v1/setup", "/healthz", "/", "/v2/"} {
		res, b := h.doHost("GET", path, "rebind.example", nil)
		if res.StatusCode != http.StatusMisdirectedRequest || errCode(b) != CodeMisdirected {
			t.Errorf("GET %s with a foreign Host: %d %s", path, res.StatusCode, b)
		}
		res, b = h.doHost("GET", path, "rebind.example:"+port, nil)
		if res.StatusCode != http.StatusMisdirectedRequest {
			t.Errorf("GET %s with a foreign Host and the console port: %d %s", path, res.StatusCode, b)
		}
	}
	for _, host := range []string{"127.0.0.1:" + port, "localhost:" + port, "LOCALHOST:" + port, "pool.lan:" + port} {
		if res, b := h.doHost("GET", "/api/v1/setup", host, nil); res.StatusCode != http.StatusOK {
			t.Errorf("GET /api/v1/setup with Host %s: %d %s", host, res.StatusCode, b)
		}
	}
}

func TestPublicChangeNeedsAnOriginOfTheControllerItself(t *testing.T) {
	h, port := ownHarness(t)
	body := map[string]string{"code": "x"}
	res, b := h.doRaw("POST", "/api/v1/setup/redeem", body, nil, nil, "https://rebind.example")
	if res.StatusCode != http.StatusForbidden {
		t.Fatalf("a foreign Origin: %d %s", res.StatusCode, b)
	}
	// The same Host the request names does not make a foreign Origin its own.
	res, b = h.doRaw("POST", "/api/v1/setup/redeem", body, nil, nil, "http://rebind.example:"+port)
	if res.StatusCode != http.StatusForbidden {
		t.Fatalf("a foreign Origin on the console port: %d %s", res.StatusCode, b)
	}
	for _, o := range []string{"http://127.0.0.1:" + port, "http://localhost:" + port} {
		if res, b = h.doRaw("POST", "/api/v1/setup/redeem", body, nil, nil, o); res.StatusCode == http.StatusForbidden || res.StatusCode == http.StatusMisdirectedRequest {
			t.Errorf("Origin %s was refused: %d %s", o, res.StatusCode, b)
		}
	}
}

func TestSignInStartsOnlyOnOwnAddress(t *testing.T) {
	h := newHarness(t)
	h.setup(1, "alice")
	s := &server{opts: Options{GitHub: &GitHubArea{Auth: h.auth, Repos: h.repos, WebBase: h.fake.URL}}}
	start := func(target string, tlsOn bool) gen.StartSignInResponseObject {
		r := httptest.NewRequestWithContext(context.Background(), http.MethodGet, target, nil)
		r.RemoteAddr = "127.0.0.1:50000"
		if tlsOn {
			r.TLS = &tls.ConnectionState{}
		}
		out, err := s.StartSignIn(context.WithValue(context.Background(), keyRequest, r), gen.StartSignInRequestObject{})
		if err != nil {
			t.Fatal(err)
		}
		return out
	}
	foreign, ok := start("https://rebind.example:8460/auth/github/login", true).(gen.StartSignIndefaultJSONResponse)
	if !ok || foreign.StatusCode != http.StatusBadRequest {
		t.Fatalf("a start on a foreign address: %#v", foreign)
	}
	own, ok := start("http://"+net.JoinHostPort("127.0.0.1", "8460")+"/auth/github/login", false).(gen.StartSignIn302Response)
	if !ok || own.Headers.Location == "" {
		t.Fatalf("a start on the loopback address: %#v", own)
	}
}
