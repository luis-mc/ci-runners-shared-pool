// Package image keeps the golden disks Windows job VMs start from (runners
// R5.160, CRSP899). A new image is built aside and switched in for new jobs in
// one step; a disk that a running VM still has as its parent is never deleted;
// an image past its age is reported so the doctor can say so.
package image

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
)

const (
	goldenPrefix = "golden-"
	goldenSuffix = ".vhdx"
	pointerName  = "current.json"
	// DefaultMaxAge is how old an image may be before it is reported as expired (30 days).
	DefaultMaxAge = 30 * 24 * time.Hour
	// DefaultKeep is how many newest images expiry keeps besides the current one and the ones in use.
	DefaultKeep = 1
)

// ErrNoImage means no image was ever switched in on this machine.
var ErrNoImage = errors.New("no Windows VM image is installed on this machine")

// Manager owns the image folder.
type Manager struct {
	Driver hypervvm.Driver
	// Dir holds the golden disks and the pointer to the current one.
	Dir string
	// MaxAge is the age past which the current image is expired; 0 is DefaultMaxAge.
	MaxAge time.Duration
	// Keep is how many older images stay besides the current and those in use; 0 is DefaultKeep, negative keeps none.
	Keep int
	Now  func() time.Time

	mu    sync.Mutex
	users map[string]map[string]bool // golden path -> job ids that start from it
	build bool                       // a build is running
}

type pointer struct {
	Current string    `json:"current"`
	Since   time.Time `json:"since"`
}

func (m *Manager) now() time.Time {
	if m.Now != nil {
		return m.Now()
	}
	return time.Now()
}

func (m *Manager) readPointer() (pointer, error) {
	var p pointer
	b, err := os.ReadFile(filepath.Join(m.Dir, pointerName))
	if errors.Is(err, os.ErrNotExist) {
		return p, ErrNoImage
	}
	if err != nil {
		return p, err
	}
	if err := json.Unmarshal(b, &p); err != nil || p.Current == "" {
		return pointer{}, fmt.Errorf("the image pointer is damaged: %w", ErrNoImage)
	}
	return p, nil
}

func (m *Manager) writePointer(p pointer) error {
	b, _ := json.Marshal(p)
	tmp := filepath.Join(m.Dir, pointerName+".tmp")
	if err := os.WriteFile(tmp, b, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, filepath.Join(m.Dir, pointerName))
}

// Lease gives a starting job the current image and holds it until release, so
// expiry never deletes the parent of a running VM. It is the Backend.ImageLease.
func (m *Manager) Lease(ctx context.Context, jobID string) (string, func(), error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	p, err := m.readPointer()
	if err != nil {
		return "", nil, err
	}
	path := filepath.Join(m.Dir, p.Current)
	if _, err := m.Driver.DiskBytes(ctx, path); err != nil {
		return "", nil, fmt.Errorf("the current Windows VM image is missing: %w", err)
	}
	if m.users == nil {
		m.users = map[string]map[string]bool{}
	}
	if m.users[path] == nil {
		m.users[path] = map[string]bool{}
	}
	m.users[path][jobID] = true
	var once sync.Once
	return path, func() {
		once.Do(func() {
			m.mu.Lock()
			defer m.mu.Unlock()
			delete(m.users[path], jobID)
			if len(m.users[path]) == 0 {
				delete(m.users, path)
			}
		})
	}, nil
}

// Refresh builds a new image aside and switches new jobs to it. build writes
// the disk at the path it is given; while it runs nothing changes for jobs. A
// build that fails leaves the current image and deletes the partial disk. Only
// one build runs at a time. It returns the file name of the new image.
func (m *Manager) Refresh(ctx context.Context, build func(ctx context.Context, path string) error) (string, error) {
	m.mu.Lock()
	if m.build {
		m.mu.Unlock()
		return "", errors.New("an image is already being built")
	}
	m.build = true
	m.mu.Unlock()
	defer func() { m.mu.Lock(); m.build = false; m.mu.Unlock() }()

	if err := os.MkdirAll(m.Dir, 0o755); err != nil {
		return "", err
	}
	name := goldenPrefix + m.now().UTC().Format("20060102T150405Z") + goldenSuffix
	aside := filepath.Join(m.Dir, "building-"+name)
	final := filepath.Join(m.Dir, name)
	if err := build(ctx, aside); err != nil {
		_ = m.Driver.RemoveDisk(context.WithoutCancel(ctx), aside)
		return "", fmt.Errorf("build the image: %w", err)
	}
	if _, err := m.Driver.DiskBytes(ctx, aside); err != nil {
		return "", fmt.Errorf("the build made no disk: %w", err)
	}
	// The disk is read-only from here: it is the parent of every job disk.
	if err := os.Rename(aside, final); err != nil {
		_ = m.Driver.RemoveDisk(context.WithoutCancel(ctx), aside)
		return "", fmt.Errorf("move the new image into place: %w", err)
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if err := m.writePointer(pointer{Current: name, Since: m.now()}); err != nil {
		return "", fmt.Errorf("switch to the new image: %w", err)
	}
	return name, nil
}

// Info is one image on disk.
type Info struct {
	Name    string
	Path    string
	Built   time.Time
	Current bool
	// InUse is how many running jobs start from it.
	InUse int
}

// List returns the images, newest first.
func (m *Manager) List(ctx context.Context) ([]Info, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.listLocked(ctx)
}

func (m *Manager) listLocked(ctx context.Context) ([]Info, error) {
	p, _ := m.readPointer()
	ents, err := os.ReadDir(m.Dir)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var out []Info
	for _, e := range ents {
		n := e.Name()
		if !strings.HasPrefix(n, goldenPrefix) || !strings.HasSuffix(n, goldenSuffix) {
			continue
		}
		ts, err := time.Parse("20060102T150405Z", strings.TrimSuffix(strings.TrimPrefix(n, goldenPrefix), goldenSuffix))
		if err != nil {
			continue
		}
		path := filepath.Join(m.Dir, n)
		out = append(out, Info{Name: n, Path: path, Built: ts, Current: n == p.Current, InUse: len(m.users[path])})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Built.After(out[j].Built) })
	return out, nil
}

// Expire deletes the images nobody needs: not the current one, not one a
// running VM has as its parent, and not the newest Keep older ones. It returns
// the names it deleted. A build in progress is never touched (it is not listed).
func (m *Manager) Expire(ctx context.Context) ([]string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	all, err := m.listLocked(ctx)
	if err != nil {
		return nil, err
	}
	keep := m.Keep
	if keep == 0 {
		keep = DefaultKeep
	}
	var gone []string
	older := 0
	for _, im := range all {
		switch {
		case im.Current || im.InUse > 0:
			continue
		case older < keep:
			older++
			continue
		}
		if err := m.Driver.RemoveDisk(ctx, im.Path); err != nil {
			return gone, fmt.Errorf("delete the image %s: %w", im.Name, err)
		}
		gone = append(gone, im.Name)
	}
	return gone, nil
}

// Status is what the doctor says about the image.
type Status struct {
	Present bool
	Name    string
	Built   time.Time
	Age     time.Duration
	// Expired is true when the current image is older than MaxAge: new jobs still
	// run on it, but it wants a refresh.
	Expired bool
}

// Status reads the current image.
func (m *Manager) Status(ctx context.Context) Status {
	m.mu.Lock()
	defer m.mu.Unlock()
	all, _ := m.listLocked(ctx)
	max := m.MaxAge
	if max <= 0 {
		max = DefaultMaxAge
	}
	for _, im := range all {
		if im.Current {
			age := m.now().Sub(im.Built)
			return Status{Present: true, Name: im.Name, Built: im.Built, Age: age, Expired: age > max}
		}
	}
	return Status{}
}

// Recover deletes the disks of builds a crash left aside. Run it at start.
func (m *Manager) Recover(ctx context.Context) {
	m.mu.Lock()
	defer m.mu.Unlock()
	ents, _ := os.ReadDir(m.Dir)
	for _, e := range ents {
		if strings.HasPrefix(e.Name(), "building-") {
			_ = m.Driver.RemoveDisk(ctx, filepath.Join(m.Dir, e.Name()))
		}
	}
}
