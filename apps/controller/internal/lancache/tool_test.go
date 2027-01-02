package lancache

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"net/url"
	"testing"
	"time"
)

func TestPublicAddr(t *testing.T) {
	for _, a := range []string{"127.0.0.1", "10.1.2.3", "172.18.0.4", "192.168.1.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "::ffff:10.0.0.1"} {
		if publicAddr(netip.MustParseAddr(a)) {
			t.Errorf("%s is taken as public", a)
		}
	}
	if !publicAddr(netip.MustParseAddr("140.82.112.3")) {
		t.Error("a public address is refused")
	}
}

func TestToolDownloadIsPinnedAndKept(t *testing.T) {
	var fetched int
	up := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		fetched++
		_, _ = io.WriteString(w, "the tool")
	}))
	t.Cleanup(up.Close)
	j, _ := jobFixture(t, writer)
	token := SignJobToken(j.Key, JobToken{ID: "t1", RepoID: "1", Runner: "r", Exp: time.Now().Add(time.Hour).Unix()})
	j.Tools = up.Client()
	sum := sha256.Sum256([]byte("the tool"))
	ask := func(tok, u, want string) (int, string) {
		q := url.Values{"url": {u}, "sha256": {want}}
		r := httptest.NewRequestWithContext(context.Background(), http.MethodGet, ToolPrefix+"o__a/"+tok+"?"+q.Encode(), nil)
		r.RemoteAddr = writer.IP + ":1000"
		w := httptest.NewRecorder()
		j.Handler().ServeHTTP(w, r)
		return w.Code, w.Body.String()
	}
	pin := hex.EncodeToString(sum[:])
	if code, _ := ask("wrong", up.URL, pin); code != http.StatusUnauthorized {
		t.Fatalf("no token: %d", code)
	}
	if code, _ := ask(token, "http://example.test/x", pin); code != http.StatusBadRequest {
		t.Fatalf("plain http: %d", code)
	}
	other := sha256.Sum256([]byte("another"))
	if code, _ := ask(token, up.URL, hex.EncodeToString(other[:])); code != http.StatusBadGateway {
		t.Fatalf("wrong pin: %d", code)
	}
	for range 2 {
		if code, body := ask(token, up.URL, pin); code != http.StatusOK || body != "the tool" {
			t.Fatalf("%d %q", code, body)
		}
	}
	if fetched != 2 { // the refused one and the first good one
		t.Fatalf("fetched %d times", fetched)
	}
	// The real client does not reach an inside address.
	j.Tools = nil
	third := sha256.Sum256([]byte("third"))
	if code, _ := ask(token, up.URL, hex.EncodeToString(third[:])); code != http.StatusBadGateway || fetched != 2 {
		t.Fatalf("inside address: %d, fetched %d", code, fetched)
	}
}
