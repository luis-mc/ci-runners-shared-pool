package lancache

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"encoding/xml"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/addresses"
)

// WriteDenied starts the message of a refused save. The actions/cache client
// reads it, warns and lets the job go on (caches section 7.1).
const WriteDenied = "cache write denied:"

const (
	blobPrefix  = "/_blob/"
	stagePrefix = "stage-"
	maxBlocks   = 10000
)

var blockIDRe = regexp.MustCompile(`^[A-Za-z0-9+/=_-]{1,88}$`)

// JobService answers the jobs of one machine (the crsp-cache container).
type JobService struct {
	// Dir holds the store, the grants and the key.
	Dir   string
	Store *Store
	Key   []byte
	// Packages is the package proxy; nil serves none.
	Packages *Proxy
	// Upstream takes the calls that are not cache calls; empty means
	// addresses.ActionsResultsURL.
	Upstream string
	// Tools fetches tool downloads; nil means the client that reaches public
	// https addresses only.
	Tools *http.Client
	Now   func() time.Time
}

func (j *JobService) now() time.Time {
	if j.Now != nil {
		return j.Now()
	}
	return time.Now()
}

// AuthorizePackage is the token check of the package proxy: a job token of the
// pool that calls, for that pool's repository, not revoked.
func (j *JobService) AuthorizePackage(r *http.Request, repoKey, token string) bool {
	g, ok := GrantFor(j.Dir, remoteIP(r))
	if !ok || g.RepoKey != repoKey {
		return false
	}
	t, err := VerifyJobToken(j.Key, token, j.now())
	return err == nil && t.RepoID == g.RepoID && g.HasToken(t.ID)
}

func remoteIP(r *http.Request) string {
	h, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return ""
	}
	return h
}

// Handler is the one HTTP handler of the service.
func (j *JobService) Handler() http.Handler {
	up, err := url.Parse(or(j.Upstream, addresses.ActionsResultsURL))
	if err != nil {
		up = &url.URL{Scheme: "https", Host: "results-receiver.actions.githubusercontent.com"}
	}
	pass := &httputil.ReverseProxy{Rewrite: func(p *httputil.ProxyRequest) { p.SetURL(up) }}
	var pkg http.Handler
	if j.Packages != nil {
		pkg = j.Packages.Handler()
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/healthz" {
			w.WriteHeader(http.StatusOK)
			return
		}
		if pkg != nil && strings.HasPrefix(r.URL.Path, ProxyPrefix) {
			pkg.ServeHTTP(w, r)
			return
		}
		if strings.HasPrefix(r.URL.Path, ToolPrefix) {
			j.tool(w, r)
			return
		}
		g, ok := GrantFor(j.Dir, remoteIP(r))
		if !ok {
			http.Error(w, "this address has no cache grant", http.StatusForbidden)
			return
		}
		switch {
		case strings.HasPrefix(r.URL.Path, blobPrefix):
			j.blob(w, r, g)
		case strings.HasPrefix(r.URL.Path, twirpPrefix):
			j.twirp(w, r, g)
		default:
			pass.ServeHTTP(w, r)
		}
	})
}

func (j *JobService) sign(method, path string, exp int64) string {
	m := hmac.New(sha256.New, j.Key)
	_, _ = m.Write([]byte("blob\n" + method + "\n" + path + "\n" + strconv.FormatInt(exp, 10)))
	return hex.EncodeToString(m.Sum(nil))
}

// signedURL is the upload or download address of one entry. It names the host
// the job used, so it resolves on the pool's network.
func (j *JobService) signedURL(r *http.Request, method, scope, key, version string) string {
	path := blobPrefix + url.PathEscape(scope) + "/" + url.PathEscape(key) + "/" + url.PathEscape(version)
	exp := j.now().Add(urlLife).Unix()
	return "http://" + r.Host + path + "?exp=" + strconv.FormatInt(exp, 10) + "&sig=" + j.sign(method, path, exp)
}

func entryName(scope, key, version string) (string, error) {
	return Name(NSActions, scope, url.PathEscape(key)+"/"+url.PathEscape(version))
}

// blob serves a signed address: a plain PUT, the two Azure block calls the
// client uses for large files, and GET with ranges.
func (j *JobService) blob(w http.ResponseWriter, r *http.Request, g PoolGrant) {
	q := r.URL.Query()
	exp, err := strconv.ParseInt(q.Get("exp"), 10, 64)
	method := r.Method
	if method == http.MethodHead {
		method = http.MethodGet
	}
	path := r.URL.EscapedPath()
	if err != nil || j.now().Unix() > exp || !hmac.Equal([]byte(j.sign(method, path, exp)), []byte(q.Get("sig"))) {
		http.Error(w, "the address is not valid", http.StatusForbidden)
		return
	}
	parts := strings.Split(strings.TrimPrefix(path, blobPrefix), "/")
	if len(parts) != 3 {
		http.Error(w, "bad cache name", http.StatusBadRequest)
		return
	}
	var dec [3]string
	for i, p := range parts {
		if dec[i], err = url.PathUnescape(p); err != nil {
			http.Error(w, "bad cache name", http.StatusBadRequest)
			return
		}
	}
	// The address of another repository is refused, signed or not.
	if dec[0] != g.RepoID {
		http.Error(w, "another repository's entry", http.StatusForbidden)
		return
	}
	name, err := entryName(dec[0], dec[1], dec[2])
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	switch r.Method {
	case http.MethodPut:
		if !g.Write {
			http.Error(w, WriteDenied+" this job reads the cache only", http.StatusForbidden)
			return
		}
		j.upload(w, r, name)
	case http.MethodGet, http.MethodHead:
		f, e, err := j.Store.Get(name)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer func() { _ = f.Close() }()
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Header().Set("ETag", `"`+e.Digest+`"`)
		http.ServeContent(w, r, "", time.Time{}, f)
	default:
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
	}
}

func (j *JobService) stageDir(name string) string {
	sum := sha256.Sum256([]byte(name))
	return filepath.Join(j.Dir, stagePrefix+hex.EncodeToString(sum[:]))
}

func blockFile(dir, id string) string {
	sum := sha256.Sum256([]byte(id))
	return filepath.Join(dir, hex.EncodeToString(sum[:]))
}

func (j *JobService) upload(w http.ResponseWriter, r *http.Request, name string) {
	if _, err := j.Store.Lookup(name); err == nil {
		http.Error(w, "entry already exists", http.StatusConflict)
		return
	}
	switch r.URL.Query().Get("comp") {
	case "":
		j.commit(w, name, r.Body)
	case "block":
		id := r.URL.Query().Get("blockid")
		if !blockIDRe.MatchString(id) {
			http.Error(w, "bad block id", http.StatusBadRequest)
			return
		}
		if err := writeBlock(j.stageDir(name), id, r.Body, j.Store.Cap()); err != nil {
			storeFail(w, err)
			return
		}
		w.WriteHeader(http.StatusCreated)
	case "blocklist":
		var list struct {
			Latest      []string `xml:"Latest"`
			Uncommitted []string `xml:"Uncommitted"`
		}
		if err := xml.NewDecoder(io.LimitReader(r.Body, 4<<20)).Decode(&list); err != nil {
			http.Error(w, "bad block list", http.StatusBadRequest)
			return
		}
		ids := append(list.Latest, list.Uncommitted...)
		if len(ids) == 0 || len(ids) > maxBlocks {
			http.Error(w, "bad block list", http.StatusBadRequest)
			return
		}
		dir := j.stageDir(name)
		defer func() { _ = os.RemoveAll(dir) }()
		var files []io.Reader
		for _, id := range ids {
			f, err := os.Open(blockFile(dir, id))
			if err != nil {
				http.Error(w, "a block is missing", http.StatusBadRequest)
				return
			}
			defer func() { _ = f.Close() }()
			files = append(files, f)
		}
		j.commit(w, name, io.MultiReader(files...))
	default:
		http.Error(w, "not supported", http.StatusBadRequest)
	}
}

// writeBlock keeps one block; all blocks of an entry together stay under cap.
func writeBlock(dir, id string, r io.Reader, capBytes int64) error {
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	var have int64
	entries, err := os.ReadDir(dir)
	if err != nil {
		return err
	}
	for _, e := range entries {
		if i, err := e.Info(); err == nil {
			have += i.Size()
		}
	}
	f, err := os.Create(blockFile(dir, id))
	if err != nil {
		return err
	}
	n, err := io.Copy(f, io.LimitReader(r, capBytes-have+1))
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err == nil && have+n > capBytes {
		err = ErrTooLarge
	}
	if err != nil {
		_ = os.RemoveAll(dir)
	}
	return err
}

func (j *JobService) commit(w http.ResponseWriter, name string, r io.Reader) {
	e, err := j.Store.Put(name, "", r)
	if err != nil {
		storeFail(w, err)
		return
	}
	w.Header().Set("ETag", `"`+e.Digest+`"`)
	w.WriteHeader(http.StatusCreated)
}

// SweepStages removes half uploads older than age: blocks of a large upload
// that never got its block list, and temporary files left by a stop.
func SweepStages(dir string, age time.Duration, now time.Time) {
	for _, pattern := range []string{filepath.Join(dir, stagePrefix+"*"), filepath.Join(dir, "store", "blobs", "tmp-*")} {
		matches, err := filepath.Glob(pattern)
		if err != nil {
			continue
		}
		for _, m := range matches {
			if i, err := os.Stat(m); err == nil && now.Sub(i.ModTime()) > age {
				_ = os.RemoveAll(m)
			}
		}
	}
}

func storeFail(w http.ResponseWriter, err error) {
	if errors.Is(err, ErrDiskLow) {
		http.Error(w, err.Error(), http.StatusInsufficientStorage)
		return
	}
	if errors.Is(err, ErrTooLarge) {
		http.Error(w, err.Error(), http.StatusRequestEntityTooLarge)
		return
	}
	http.Error(w, "the cache could not store the entry", http.StatusInternalServerError)
}

// jobReq is a twirp request of the cache client. protobuf JSON writes an int64
// as a string, and the client uses camel or snake names.
type jobReq struct {
	Key         string      `json:"key"`
	Version     string      `json:"version"`
	RestoreKeys []string    `json:"restore_keys"`
	SizeBytes   json.Number `json:"size_bytes"`
	Metadata    struct {
		RepositoryID json.Number `json:"repository_id"`
	} `json:"metadata"`
}

func (j *JobService) twirp(w http.ResponseWriter, r *http.Request, g PoolGrant) {
	if r.Method != http.MethodPost || !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		http.Error(w, "JSON POST only", http.StatusUnsupportedMediaType)
		return
	}
	var req jobReq
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&req); err != nil {
		http.Error(w, "bad body", http.StatusBadRequest)
		return
	}
	// The repository is the pool's. A request that names another is forged.
	if id := req.Metadata.RepositoryID.String(); id != "" && id != "0" && id != g.RepoID {
		http.Error(w, "another repository", http.StatusForbidden)
		return
	}
	scope := g.RepoID
	reply := func(v any) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(v)
	}
	deny := func(msg string) { reply(map[string]any{"ok": false, "message": msg}) }
	name, err := entryName(scope, req.Key, req.Version)
	if req.Key == "" || req.Version == "" || err != nil {
		deny("missing or bad key or version")
		return
	}
	switch strings.TrimPrefix(r.URL.Path, twirpPrefix) {
	case "CreateCacheEntry":
		if !g.Write {
			deny(WriteDenied + " only jobs of this repository's own branches save to the cache on this machine")
			return
		}
		if _, err := j.Store.Lookup(name); err == nil {
			deny("cache entry already exists")
			return
		}
		reply(map[string]any{"ok": true, "signed_upload_url": j.signedURL(r, http.MethodPut, scope, req.Key, req.Version)})
	case "FinalizeCacheEntryUpload":
		e, err := j.Store.Lookup(name)
		size, _ := req.SizeBytes.Int64()
		if err != nil || (size > 0 && e.Size != size) {
			deny("the upload is missing or has another size")
			return
		}
		id, _ := strconv.ParseUint(e.Digest[:13], 16, 64)
		reply(map[string]any{"ok": true, "entry_id": strconv.FormatUint(id, 10)})
	case "GetCacheEntryDownloadURL":
		key, ok := j.match(scope, req)
		if !ok {
			reply(map[string]any{"ok": false})
			return
		}
		reply(map[string]any{"ok": true, "matched_key": key, "signed_download_url": j.signedURL(r, http.MethodGet, scope, key, req.Version)})
	default:
		http.NotFound(w, r)
	}
}

// match: the exact key first, then each restore key as a prefix, newest first,
// of the same version, inside this repository only.
func (j *JobService) match(scope string, req jobReq) (string, bool) {
	if n, err := entryName(scope, req.Key, req.Version); err == nil {
		if _, err := j.Store.Lookup(n); err == nil {
			return req.Key, true
		}
	}
	suffix := "/" + url.PathEscape(req.Version)
	for _, rk := range req.RestoreKeys {
		var best string
		var at time.Time
		for n, e := range j.Store.Entries(NSActions + "/" + scope + "/" + url.PathEscape(rk)) {
			if strings.HasSuffix(n, suffix) && (best == "" || e.Used.After(at)) {
				best, at = n, e.Used
			}
		}
		if seg := strings.Split(best, "/"); len(seg) == 4 {
			if key, err := url.PathUnescape(seg[2]); err == nil {
				return key, true
			}
		}
	}
	return "", false
}
