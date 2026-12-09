package addresses_test

import (
	"bytes"
	"encoding/json"
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

// allowlist holds the literals that may stay outside addresses.go. Each entry
// names the file and the literal and says why it is not an address crsp
// chooses. Keep it tiny.
var allowlist = map[string]string{}

// literalAddress matches a string that starts with an absolute address and a host.
var literalAddress = regexp.MustCompile(`^\^?https?://[A-Za-z0-9]`)

// skipped are the places that are not hand-written application code.
func skipped(rel string) bool {
	switch {
	case rel == "apps/controller/internal/addresses/addresses.go":
		return true // the one file that holds the defaults
	case strings.HasPrefix(rel, "apps/controller/internal/api/gen/"), strings.HasPrefix(rel, "apps/controller/internal/api/client/"),
		strings.HasPrefix(rel, "apps/controller/internal/github/fake/"), strings.HasSuffix(rel, ".gen.go"):
		return true // generated code and the fake GitHub
	}
	return false
}

// catalogueHosts are the VM image hosts that internal/vmcheck/vm-images.json
// may name (catalogue data, moved by CRSP_VM_IMAGE_MIRROR, OPS37). A new host
// in the catalogue is added here on purpose, with the owner's say; a host in Go
// code never is.
var catalogueHosts = []string{"cloud-images.ubuntu.com", "cloud.debian.org", "dl.fedoraproject.org", "dl.rockylinux.org"}

// imageHostLiteral matches an image address written without a scheme: a host
// name and a path that ends in an image or checksum file
// ("dl.example.org/pub/disk.qcow2"). With a scheme, TestNoLiteralAddressesInGo
// catches it.
var imageHostLiteral = regexp.MustCompile(`^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(:[0-9]+)?/\S*(\.qcow2|\.img|\.iso|SUMS|CHECKSUM)$`)

// skipDir says whether the walk leaves a directory out: tool and data
// folders, the .claude folder (agent working copies live in .claude/worktrees)
// and any nested git working copy (a directory with its own .git, other than
// the root). Real repository files stay checked.
func skipDir(root, path string, d fs.DirEntry) bool {
	switch d.Name() {
	case "node_modules", ".git", "vendor", "docs", ".claude":
		return true
	}
	if path != root {
		if _, err := os.Stat(filepath.Join(path, ".git")); err == nil {
			return true
		}
	}
	return false
}

// walkGoStrings calls fn for every string literal of the hand-written, non-test
// Go files of the repository.
//
// mayMatch is a cheap test on the raw source: a file it rejects holds no literal fn would flag, so it is not parsed.
func walkGoStrings(t *testing.T, mayMatch func(src []byte) bool, fn func(rel string, pos token.Position, val string)) {
	t.Helper()
	root := filepath.Join("..", "..", "..", "..")
	fset := token.NewFileSet()
	err := filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(root, path)
		rel = filepath.ToSlash(rel)
		if d.IsDir() {
			if skipDir(root, path, d) {
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(rel, ".go") || strings.HasSuffix(rel, "_test.go") || skipped(rel) {
			return nil
		}
		src, rerr := os.ReadFile(path)
		if rerr != nil {
			return rerr
		}
		if !mayMatch(src) {
			return nil
		}
		f, perr := parser.ParseFile(fset, path, src, parser.SkipObjectResolution)
		if perr != nil {
			t.Errorf("%s: %v", rel, perr)
			return nil
		}
		ast.Inspect(f, func(n ast.Node) bool {
			if _, isImport := n.(*ast.ImportSpec); isImport {
				return false
			}
			if lit, ok := n.(*ast.BasicLit); ok && lit.Kind == token.STRING {
				if val, uerr := strconv.Unquote(lit.Value); uerr == nil {
					fn(rel, fset.Position(lit.Pos()), val)
				}
			}
			return true
		})
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}

// TestNoLiteralVMImageHostsInGo: VM images come from the catalogue
// (vm-images.json), moved by CRSP_VM_IMAGE_MIRROR, never from a host written in
// Go code, with or without a scheme (operations OPS37). The catalogue itself may
// name only the hosts listed above.
func TestNoLiteralVMImageHostsInGo(t *testing.T) {
	// Every flagged literal holds a catalogue host or ends in one of the image/checksum suffixes.
	suffixes := [][]byte{[]byte(".qcow2"), []byte(".img"), []byte(".iso"), []byte("SUMS"), []byte("CHECKSUM")}
	for _, h := range catalogueHosts {
		suffixes = append(suffixes, []byte(h))
	}
	walkGoStrings(t, func(src []byte) bool {
		for _, s := range suffixes {
			if bytes.Contains(src, s) {
				return true
			}
		}
		return false
	}, func(rel string, pos token.Position, val string) {
		for _, h := range catalogueHosts {
			if strings.Contains(val, h) {
				t.Errorf("%s: literal VM image host %q; it belongs in internal/vmcheck/vm-images.json", pos, h)
			}
		}
		if imageHostLiteral.MatchString(val) {
			if _, ok := allowlist[rel+" "+val]; !ok {
				t.Errorf("%s: literal host address %q; read it from the settings (internal/addresses)", pos, val)
			}
		}
	})
}

// TestCatalogueNamesOnlyKnownVMImageHosts: a new host in vm-images.json is a
// decision, so it has to be added to catalogueHosts here.
func TestCatalogueNamesOnlyKnownVMImageHosts(t *testing.T) {
	b, err := os.ReadFile(filepath.Join("..", "vmcheck", "vm-images.json"))
	if err != nil {
		t.Fatal(err)
	}
	var f struct {
		Distros map[string]struct {
			BaseURL     string `json:"base_url"`
			ChecksumURL string `json:"checksum_url"`
		} `json:"distros"`
	}
	if err := json.Unmarshal(b, &f); err != nil {
		t.Fatal(err)
	}
	known := map[string]bool{}
	for _, h := range catalogueHosts {
		known[h] = true
	}
	for name, d := range f.Distros {
		for _, raw := range []string{d.BaseURL, d.ChecksumURL} {
			u, err := url.Parse(raw)
			if err != nil || !known[u.Hostname()] {
				t.Errorf("%s: host of %q is not in catalogueHosts (guard_test.go)", name, raw)
			}
		}
	}
}

// TestNoLiteralAddressesInGo: every address crsp calls or links to comes from
// the settings (CRSP_GITHUB_URL and the others), never from a literal in code
// (operations OPS35). Comments are not string literals, so examples there pass.
func TestNoLiteralAddressesInGo(t *testing.T) {
	root := filepath.Join("..", "..", "..", "..")
	fset := token.NewFileSet()
	err := filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(root, path)
		rel = filepath.ToSlash(rel)
		if d.IsDir() {
			if skipDir(root, path, d) {
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(rel, ".go") || strings.HasSuffix(rel, "_test.go") || skipped(rel) {
			return nil
		}
		src, rerr := os.ReadFile(path)
		if rerr != nil {
			return rerr
		}
		if !bytes.Contains(src, []byte("://")) { // literalAddress needs "http(s)://"
			return nil
		}
		f, perr := parser.ParseFile(fset, path, src, parser.SkipObjectResolution)
		if perr != nil {
			t.Errorf("%s: %v", rel, perr)
			return nil
		}
		ast.Inspect(f, func(n ast.Node) bool {
			lit, ok := n.(*ast.BasicLit)
			if !ok || lit.Kind != token.STRING {
				return true
			}
			val, uerr := strconv.Unquote(lit.Value)
			if uerr != nil || !literalAddress.MatchString(val) {
				return true
			}
			if _, ok := allowlist[rel+" "+val]; ok {
				return true
			}
			t.Errorf("%s: literal address %q; read it from the settings (internal/addresses)", fset.Position(lit.Pos()), val)
			return true
		})
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}

// TestWalkSkipsAgentWorktrees: the walk leaves out .claude and nested git
// working copies, and still walks a normal folder.
func TestWalkSkipsAgentWorktrees(t *testing.T) {
	root := t.TempDir()
	mk := func(rel string, withGit bool) {
		dir := filepath.Join(root, filepath.FromSlash(rel))
		if err := os.MkdirAll(dir, 0o755); err != nil {
			t.Fatal(err)
		}
		if withGit {
			if err := os.WriteFile(filepath.Join(dir, ".git"), []byte("gitdir: elsewhere"), 0o644); err != nil {
				t.Fatal(err)
			}
		}
	}
	mk(".claude/worktrees/agent-x", true)
	mk("tools/copy", true)
	mk("apps/real", false)
	want := map[string]bool{".claude": true, "tools/copy": true, "apps/real": false}
	for rel, skip := range want {
		path := filepath.Join(root, filepath.FromSlash(rel))
		entries, err := os.ReadDir(filepath.Dir(path))
		if err != nil {
			t.Fatal(err)
		}
		found := false
		for _, e := range entries {
			if e.Name() == filepath.Base(path) {
				found = true
				if got := skipDir(root, path, e); got != skip {
					t.Errorf("skipDir(%s) = %v, want %v", rel, got, skip)
				}
			}
		}
		if !found {
			t.Errorf("%s missing from the fixture", rel)
		}
	}
}
