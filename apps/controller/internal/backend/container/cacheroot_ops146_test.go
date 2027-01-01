package container

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// OPS146: a Linux crsp-job runner on Windows failed with "docker CreateFile
// C:\WINDOWS\system32\config\systemprofile\AppData\Local\crsp\cache\<id>\lane-1\tools
// Access is denied" (exit 125). Docker Desktop runs as the signed-in user and
// cannot open a folder of the SYSTEM profile. The lane the pool takes is in the
// cache folder that prepareCacheRoot made ready, never in the old profile
// folder, and the folders the runner mounts hold what the old folder held.
func TestTakeLaneIsInTheReadyCacheFolderAndNotTheSystemProfile(t *testing.T) {
	base := t.TempDir()
	old := filepath.Join(base, "systemprofile", "AppData", "Local", "crsp", "cache")
	root := filepath.Join(base, "ProgramData", "crsp", "cache")
	oldLane := filepath.Join(old, "repo-1", "lane-1", "tools")
	if err := os.MkdirAll(oldLane, 0o750); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(oldLane, "kept"), []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
	rec := &recCmds{}
	b := &Backend{d: sys.Deps{Cmd: rec, LogLine: func(string, string) {}},
		cfg: Config{CacheRoot: root, CacheRootOld: old, CacheUser: fixedUser(`PC\luis`), CacheGrant: CacheGrantCommands}}

	lane, err := b.takeLane(context.Background(), "crsp-job-1", "repo-1")
	if err != nil {
		t.Fatal(err)
	}
	for _, dir := range lane.Folders() {
		if !strings.HasPrefix(dir, root+string(filepath.Separator)) || strings.Contains(strings.ToLower(strings.TrimPrefix(dir, base)), "systemprofile") {
			t.Errorf("lane folder %q is not under %q", dir, root)
		}
		if st, err := os.Stat(dir); err != nil || !st.IsDir() {
			t.Errorf("lane folder %q was not made: %v", dir, err)
		}
	}
	if _, err := os.Stat(filepath.Join(lane.Tools, "kept")); err != nil {
		t.Errorf("the tools cache of the old folder did not come along: %v", err)
	}
	if len(rec.calls) != 1 || rec.calls[0].Name != "icacls" {
		t.Errorf("the grant for Docker Desktop's account was not made: %v", rec.calls)
	}
}

// OPS146: with nobody signed in the lane is refused with the plain reason and
// no folder is made in the old profile folder as a fallback.
func TestTakeLaneRefusesWhenTheCacheFolderCannotBeOpenedByDocker(t *testing.T) {
	base := t.TempDir()
	root := filepath.Join(base, "ProgramData", "crsp", "cache")
	b := &Backend{d: sys.Deps{Cmd: &recCmds{}, LogLine: func(string, string) {}},
		cfg: Config{CacheRoot: root, CacheUser: func(context.Context, sys.Commands) (string, string) { return "", NobodySignedIn }, CacheGrant: CacheGrantCommands}}
	_, err := b.takeLane(context.Background(), "crsp-job-1", "repo-1")
	if err == nil || !strings.Contains(err.Error(), NobodySignedIn) {
		t.Fatalf("err = %v", err)
	}
	if _, serr := os.Stat(filepath.Join(root, "repo-1")); serr == nil {
		t.Error("a lane was made although Docker Desktop cannot open the folder")
	}
}
