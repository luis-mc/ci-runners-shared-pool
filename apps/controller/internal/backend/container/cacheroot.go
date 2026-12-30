package container

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// Well-known account SIDs. BUILTIN\Users is never granted; an old grant of it is removed (CRSP858).
const (
	systemSID = "*S-1-5-18"
	adminsSID = "*S-1-5-32-544"
	usersSID  = "*S-1-5-32-545"
)

var signedInUserRe = regexp.MustCompile(`^[\p{L}\p{N}._ -]{1,64}\\[\p{L}\p{N}._ $@-]{1,64}$`)

// NobodySignedIn is why the folder cannot be opened when no one is at the screen of the PC.
const NobodySignedIn = "nobody is signed in on this PC, so Docker Desktop cannot open it"

// SignedInUser reads who is signed in at the PC's screen, the account Docker Desktop runs as (the method of the
// Start Docker fix). It returns "" and a plain reason when nobody is, or the name is not one crsp can use.
func SignedInUser(ctx context.Context, c sys.Commands) (user, why string) {
	r, err := c.Run(ctx, sys.Command{Name: "powershell", Args: []string{"-NoProfile", "-NonInteractive", "-Command", `(Get-CimInstance Win32_ComputerSystem).UserName`}})
	if err != nil || r.ExitCode != 0 {
		return "", "crsp could not read who is signed in on this PC"
	}
	u := strings.TrimSpace(strings.ReplaceAll(r.Stdout, "\r", ""))
	if u == "" {
		return "", NobodySignedIn
	}
	if !signedInUserRe.MatchString(u) {
		return "", "the account that is signed in on this PC has a name crsp cannot use here"
	}
	return u, ""
}

// CacheRootFor picks the machine's cache folder (CRSP858, OPS146). On Windows the agent is the SYSTEM service, whose
// profile (C:\WINDOWS\system32\config\systemprofile) Docker Desktop, running as the user, cannot bind-mount: the
// folder is under the crsp data folder in ProgramData instead. old is the folder earlier versions used (under the
// profile), "" when nothing moved. Elsewhere root is under userCache and nothing moved.
func CacheRootFor(goos string, getenv func(string) string, userCache string) (root, old string) {
	if goos == "windows" {
		base := strings.TrimSpace(getenv("ProgramData"))
		if base == "" {
			base = `C:\ProgramData`
		}
		root = filepath.Join(base, "crsp", "cache")
		if userCache != "" {
			old = filepath.Join(userCache, "crsp", "cache")
		}
		if strings.EqualFold(filepath.Clean(old), filepath.Clean(root)) {
			old = ""
		}
		return root, old
	}
	return filepath.Join(userCache, "crsp", "cache"), ""
}

// CacheGrantCommands are the icacls calls that let SYSTEM and Administrators (full control) and the one account
// that runs Docker Desktop (modify) use the cache folder, and take BUILTIN\Users off it if an earlier build gave it.
// recurse also walks what is already inside, as after a move.
func CacheGrantCommands(root, user string, recurse bool) []sys.Command {
	args := []string{root, "/grant", systemSID + ":(OI)(CI)(F)", "/grant", adminsSID + ":(OI)(CI)(F)",
		"/grant", user + ":(OI)(CI)(M)", "/remove", usersSID, "/C", "/Q"}
	if recurse {
		args = append(args, "/T")
	}
	return []sys.Command{{Name: "icacls", Args: args}}
}

// CacheFolderError is why the cache folder cannot be used, in plain words for the console.
type CacheFolderError struct {
	Path   string
	Reason string
}

func (e *CacheFolderError) Error() string {
	return "crsp cannot use its cache folder " + e.Path + " (" + e.Reason + "). Docker Desktop must be able to open it. " +
		"Nothing was deleted; fix the folder rights or free the disk, then run the checks again."
}

// MoveCacheRoot moves the cache folder of an earlier version (old) to root. It does nothing when old is not there or
// root already holds something. A move that fails leaves old in place: the caches are only rebuilt.
func MoveCacheRoot(old, root string) (moved bool, err error) {
	if old == "" || old == root {
		return false, nil
	}
	if st, e := os.Stat(old); e != nil || !st.IsDir() {
		return false, nil
	}
	if ents, e := os.ReadDir(root); e == nil {
		if len(ents) > 0 {
			return false, nil
		}
		_ = os.Remove(root) // an empty folder that crsp made earlier
	}
	if err := os.MkdirAll(filepath.Dir(root), 0o750); err != nil {
		return false, err
	}
	if err := os.Rename(old, root); err != nil {
		return false, err
	}
	return true, nil
}

// prepareCacheRoot makes the cache folder ready once: it moves the old folder, makes it, lets Docker Desktop's
// account in and proves it can be written. A failure is a CacheFolderError and is tried again at the next lane.
func (b *Backend) prepareCacheRoot(ctx context.Context) error {
	if b.cacheReady.Load() {
		return nil
	}
	root := b.cfg.CacheRoot
	moved, merr := MoveCacheRoot(b.cfg.CacheRootOld, root)
	if merr != nil {
		b.d.LogLine("cache", "the old cache folder "+b.cfg.CacheRootOld+" was not moved ("+merr.Error()+"); caches start empty")
	}
	if err := os.MkdirAll(root, 0o750); err != nil {
		return &CacheFolderError{Path: root, Reason: err.Error()}
	}
	if b.cfg.CacheGrant != nil && b.d.Cmd != nil {
		user, why := "", NobodySignedIn
		if b.cfg.CacheUser != nil {
			user, why = b.cfg.CacheUser(ctx, b.d.Cmd)
		}
		if user == "" {
			return &CacheFolderError{Path: root, Reason: why}
		}
		for _, c := range b.cfg.CacheGrant(root, user, moved) {
			res, err := b.d.Cmd.Run(ctx, c)
			if err == nil && res.ExitCode != 0 {
				err = fmt.Errorf("%s exited with code %d", c.Name, res.ExitCode)
			}
			if err != nil {
				return &CacheFolderError{Path: root, Reason: "could not set its rights: " + err.Error()}
			}
		}
	}
	probe := filepath.Join(root, ".crsp-write-test")
	if err := os.WriteFile(probe, []byte("ok"), 0o600); err != nil {
		return &CacheFolderError{Path: root, Reason: err.Error()}
	}
	_ = os.Remove(probe)
	b.cacheReady.Store(true)
	return nil
}

// ErrCacheFolder is wrapped by every CacheFolderError, for errors.Is.
var ErrCacheFolder = errors.New("cache folder")

// Is makes errors.Is(err, ErrCacheFolder) true.
func (e *CacheFolderError) Is(target error) bool { return target == ErrCacheFolder }
