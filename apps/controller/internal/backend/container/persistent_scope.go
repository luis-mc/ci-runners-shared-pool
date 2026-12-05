package container

import (
	"context"
	"fmt"
	"strconv"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// The owner of the pool volumes and the state of the runner folders in them
// (CRSP635, runners R5.198 to R5.201). A new runner never walks the folders of
// the other runners, and a damaged folder of one runner never fails another.

// asideReason is the plain reason the controller shows and keeps.
const asideReason = "its files were damaged and were set aside"

// wrongVolumeOwners returns the owners of /state and /deps that are not uid, as
// read in the running pool. It is the cheap look both a repair and the heal loop
// start from: one stat, no walk.
func (b *Backend) wrongVolumeOwners(ctx context.Context, uid int) ([]string, error) {
	res, err := b.run(ctx, "exec", PersistentPool, "stat", "-c", "%u", StateDir, DepsDir)
	if err != nil {
		return nil, err
	}
	if res.ExitCode != 0 {
		return nil, fmt.Errorf("stat the pool volumes: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	var wrong []string
	for _, o := range strings.Fields(res.Stdout) {
		if o != strconv.Itoa(uid) {
			wrong = append(wrong, o)
		}
	}
	return wrong, nil
}

// runnerFolderWrong tells whether one runner's own folders exist with an owner
// other than uid. A folder that is not there counts for nothing.
func (b *Backend) runnerFolderWrong(ctx context.Context, uid int, name string) bool {
	res, err := b.run(ctx, "exec", PersistentPool, "stat", "-c", "%u", StateDir+"/"+name, DepsDir+"/"+name)
	if err != nil {
		return false
	}
	for _, o := range strings.Fields(res.Stdout) { // a missing folder is on stderr; the others still print
		if o != strconv.Itoa(uid) {
			return true
		}
	}
	return false
}

// setAside looks for damaged files in one runner's folders and moves an idle or
// stopped runner's folders into .damaged (check-runner.sh). ok is true when the
// runner was set aside. A busy runner is left alone and tried on the next pass.
func (b *Backend) setAside(ctx context.Context, name string) (backend.SetAside, bool, error) {
	if !safeName.MatchString(name) {
		return backend.SetAside{}, false, nil
	}
	res, err := b.run(ctx, "exec", PersistentPool, "sh", StateDir+"/bin/check-runner.sh", name)
	if err != nil {
		return backend.SetAside{}, false, err
	}
	if res.ExitCode != 0 {
		return backend.SetAside{}, false, fmt.Errorf("check runner %s: %s", name, b.redact(strings.TrimSpace(res.Stderr)))
	}
	for _, ln := range strings.Split(strings.ReplaceAll(res.Stdout, "\r\n", "\n"), "\n") {
		f := strings.SplitN(strings.TrimSpace(ln), "|", 4)
		if len(f) < 3 || f[0] != "DAMAGED" || f[1] != name {
			continue
		}
		if len(f) < 4 || f[3] == "" {
			b.log("set aside", "runner "+name+" has damaged files and has a job; it is looked at again later")
			return backend.SetAside{}, false, nil
		}
		b.log("set aside", "runner "+name+": "+asideReason+" ("+b.redact(f[2])+"), now in "+f[3])
		return backend.SetAside{Name: name, Reason: asideReason, Path: f[3]}, true, nil
	}
	return backend.SetAside{}, false, nil
}

// SetAsidePersistent checks one runner's folders and sets a damaged one aside,
// when the runner is idle or stopped. reason is empty when nothing was set aside.
// The controller re-registers a runner that was set aside with a fresh folder
// (runners R5.152).
func (b *Backend) SetAsidePersistent(ctx context.Context, name string) (reason string, err error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	a, ok, err := b.setAside(ctx, name)
	if err != nil || !ok {
		return "", err
	}
	return a.Reason, nil
}

// setAsideFailed looks at each runner folder the owner step could not give
// away. A folder that is damaged is set aside; one that failed for another
// reason stays, and is only logged.
func (b *Backend) setAsideFailed(ctx context.Context, failed []ownFailure) []backend.SetAside {
	var res []backend.SetAside
	for _, f := range failed {
		a, ok, err := b.setAside(ctx, f.Name)
		if err != nil {
			b.log("set aside", "runner "+f.Name+": "+b.redact(err.Error()))
			continue
		}
		if ok {
			res = append(res, a)
		}
	}
	return res
}

// PersistentFolders lists the runner folders in the pool's state volume: what a
// new runner name must not collide with. Folders that are not runners (the
// scripts, the entry files, the set-aside folder) are left out. A pool that is
// not there has none.
func (b *Backend) PersistentFolders(ctx context.Context) ([]string, error) {
	res, err := b.run(ctx, "exec", PersistentPool, "ls", "-A", StateDir)
	if err != nil {
		return nil, err
	}
	if res.ExitCode != 0 {
		if noSuchContainer(res.Stderr) || strings.Contains(strings.ToLower(res.Stderr), "is not running") {
			return nil, nil
		}
		return nil, fmt.Errorf("persistent folders: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	var out []string
	for _, n := range strings.Fields(res.Stdout) {
		switch {
		case strings.HasPrefix(n, "."), n == "bin", n == "runners.d", n == "busy":
		case safeName.MatchString(n):
			out = append(out, n)
		}
	}
	return out, nil
}
