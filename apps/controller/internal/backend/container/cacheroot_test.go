package container

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

type recCmds struct {
	calls []sys.Command
	code  int
	err   error
}

func (r *recCmds) Run(_ context.Context, c sys.Command) (sys.Result, error) {
	r.calls = append(r.calls, c)
	return sys.Result{ExitCode: r.code}, r.err
}

// CRSP858: on Windows the cache is under ProgramData, never under the SYSTEM profile Docker Desktop cannot mount.
func TestCacheRootForWindowsLeavesTheSystemProfile(t *testing.T) {
	profile := `C:\WINDOWS\system32\config\systemprofile\AppData\Local`
	root, old := CacheRootFor("windows", func(string) string { return `D:\PD` }, profile)
	if !strings.EqualFold(filepath.ToSlash(root), "D:/PD/crsp/cache") && !strings.HasSuffix(filepath.ToSlash(root), "crsp/cache") {
		t.Fatalf("root = %q", root)
	}
	if strings.Contains(strings.ToLower(root), "systemprofile") {
		t.Fatalf("root is still in the SYSTEM profile: %q", root)
	}
	if !strings.Contains(strings.ToLower(old), "systemprofile") {
		t.Fatalf("old = %q must name the earlier folder", old)
	}
	if r, _ := CacheRootFor("windows", func(string) string { return "" }, ""); !strings.Contains(filepath.ToSlash(r), "ProgramData/crsp/cache") {
		t.Fatalf("default root = %q", r)
	}
	lr, lo := CacheRootFor("linux", func(string) string { return "" }, "/home/u/.cache")
	if filepath.ToSlash(lr) != "/home/u/.cache/crsp/cache" || lo != "" {
		t.Fatalf("linux: %q %q", lr, lo)
	}
}

func TestCacheGrantNamesSystemAdminsAndOneUser(t *testing.T) {
	c := CacheGrantCommands(`C:\ProgramData\crsp\cache`, `PC\luis`, true)
	if len(c) != 1 || c[0].Name != "icacls" {
		t.Fatalf("%+v", c)
	}
	line := strings.Join(c[0].Args, " ")
	for _, want := range []string{"*S-1-5-18:(OI)(CI)(F)", "*S-1-5-32-544:(OI)(CI)(F)", `PC\luis:(OI)(CI)(M)`, "/remove *S-1-5-32-545", "/T"} {
		if !strings.Contains(line, want) {
			t.Fatalf("%q misses %q", line, want)
		}
	}
	if strings.Contains(line, "/grant *S-1-5-32-545") {
		t.Fatal("BUILTIN\\Users must never be granted")
	}
	if strings.Contains(strings.Join(CacheGrantCommands("x", `PC\luis`, false)[0].Args, " "), "/T") {
		t.Fatal("a fresh folder is not walked")
	}
}

type outCmds struct {
	out  string
	code int
}

func (o outCmds) Run(context.Context, sys.Command) (sys.Result, error) {
	return sys.Result{Stdout: o.out, ExitCode: o.code}, nil
}

func TestSignedInUser(t *testing.T) {
	if u, why := SignedInUser(context.Background(), outCmds{out: "PC\\luis\r\n"}); u != `PC\luis` || why != "" {
		t.Fatalf("%q %q", u, why)
	}
	if u, why := SignedInUser(context.Background(), outCmds{out: "\r\n"}); u != "" || why != NobodySignedIn {
		t.Fatalf("nobody: %q %q", u, why)
	}
	if u, _ := SignedInUser(context.Background(), outCmds{out: "a;b\\c"}); u != "" {
		t.Fatal("a name with odd characters is refused")
	}
	if u, why := SignedInUser(context.Background(), outCmds{code: 1}); u != "" || why == "" {
		t.Fatalf("failed read: %q %q", u, why)
	}
}

func TestMoveCacheRootMovesAndKeepsWhatIsThere(t *testing.T) {
	base := t.TempDir()
	old, root := filepath.Join(base, "old"), filepath.Join(base, "new", "cache")
	if err := os.MkdirAll(filepath.Join(old, "7", "lane-1", "tools"), 0o750); err != nil {
		t.Fatal(err)
	}
	moved, err := MoveCacheRoot(old, root)
	if err != nil || !moved {
		t.Fatalf("moved=%v err=%v", moved, err)
	}
	if _, err := os.Stat(filepath.Join(root, "7", "lane-1", "tools")); err != nil {
		t.Fatal("the lane did not move:", err)
	}
	if _, err := os.Stat(old); err == nil {
		t.Fatal("old folder still there")
	}
	// nothing to move, or a filled new folder: no change
	if m, _ := MoveCacheRoot(old, root); m {
		t.Fatal("moved twice")
	}
	if err := os.MkdirAll(filepath.Join(old, "x"), 0o750); err != nil {
		t.Fatal(err)
	}
	if m, _ := MoveCacheRoot(old, root); m {
		t.Fatal("a folder that already holds caches is never replaced")
	}
}

// CRSP858: the first lane makes the folder, moves the old one, runs the grant and proves the folder is writable.
func TestPrepareCacheRootMovesGrantsAndIsReadyOnce(t *testing.T) {
	base := t.TempDir()
	old, root := filepath.Join(base, "profile", "cache"), filepath.Join(base, "pd", "cache")
	if err := os.MkdirAll(old, 0o750); err != nil {
		t.Fatal(err)
	}
	rec := &recCmds{}
	var recursed []bool
	b := &Backend{d: sys.Deps{Cmd: rec, LogLine: func(string, string) {}},
		cfg: Config{CacheRoot: root, CacheRootOld: old, CacheUser: fixedUser(`PC\luis`), CacheGrant: func(r, u string, rec bool) []sys.Command {
			recursed = append(recursed, rec)
			return CacheGrantCommands(r, u, rec)
		}}}
	if err := b.prepareCacheRoot(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(rec.calls) != 1 || len(recursed) != 1 || !recursed[0] {
		t.Fatalf("calls=%v recursed=%v (a moved folder is walked)", rec.calls, recursed)
	}
	if _, err := os.Stat(filepath.Join(root, ".crsp-write-test")); err == nil {
		t.Fatal("the write probe was left behind")
	}
	_ = b.prepareCacheRoot(context.Background())
	if len(rec.calls) != 1 {
		t.Fatalf("ready once: %d calls", len(rec.calls))
	}
}

// CRSP858: a folder that cannot be used gives a plain message and is tried again at the next lane.
func TestPrepareCacheRootSaysPlainlyWhenTheFolderCannotBeUsed(t *testing.T) {
	root := filepath.Join(t.TempDir(), "cache")
	rec := &recCmds{code: 5}
	b := &Backend{d: sys.Deps{Cmd: rec, LogLine: func(string, string) {}},
		cfg: Config{CacheRoot: root, CacheUser: fixedUser(`PC\luis`), CacheGrant: func(r, u string, _ bool) []sys.Command { return CacheGrantCommands(r, u, false) }}}
	err := b.prepareCacheRoot(context.Background())
	var ce *CacheFolderError
	if !errors.As(err, &ce) || !errors.Is(err, ErrCacheFolder) {
		t.Fatalf("err = %v", err)
	}
	msg := err.Error()
	for _, want := range []string{root, "Docker Desktop must be able to open it", "Nothing was deleted"} {
		if !strings.Contains(msg, want) {
			t.Fatalf("%q misses %q", msg, want)
		}
	}
	if b.cacheReady.Load() {
		t.Fatal("must not be ready after a failure")
	}
	rec.code = 0
	if err := b.prepareCacheRoot(context.Background()); err != nil || !b.cacheReady.Load() {
		t.Fatalf("second try: %v", err)
	}
	// a file where the folder should be
	blocker := filepath.Join(t.TempDir(), "f")
	_ = os.WriteFile(blocker, nil, 0o600)
	b2 := &Backend{d: sys.Deps{LogLine: func(string, string) {}}, cfg: Config{CacheRoot: filepath.Join(blocker, "cache")}}
	if err := b2.prepareCacheRoot(context.Background()); !errors.Is(err, ErrCacheFolder) {
		t.Fatalf("unmakeable folder: %v", err)
	}
}

func fixedUser(u string) func(context.Context, sys.Commands) (string, string) {
	return func(context.Context, sys.Commands) (string, string) { return u, "" }
}

// CRSP858: nobody signed in: nothing is granted, the message says why, no fallback to Users.
func TestPrepareCacheRootFailsPlainlyWhenNobodyIsSignedIn(t *testing.T) {
	root := filepath.Join(t.TempDir(), "cache")
	rec := &recCmds{}
	b := &Backend{d: sys.Deps{Cmd: rec, LogLine: func(string, string) {}},
		cfg: Config{CacheRoot: root, CacheUser: func(context.Context, sys.Commands) (string, string) { return "", NobodySignedIn },
			CacheGrant: func(r, u string, _ bool) []sys.Command { return CacheGrantCommands(r, u, false) }}}
	err := b.prepareCacheRoot(context.Background())
	if !errors.Is(err, ErrCacheFolder) || !strings.Contains(err.Error(), "nobody is signed in on this PC") {
		t.Fatalf("err = %v", err)
	}
	if len(rec.calls) != 0 || b.cacheReady.Load() {
		t.Fatalf("nothing may be granted: %v", rec.calls)
	}
}
