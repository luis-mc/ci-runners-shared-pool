package cachedisk

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
)

// Info is one cache disk as the console lists it (caches R5.43).
type Info struct {
	Repo, Lane string
	// Bytes is the size of the disk file on the host; MaxBytes its quota.
	Bytes, MaxBytes int64
	// Running is how many jobs hold the lane now.
	Running  int
	LastUsed time.Time
	Wiping   bool
}

func (m *Manager) totalLocked(ctx context.Context) int64 {
	lanes, _ := m.lanes()
	var total int64
	for _, ln := range lanes {
		if n, err := m.Driver.DiskBytes(ctx, filepath.Join(ln.dir, diskName)); err == nil {
			total += n
		}
	}
	return total
}

// TotalBytes is the size of every cache disk together. It counts against the
// cache budget and, because the disks sit on the VM volume, against the disk
// floor (R5.83).
func (m *Manager) TotalBytes(ctx context.Context) int64 {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.totalLocked(ctx)
}

// List returns every cache disk, sorted by repository and lane.
func (m *Manager) List(ctx context.Context) ([]Info, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	lanes, err := m.lanes()
	if err != nil {
		return nil, err
	}
	var out []Info
	for _, ln := range lanes {
		n, err := m.Driver.DiskBytes(ctx, filepath.Join(ln.dir, diskName))
		if errors.Is(err, hypervvm.ErrNoDisk) {
			continue
		}
		if err != nil {
			return nil, fmt.Errorf("read the size of a cache disk: %w", err)
		}
		l, _ := m.readLock(ln.dir)
		m.prune(ctx, ln.dir, &l)
		out = append(out, Info{Repo: ln.repo, Lane: ln.lane, Bytes: n, MaxBytes: m.quota(),
			Running: l.holders(), LastUsed: l.Used, Wiping: m.wiping[ln.repo+"/"+ln.lane]})
	}
	return out, nil
}

// Wipe deletes the cache disk of a repository lane. A lane with a running VM is
// not pulled from under it: new jobs get no cache from the moment Wipe is
// called, and the wipe waits until the running VMs have given the lane back
// (or ctx ends, and nothing is deleted). It reports whether a disk was there.
func (m *Manager) Wipe(ctx context.Context, repoID, lane string) (bool, error) {
	k := key(repoID, lane)
	dir := m.laneDir(repoID, lane)
	m.mu.Lock()
	if m.wiping == nil {
		m.wiping = map[string]bool{}
	}
	if m.wiping[k] {
		m.mu.Unlock()
		return false, errors.New("the cache is already being wiped")
	}
	m.wiping[k] = true
	m.mu.Unlock()
	defer func() {
		m.mu.Lock()
		delete(m.wiping, k)
		m.mu.Unlock()
	}()
	for {
		m.mu.Lock()
		l, err := m.readLock(dir)
		if err == nil {
			m.prune(ctx, dir, &l)
			if l.holders() == 0 {
				_, derr := m.Driver.DiskBytes(ctx, filepath.Join(dir, diskName))
				had := derr == nil
				err = m.Driver.RemoveDisk(ctx, filepath.Join(dir, diskName))
				if err == nil {
					_ = m.writeLock(dir, l)
					if ents, _ := os.ReadDir(dir); len(ents) == 0 {
						_ = os.Remove(dir)
					}
				}
				m.mu.Unlock()
				return had, err
			}
		}
		if m.changed == nil {
			m.changed = make(chan struct{})
		}
		ch := m.changed
		m.mu.Unlock()
		if err != nil {
			return false, err
		}
		select {
		case <-ch:
		case <-ctx.Done():
			return false, fmt.Errorf("the wipe waited for a running VM: %w", ctx.Err())
		case <-time.After(2 * time.Second):
		}
	}
}
