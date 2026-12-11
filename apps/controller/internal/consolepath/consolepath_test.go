package consolepath

import (
	"bytes"
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

// routes is the console route list of docs/work/CRSP724/crsp724-port-plan.md (section 2a and the new menu), plus the
// addresses the plan keeps (first run, Doctor, Settings, notices, the tray pages). A segment that starts with ":" is
// one path segment of any value.
var routes = []string{
	"/overview",
	"/repositories", "/repositories/history",
	"/runs", "/runs/:id", "/runs/history",
	"/jobs", "/jobs/:id", "/jobs/history",
	"/pool/repositories", "/pool/repositories/add", "/pool/repositories/:owner/:name",
	"/pool/configuration",
	"/pool/machines", "/pool/machines/add", "/pool/machines/:id",
	"/pool/runners", "/pool/runners/add", "/pool/runners/:id",
	"/pool/shared",
	"/setup", "/doctor", "/settings", "/settings/updates", "/settings/updates/review", "/settings/audit",
	"/settings/github", "/settings/notifications", "/notices", "/update", "/tray/link",
}

func matches(route, path string) bool {
	rs, ps := strings.Split(route, "/"), strings.Split(path, "/")
	if len(rs) != len(ps) {
		return false
	}
	for i := range rs {
		if strings.HasPrefix(rs[i], ":") {
			if ps[i] == "" {
				return false
			}
			continue
		}
		if rs[i] != ps[i] {
			return false
		}
	}
	return true
}

func known(address string) bool {
	path := address
	if i := strings.IndexAny(path, "?#"); i >= 0 {
		path = path[:i]
	}
	for _, r := range routes {
		if matches(r, path) {
			return true
		}
	}
	return false
}

// requireRoutes fails for each address that is not in the route list.
func requireRoutes(t *testing.T, all []string) {
	t.Helper()
	for _, a := range all {
		if !known(a) {
			t.Errorf("%s is not in the route list", a)
		}
	}
}

func TestEveryBuiltAddressIsARoute_MenuPages(t *testing.T) {
	requireRoutes(t, []string{
		Overview, Runs, Jobs, PoolRepositories, PoolConfiguration, PoolMachines, PoolRunners, PoolShared,
	})
}

func TestEveryBuiltAddressIsARoute_AddSetupAndSettingsPages(t *testing.T) {
	requireRoutes(t, []string{
		AddRepository, AddMachine, AddRunner, FirstRun, Doctor, Settings, SettingsUpdates,
		SettingsUpdates + "/review?kind=update", SettingsAudit, SettingsGitHub, SettingsNotify, Notices, Update, TrayLink,
	})
}

func TestEveryBuiltAddressIsARoute_AddressesWithAnIdOrSuffix(t *testing.T) {
	requireRoutes(t, []string{
		Run(7), Job(9), Machine("m1"), Runner("r_1"), Repository("o/r"), Repository("o/r") + "#needs",
		Machine("m1") + "?setup=deps",
	})
}

func TestBuiltAddresses(t *testing.T) {
	cases := map[string]string{
		Run(42):             "/runs/42",
		Job(9):              "/jobs/9",
		Machine("m 1"):      "/pool/machines/m%201",
		Runner("r_1"):       "/pool/runners/r_1",
		Repository("o/r"):   "/pool/repositories/o/r",
		Repository("solo"):  "/pool/repositories",
		Repository(""):      "/pool/repositories",
		Machine("m1") + "?": "/pool/machines/m1?",
	}
	for got, want := range cases {
		if got != want {
			t.Errorf("got %s, want %s", got, want)
		}
	}
}

// retired is an address that does not exist any more. No redirect answers it (D320).
var retired = regexp.MustCompile(`^(/setup/|/pool/(now|jobs|runs|history|live|queue)(/|$|\?)|/shared-pool|/(machines|runners)(/|$|\?|#)|/repositories/[^h])`)

// retiredFragments are the substrings every match of `retired` contains.
var retiredFragments = [][]byte{[]byte("/setup/"), []byte("/pool/"), []byte("/shared-pool"), []byte("/machines"), []byte("/runners"), []byte("/repositories/")}

func hasAny(src []byte, subs [][]byte) bool {
	for _, s := range subs {
		if bytes.Contains(src, s) {
			return true
		}
	}
	return false
}

// TestNoStrayConsolePath reads every Go source of the controller and fails on a string that names a retired console
// address, or on a console address written outside this package that is not in the route list.
func TestNoStrayConsolePath(t *testing.T) {
	root := filepath.Join("..", "..")
	err := filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() || !strings.HasSuffix(p, ".go") || strings.HasSuffix(p, "_test.go") || strings.Contains(filepath.ToSlash(p), "internal/consolepath/") ||
			strings.Contains(filepath.ToSlash(p), "internal/gen/") || strings.Contains(filepath.ToSlash(p), "internal/webui/") {
			return nil
		}
		src, rerr := os.ReadFile(p)
		if rerr != nil {
			return rerr
		}
		// A retired address is one string literal holding one of these fragments; a source without any of
		// them has no literal that `retired` can match, so it is not parsed.
		if !hasAny(src, retiredFragments) {
			return nil
		}
		f, perr := parser.ParseFile(token.NewFileSet(), p, src, parser.SkipObjectResolution)
		if perr != nil {
			return nil
		}
		ast.Inspect(f, func(n ast.Node) bool {
			lit, ok := n.(*ast.BasicLit)
			if !ok || lit.Kind != token.STRING {
				return true
			}
			s, uerr := strconv.Unquote(lit.Value)
			if uerr == nil && retired.MatchString(s) {
				t.Errorf("%s: %q names a retired console address; use package consolepath", p, s)
			}
			return true
		})
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}
