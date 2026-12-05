package persistent

import (
	"context"
	"errors"
	"path/filepath"
	"sort"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys/sysfake"
)

const cacheURL = "https://example.test/dl/actions-runner-linux-x64-2.330.0.tar.gz"

// cacheDir and cachedPkg use the OS separator, as DownloadCached joins its paths with filepath.
var (
	cacheDir  = filepath.FromSlash("/data/runner-cache")
	cachedPkg = filepath.Join(cacheDir, "2.330.0", "actions-runner-linux-x64-2.330.0.tar.gz")
)

// dirFS lists the folders directly in a folder too, as the real file system does.
type dirFS struct{ *sysfake.FS }

func (f dirFS) ReadDir(dir string) ([]string, error) {
	seen := map[string]bool{}
	for _, k := range f.Names() {
		k = filepath.ToSlash(k)
		if rest, ok := strings.CutPrefix(k, filepath.ToSlash(dir)+"/"); ok {
			seen[strings.SplitN(rest, "/", 2)[0]] = true
		}
	}
	var out []string
	for n := range seen {
		out = append(out, n)
	}
	sort.Strings(out)
	return out, nil
}

type cacheRig struct {
	fs    *sysfake.FS
	fetch *sysfake.Fetcher
	logs  []string
	d     sys.Deps
	bad   map[string]bool // paths whose hash check fails
}

func newCacheRig() *cacheRig {
	f := sysfake.NewFS()
	r := &cacheRig{fs: f, fetch: &sysfake.Fetcher{FS: f, Body: []byte("pkg")}, bad: map[string]bool{}}
	r.d = sys.Deps{FS: dirFS{f}, Fetch: r.fetch, RunnerCacheDir: cacheDir,
		Verify: func(p, _ string) error {
			if r.bad[p] {
				return errors.New("hash mismatch")
			}
			return nil
		},
		LogLine: func(_, m string) { r.logs = append(r.logs, m) }}
	return r
}

func (r *cacheRig) add(t *testing.T, dest, version string) {
	t.Helper()
	if err := DownloadCached(context.Background(), r.d, strings.Replace(cacheURL, "2.330.0", version, 2), dest, "h", version); err != nil {
		t.Fatal(err)
	}
}

func TestDownloadCachedFetchesOnceThenReuses(t *testing.T) {
	r := newCacheRig()
	r.add(t, "/root/a", "2.330.0")
	if len(r.fetch.URLs) != 1 || !r.fs.Exists("/root/a") || !r.fs.Exists(cachedPkg) {
		t.Fatalf("first add: fetched %v", r.fetch.URLs)
	}
	for _, l := range r.logs {
		if strings.Contains(l, "cached") {
			t.Fatalf("a miss said cached: %v", r.logs)
		}
	}
	r.add(t, "/root/b", "2.330.0")
	if len(r.fetch.URLs) != 1 {
		t.Fatalf("second add fetched again: %v", r.fetch.URLs)
	}
	if got, _ := r.fs.ReadFile("/root/b"); string(got) != "pkg" {
		t.Fatalf("copy %q", got)
	}
	if r.logs[len(r.logs)-1] != "Using the cached runner 2.330.0" {
		t.Fatalf("progress %v", r.logs)
	}
}

func TestDownloadCachedChecksTheCachedFileOnUse(t *testing.T) {
	r := newCacheRig()
	r.add(t, "/root/a", "2.330.0")
	cached := cachedPkg
	r.bad[cached] = true
	var verified []string
	inner := r.d.Verify
	r.d.Verify = func(p, h string) error { verified = append(verified, p); return inner(p, h) }
	r.fetch.Body = []byte("fresh")
	r.bad[cached] = true
	err := DownloadCached(context.Background(), r.d, cacheURL, "/root/b", "h", "2.330.0")
	if err == nil {
		t.Fatal("a package that never matches was accepted")
	}
	if len(r.fetch.URLs) < 2 {
		t.Fatalf("a bad cached package was reused: %v", r.fetch.URLs)
	}
	if len(verified) == 0 || verified[0] != cached {
		t.Fatalf("the cached file was not checked first: %v", verified)
	}
	// the mismatch is gone; the next try fetches a good one and caches it
	r.bad = map[string]bool{}
	r.add(t, "/root/c", "2.330.0")
	if b, _ := r.fs.ReadFile("/root/c"); string(b) != "fresh" {
		t.Fatalf("got %q", b)
	}
}

func TestDownloadCachedKeepsNewestTwoVersions(t *testing.T) {
	r := newCacheRig()
	for _, v := range []string{"2.9.0", "2.10.0", "2.11.0", "2.12.1"} {
		r.add(t, "/root/"+v, v)
	}
	names, _ := dirFS{r.fs}.ReadDir(cacheDir)
	got := strings.Join(names, ",")
	if got != "2.11.0,2.12.1" {
		t.Fatalf("kept %q", got)
	}
}

func TestDownloadCachedWithoutCacheIsPlainDownload(t *testing.T) {
	r := newCacheRig()
	r.d.RunnerCacheDir = ""
	r.add(t, "/root/a", "2.330.0")
	r.add(t, "/root/b", "2.330.0")
	if len(r.fetch.URLs) != 2 {
		t.Fatalf("fetched %v", r.fetch.URLs)
	}
	r = newCacheRig()
	for _, v := range []string{"", "../x", "2.3.0/../.."} {
		if err := DownloadCached(context.Background(), r.d, cacheURL, "/root/z", "h", v); err != nil {
			t.Fatal(err)
		}
	}
	if names, err := r.fs.ReadDir(cacheDir); err == nil && len(names) != 0 {
		t.Fatalf("unsafe version cached: %v", names)
	}
}

func TestDownloadCachedFailedFetchCachesNothing(t *testing.T) {
	r := newCacheRig()
	r.fetch.Err = errors.New("offline")
	if err := DownloadCached(context.Background(), r.d, cacheURL, "/root/a", "h", "2.330.0"); err == nil {
		t.Fatal("want error")
	}
	if r.fs.Exists(cachedPkg) {
		t.Fatal("a failed download stayed in the cache")
	}
}
