package lancache

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

const twirpTest = "/twirp/github.actions.results.api.v1.CacheService/"

// jobFixture serves the job service to a caller at the address in the
// X-Test-From header.
func jobFixture(t *testing.T, grants ...PoolGrant) (*JobService, *httptest.Server) {
	t.Helper()
	dir := t.TempDir()
	st, err := Open(filepath.Join(dir, "store"), 1<<20, nil)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(dir, GrantDir), 0o700); err != nil {
		t.Fatal(err)
	}
	for _, g := range grants {
		b, _ := json.Marshal(g)
		if err := os.WriteFile(filepath.Join(dir, GrantDir, g.Pool+".json"), b, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	j := &JobService{Dir: dir, Store: st, Key: []byte("test-signing-material")}
	j.Packages = &Proxy{Store: st, Secret: j.Key, Authorize: j.AuthorizePackage}
	h := j.Handler()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if from := r.Header.Get("X-Test-From"); from != "" {
			r.RemoteAddr = from + ":5000"
		}
		h.ServeHTTP(w, r)
	}))
	t.Cleanup(srv.Close)
	return j, srv
}

func call(t *testing.T, method, u, from, ctype string, body []byte) (int, []byte) {
	t.Helper()
	req, err := http.NewRequestWithContext(context.Background(), method, u, bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("X-Test-From", from)
	if ctype != "" {
		req.Header.Set("Content-Type", ctype)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = resp.Body.Close() }()
	b, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, b
}

func twirpCall(t *testing.T, srv *httptest.Server, from, method, body string) (int, map[string]any) {
	t.Helper()
	code, b := call(t, http.MethodPost, srv.URL+twirpTest+method, from, "application/json", []byte(body))
	out := map[string]any{}
	_ = json.Unmarshal(b, &out)
	return code, out
}

var (
	writer = PoolGrant{Pool: "a", IP: "10.0.0.1", RepoID: "1", RepoKey: "o__a", Write: true, Tokens: []string{"t1"}}
	reader = PoolGrant{Pool: "r", IP: "10.0.0.3", RepoID: "1", RepoKey: "o__a", Tokens: []string{"t3"}}
	other  = PoolGrant{Pool: "b", IP: "10.0.0.2", RepoID: "2", RepoKey: "o__b", Write: true, Tokens: []string{"t2"}}
)

func TestJobServiceSaveAndRestore(t *testing.T) {
	_, srv := jobFixture(t, writer, reader, other)
	_, out := twirpCall(t, srv, writer.IP, "CreateCacheEntry", `{"key":"k-1","version":"v"}`)
	up, _ := out["signed_upload_url"].(string)
	if up == "" {
		t.Fatalf("create = %v", out)
	}
	// A large upload: two blocks and the block list.
	if code, b := call(t, http.MethodPut, up+"&comp=block&blockid=MDAx", writer.IP, "", []byte("hello ")); code != 201 {
		t.Fatalf("block 1: %d %s", code, b)
	}
	if code, b := call(t, http.MethodPut, up+"&comp=block&blockid=MDAy", writer.IP, "", []byte("world")); code != 201 {
		t.Fatalf("block 2: %d %s", code, b)
	}
	list := `<?xml version="1.0"?><BlockList><Latest>MDAx</Latest><Latest>MDAy</Latest></BlockList>`
	if code, b := call(t, http.MethodPut, up+"&comp=blocklist", writer.IP, "application/xml", []byte(list)); code != 201 {
		t.Fatalf("block list: %d %s", code, b)
	}
	if _, out = twirpCall(t, srv, writer.IP, "FinalizeCacheEntryUpload", `{"key":"k-1","version":"v","size_bytes":"11"}`); out["ok"] != true {
		t.Fatalf("finalize = %v", out)
	}
	// A job that only reads gets it, by a prefix.
	_, out = twirpCall(t, srv, reader.IP, "GetCacheEntryDownloadURL", `{"key":"k-2","version":"v","restore_keys":["k-"]}`)
	down, _ := out["signed_download_url"].(string)
	if out["matched_key"] != "k-1" || down == "" {
		t.Fatalf("restore = %v", out)
	}
	if code, b := call(t, http.MethodGet, down, reader.IP, "", nil); code != 200 || string(b) != "hello world" {
		t.Fatalf("download: %d %q", code, b)
	}
	// Another repository finds nothing and cannot use the address.
	if _, out = twirpCall(t, srv, other.IP, "GetCacheEntryDownloadURL", `{"key":"k-1","version":"v"}`); out["ok"] != false {
		t.Fatalf("another repository found the entry: %v", out)
	}
	if code, _ := call(t, http.MethodGet, down, other.IP, "", nil); code != http.StatusForbidden {
		t.Fatalf("another pool read the address: %d", code)
	}
}

func TestJobServiceRefusals(t *testing.T) {
	_, srv := jobFixture(t, writer, reader, other)
	if code, _ := twirpCall(t, srv, writer.IP, "CreateCacheEntry", `{"key":"k","version":"v","metadata":{"repository_id":"2"}}`); code != http.StatusForbidden {
		t.Errorf("forged repository id: %d", code)
	}
	if code, _ := twirpCall(t, srv, "10.9.9.9", "GetCacheEntryDownloadURL", `{"key":"k","version":"v"}`); code != http.StatusForbidden {
		t.Errorf("unknown address: %d", code)
	}
	_, out := twirpCall(t, srv, reader.IP, "CreateCacheEntry", `{"key":"k","version":"v"}`)
	if msg, _ := out["message"].(string); out["ok"] != false || !strings.HasPrefix(msg, WriteDenied) {
		t.Errorf("a read job saved: %v", out)
	}
	// A read job cannot use a writer's upload address either: the grant of the
	// caller decides, and the other repository's id does not match.
	_, out = twirpCall(t, srv, writer.IP, "CreateCacheEntry", `{"key":"k","version":"v"}`)
	up, _ := out["signed_upload_url"].(string)
	if code, _ := call(t, http.MethodPut, up, reader.IP, "", []byte("x")); code != http.StatusForbidden {
		t.Errorf("a read job uploaded: %d", code)
	}
}

func TestJobTokenForPackages(t *testing.T) {
	j, _ := jobFixture(t, writer, other)
	now := time.Now()
	good := SignJobToken(j.Key, JobToken{ID: "t1", RepoID: "1", Exp: now.Add(time.Hour).Unix()})
	req := func(ip string) *http.Request { return &http.Request{RemoteAddr: ip + ":1"} }
	if !j.AuthorizePackage(req(writer.IP), "o__a", good) {
		t.Fatal("the pool's own token was refused")
	}
	for name, ok := range map[string]bool{
		"another pool":       j.AuthorizePackage(req(other.IP), "o__a", good),
		"forged repository":  j.AuthorizePackage(req(writer.IP), "o__b", good),
		"forged token":       j.AuthorizePackage(req(writer.IP), "o__a", SignJobToken([]byte("another"), JobToken{ID: "t1", RepoID: "1", Exp: now.Add(time.Hour).Unix()})),
		"ended token":        j.AuthorizePackage(req(writer.IP), "o__a", SignJobToken(j.Key, JobToken{ID: "t1", RepoID: "1", Exp: now.Add(-time.Second).Unix()})),
		"revoked token":      j.AuthorizePackage(req(writer.IP), "o__a", SignJobToken(j.Key, JobToken{ID: "gone", RepoID: "1", Exp: now.Add(time.Hour).Unix()})),
		"another repository": j.AuthorizePackage(req(writer.IP), "o__a", SignJobToken(j.Key, JobToken{ID: "t1", RepoID: "2", Exp: now.Add(time.Hour).Unix()})),
	} {
		if ok {
			t.Errorf("%s was accepted", name)
		}
	}
}

// Artifacts use the same address as the cache: every other call goes on to
// GitHub as it came, with the job's own credential.
func TestJobServicePassesOtherCallsOn(t *testing.T) {
	var path, auth string
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path, auth = r.URL.Path, r.Header.Get("Authorization")
		_, _ = io.WriteString(w, `{"ok":true}`)
	}))
	t.Cleanup(up.Close)
	j, _ := jobFixture(t, writer)
	j.Upstream = up.URL
	srv := httptest.NewServer(j.Handler())
	t.Cleanup(srv.Close)
	// The test calls from loopback, so it needs a grant there.
	b, _ := json.Marshal(PoolGrant{Pool: "l", IP: "127.0.0.1", RepoID: "1"})
	if err := os.WriteFile(filepath.Join(j.Dir, GrantDir, "l.json"), b, 0o600); err != nil {
		t.Fatal(err)
	}
	req, err := http.NewRequestWithContext(context.Background(), http.MethodPost,
		srv.URL+"/twirp/github.actions.results.api.v1.ArtifactService/CreateArtifact", strings.NewReader("{}"))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Authorization", "Bearer from-the-job")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	_ = resp.Body.Close()
	if resp.StatusCode != http.StatusOK || !strings.HasSuffix(path, "ArtifactService/CreateArtifact") || auth != "Bearer from-the-job" {
		t.Fatalf("status %d, path %q, auth %q", resp.StatusCode, path, auth)
	}
}
