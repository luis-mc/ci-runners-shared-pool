package runnercache

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// LaneCapBytes is the most one cache lane keeps (caches R5.43).
const LaneCapBytes int64 = 8 << 30

// laneUntrustedName marks a lane an untrusted job could write. It sits in the
// lane root, which no container mounts, so a job cannot remove it.
const laneUntrustedName = ".untrusted"

// MarkUntrusted records that an untrusted job may write the lane.
func MarkUntrusted(d LaneDirs) error {
	if err := os.MkdirAll(d.Root, 0o755); err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(d.Root, laneUntrustedName), nil, 0o644)
}

// WrittenByUntrusted says whether the lane must be cleared before a trusted
// job uses it. A mark that cannot be read counts as there.
func WrittenByUntrusted(d LaneDirs) bool {
	_, err := os.Lstat(filepath.Join(d.Root, laneUntrustedName))
	return !errors.Is(err, fs.ErrNotExist)
}

// ClearLane empties every folder of the lane and removes the mark. The folders
// stay: a running container mounts them. The mark stays when anything is left.
func ClearLane(d LaneDirs) error {
	for _, dir := range d.Folders() {
		es, err := os.ReadDir(dir)
		if errors.Is(err, fs.ErrNotExist) {
			continue
		}
		if err != nil {
			return err
		}
		for _, e := range es {
			if err := os.RemoveAll(filepath.Join(dir, e.Name())); err != nil {
				return err
			}
		}
	}
	err := os.Remove(filepath.Join(d.Root, laneUntrustedName))
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	return err
}

// TrimLane brings a lane that no container holds under limit: the least
// recently changed top-level entries of its folders go first. The Wine prefix
// goes whole, as half a prefix does not start. Links are never followed, since
// a job wrote what is in the lane. It returns the bytes removed.
func TrimLane(d LaneDirs, limit int64) (int64, error) {
	var es []Entry
	for _, dir := range d.Folders() {
		if dir == d.Wine {
			e, err := sizeNoFollow(dir)
			if err != nil {
				return 0, err
			}
			es = append(es, e)
			continue
		}
		des, err := os.ReadDir(dir)
		if errors.Is(err, fs.ErrNotExist) {
			continue
		}
		if err != nil {
			return 0, err
		}
		for _, de := range des {
			e, err := sizeNoFollow(filepath.Join(dir, de.Name()))
			if err != nil {
				return 0, err
			}
			es = append(es, e)
		}
	}
	left := Total(es)
	var freed int64
	for _, e := range Order(es) {
		if left <= limit {
			break
		}
		if e.Size == 0 {
			continue
		}
		if err := removeEntry(d, e.Path); err != nil {
			return freed, err
		}
		left -= e.Size
		freed += e.Size
	}
	return freed, nil
}

func removeEntry(d LaneDirs, path string) error {
	if path != d.Wine {
		return os.RemoveAll(path)
	}
	es, err := os.ReadDir(path)
	if err != nil {
		return err
	}
	for _, e := range es {
		if err := os.RemoveAll(filepath.Join(path, e.Name())); err != nil {
			return err
		}
	}
	return nil
}

// sizeNoFollow sizes one entry without following links.
func sizeNoFollow(path string) (Entry, error) {
	e := Entry{Path: path, Used: time.Time{}}
	err := filepath.WalkDir(path, func(_ string, de fs.DirEntry, err error) error {
		if err != nil {
			if errors.Is(err, fs.ErrNotExist) {
				return nil
			}
			return err
		}
		fi, err := de.Info()
		if err != nil {
			return nil //nolint:nilerr // gone while walking
		}
		if t := fi.ModTime(); t.After(e.Used) {
			e.Used = t
		}
		if fi.Mode().IsRegular() {
			e.Size += fi.Size()
		}
		return nil
	})
	return e, err
}

// HeldLane is one lane on disk and the name its lock holds ("" when free).
type HeldLane struct {
	LaneDirs
	Holder string
}

// AllLanes lists every lane under cacheRoot with its holder.
func AllLanes(cacheRoot string) []HeldLane {
	roots, err := filepath.Glob(filepath.Join(cacheRoot, "*", "lane-*"))
	if err != nil {
		return nil
	}
	var out []HeldLane
	for _, root := range roots {
		d := LaneDirs{Root: root, Tools: filepath.Join(root, laneTools), Rust: filepath.Join(root, laneRust),
			ToolCache: filepath.Join(root, laneToolCache), Wine: filepath.Join(root, laneWine),
			Browsers: filepath.Join(root, laneBrowsers)}
		b, err := os.ReadFile(filepath.Join(root, laneLockName))
		if err != nil && !errors.Is(err, fs.ErrNotExist) {
			continue // unreadable: treat as held
		}
		out = append(out, HeldLane{LaneDirs: d, Holder: strings.TrimSpace(string(b))})
	}
	return out
}
