package persistent

import (
	"context"
	"net/url"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// KeptRunnerVersions is how many runner versions a machine keeps in its package cache (CRSP655).
const KeptRunnerVersions = 2

var versionRE = regexp.MustCompile(`^\d+(\.\d+)*$`)

// DownloadCached is Download with a per-version package cache on this machine (CRSP655). A cached package that
// still matches its SHA-256 is copied to dest and nothing is fetched; otherwise the package is fetched into the
// cache, checked, copied to dest, and versions older than the newest KeptRunnerVersions are removed. With no cache
// folder, an unusable version or a cache that cannot be written, it is plain Download.
func DownloadCached(ctx context.Context, d sys.Deps, rawURL, dest, sha, version string) error {
	file, ok := cacheFile(d.RunnerCacheDir, rawURL, version)
	if !ok || d.FS == nil {
		return Download(ctx, d, rawURL, dest, sha)
	}
	if d.FS.Exists(file) {
		if d.Verify != nil && d.Verify(file, sha) == nil && copyFile(d.FS, file, dest) == nil {
			if d.LogLine != nil {
				d.LogLine("download", "Using the cached runner "+version)
			}
			return nil
		}
		_ = d.FS.RemoveAll(file) // a package that no longer matches is never used again
	}
	if err := d.FS.MkdirAll(filepath.Dir(file), 0o700); err != nil {
		return Download(ctx, d, rawURL, dest, sha)
	}
	if err := Download(ctx, d, rawURL, file, sha); err != nil {
		return err
	}
	if err := copyFile(d.FS, file, dest); err != nil {
		_ = d.FS.RemoveAll(file)
		return Download(ctx, d, rawURL, dest, sha)
	}
	pruneRunnerCache(d.FS, d.RunnerCacheDir, KeptRunnerVersions)
	return nil
}

// cacheFile is <cache>/<version>/<package name>; ok is false when the cache cannot be used.
func cacheFile(dir, rawURL, version string) (string, bool) {
	if dir == "" || !versionRE.MatchString(version) {
		return "", false
	}
	u, err := url.Parse(rawURL)
	if err != nil {
		return "", false
	}
	name := path.Base(u.Path)
	if name == "." || name == "/" || name == "" || strings.ContainsAny(name, `\:`) {
		return "", false
	}
	return filepath.Join(dir, version, name), true
}

func copyFile(fsys sys.FS, src, dst string) error {
	if c, ok := fsys.(sys.Copier); ok {
		return c.Copy(src, dst)
	}
	b, err := fsys.ReadFile(src)
	if err != nil {
		return err
	}
	return fsys.WriteFile(dst, b, 0o600)
}

// pruneRunnerCache removes every version folder but the newest keep.
func pruneRunnerCache(fsys sys.FS, dir string, keep int) {
	dr, ok := fsys.(sys.DirReader)
	if !ok {
		return
	}
	names, err := dr.ReadDir(dir)
	if err != nil {
		return
	}
	var vs []string
	for _, n := range names {
		if versionRE.MatchString(n) {
			vs = append(vs, n)
		}
	}
	sort.Slice(vs, func(i, j int) bool { return versionLess(vs[j], vs[i]) }) // newest first
	for i := keep; i < len(vs); i++ {
		_ = fsys.RemoveAll(filepath.Join(dir, vs[i]))
	}
}

// versionLess compares dotted numbers part by part: 2.9.0 is older than 2.10.0.
func versionLess(a, b string) bool {
	pa, pb := strings.Split(a, "."), strings.Split(b, ".")
	for i := 0; i < len(pa) || i < len(pb); i++ {
		var x, y int
		if i < len(pa) {
			x, _ = strconv.Atoi(pa[i])
		}
		if i < len(pb) {
			y, _ = strconv.Atoi(pb[i])
		}
		if x != y {
			return x < y
		}
	}
	return false
}
