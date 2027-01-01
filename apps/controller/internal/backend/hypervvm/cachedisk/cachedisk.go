// Package cachedisk keeps the per-repository cache disks of Windows job VMs
// (caches R5.43, runners R5.162; CRSP895, CRSP896, CRSP897).
//
// A repository has one cache disk per lane. A job whose code the repository
// trusts writes the lane disk itself, alone: no other job holds the lane while
// it runs. Every other job reads the disk through a throwaway differencing
// layer, so what it writes vanishes with the VM and the disk never changes
// under a layer (the parent of a layer must not change while the layer exists).
// A job whose trust is unknown is not trusted. A cache that cannot be had is a
// cache miss: the job runs without it and never fails for it.
//
// Locks live in a file next to each disk so a crashed agent can be recovered:
// a holder that no longer runs is dropped at the next start.
package cachedisk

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
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cachetrust"
)

// DefaultLane is the lane every job of a repository uses until lanes are named.
const DefaultLane = "default"

// DefaultQuotaBytes is the largest size one cache disk may grow to (caches
// R5.43): 20 GiB. The disk is made with this as its maximum, so the quota is
// kept by the disk itself and not by a check after the fact.
const DefaultQuotaBytes int64 = 20 << 30

const (
	diskName    = "cache.vhdx"
	lockName    = "lock.json"
	layerSuffix = ".crsp-cache-layer.vhdx"
)

// Manager owns the cache disks of one agent.
type Manager struct {
	Driver hypervvm.Driver
	// Root holds one folder per repository and lane.
	Root string
	// QuotaBytes is the maximum size of one cache disk; 0 is DefaultQuotaBytes.
	QuotaBytes int64
	// BudgetBytes is the most all cache disks may hold together; 0 is no budget.
	// A lane that would start past it is not made (a cache miss).
	BudgetBytes int64
	// Alive says whether the job with this id still runs. Nil counts every holder
	// as dead, which is right only for Recover at start.
	Alive func(ctx context.Context, jobID string) bool
	// Now is the clock; nil is time.Now.
	Now func() time.Time
	// Log gets one line for each thing a person may want to know.
	Log func(level, msg string)

	mu      sync.Mutex
	wiping  map[string]bool // lane key -> a wipe waits for its holders
	changed chan struct{}   // closed and replaced whenever a holder leaves
}

// Compile-time check: the manager is the leaser of the backend.
var _ hypervvm.CacheLeaser = (*Manager)(nil)

type lock struct {
	Writer  string    `json:"writer,omitempty"`
	Readers []string  `json:"readers,omitempty"`
	Layers  []string  `json:"layers,omitempty"`
	Used    time.Time `json:"used,omitempty"`
}

func (l *lock) holders() int {
	n := len(l.Readers)
	if l.Writer != "" {
		n++
	}
	return n
}

func (m *Manager) now() time.Time {
	if m.Now != nil {
		return m.Now()
	}
	return time.Now()
}

func (m *Manager) quota() int64 {
	if m.QuotaBytes > 0 {
		return m.QuotaBytes
	}
	return DefaultQuotaBytes
}

func (m *Manager) log(level, msg string) {
	if m.Log != nil {
		m.Log(level, msg)
	}
}

// safe turns an id into a folder name that cannot leave Root.
func safe(s string) string {
	var b strings.Builder
	for _, r := range s {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9', r == '-', r == '_':
			b.WriteRune(r)
		default:
			b.WriteByte('_')
		}
	}
	if b.Len() == 0 {
		return "_"
	}
	return b.String()
}

func (m *Manager) laneDir(repo, lane string) string {
	return filepath.Join(m.Root, safe(repo), safe(lane))
}

func key(repo, lane string) string { return safe(repo) + "/" + safe(lane) }

func (m *Manager) readLock(dir string) (lock, error) {
	var l lock
	b, err := os.ReadFile(filepath.Join(dir, lockName))
	if errors.Is(err, os.ErrNotExist) {
		return l, nil
	}
	if err != nil {
		return l, err
	}
	if err := json.Unmarshal(b, &l); err != nil {
		// A lock that cannot be read holds no one: it is dropped, and a holder
		// that is still alive is found out by the layers and disks on disk.
		m.log("warn", "a cache lock file was damaged and is dropped: "+dir)
		return lock{}, nil
	}
	return l, nil
}

func (m *Manager) writeLock(dir string, l lock) error {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	b, _ := json.Marshal(l)
	tmp := filepath.Join(dir, lockName+".tmp")
	if err := os.WriteFile(tmp, b, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, filepath.Join(dir, lockName))
}

func (m *Manager) notify() {
	if m.changed != nil {
		close(m.changed)
	}
	m.changed = make(chan struct{})
}

// prune drops the holders of a lane that no longer run and deletes their layers
// (crash recovery). Callers hold m.mu.
func (m *Manager) prune(ctx context.Context, dir string, l *lock) {
	if m.Alive == nil {
		return
	}
	dead := func(id string) bool { return !m.Alive(ctx, id) }
	if l.Writer != "" && dead(l.Writer) {
		m.log("info", "a cache writer that no longer runs is dropped: "+l.Writer)
		l.Writer = ""
	}
	var keep []string
	for _, r := range l.Readers {
		if dead(r) {
			continue
		}
		keep = append(keep, r)
	}
	l.Readers = keep
	var layers []string
	for _, p := range l.Layers {
		if m.layerOwnerAlive(ctx, p, l) {
			layers = append(layers, p)
			continue
		}
		_ = m.Driver.RemoveDisk(ctx, p)
	}
	l.Layers = layers
}

func (m *Manager) layerOwnerAlive(_ context.Context, path string, l *lock) bool {
	base := strings.TrimSuffix(filepath.Base(path), layerSuffix)
	for _, r := range l.Readers {
		if safe(r) == base {
			return true
		}
	}
	return false
}

// Lease implements hypervvm.CacheLeaser for the default lane.
func (m *Manager) Lease(ctx context.Context, repoID, jobID, trust string) (*hypervvm.CacheAttach, func(), error) {
	return m.LeaseLane(ctx, repoID, DefaultLane, jobID, cachetrust.Parse(trust))
}

func none() func() { return func() {} }

// LeaseLane gives the job a lane of the repository. It returns a nil disk and
// no error when the job must run with no cache (a miss); the reason is logged.
func (m *Manager) LeaseLane(ctx context.Context, repoID, lane, jobID string, trust cachetrust.Trust) (*hypervvm.CacheAttach, func(), error) {
	if repoID == "" || jobID == "" {
		return nil, none(), nil
	}
	k := key(repoID, lane)
	dir := m.laneDir(repoID, lane)
	disk := filepath.Join(dir, diskName)

	m.mu.Lock()
	defer m.mu.Unlock()
	if m.wiping[k] {
		m.log("info", "the cache of "+repoID+" is being wiped; this job runs with none")
		return nil, none(), nil
	}
	l, err := m.readLock(dir)
	if err != nil {
		return nil, none(), fmt.Errorf("read the cache lock: %w", err)
	}
	m.prune(ctx, dir, &l)

	size, derr := m.Driver.DiskBytes(ctx, disk)
	exists := derr == nil
	if derr != nil && !errors.Is(derr, hypervvm.ErrNoDisk) {
		// A disk that cannot be read is damaged: it is thrown away when nobody
		// holds it, and the job has no cache this time.
		if l.holders() == 0 {
			m.log("warn", "a cache disk could not be read and is deleted: "+derr.Error())
			_ = m.Driver.RemoveDisk(ctx, disk)
			_ = m.writeLock(dir, l)
		}
		return nil, none(), nil
	}

	if trust.MayWrite() {
		if l.holders() > 0 {
			m.log("info", "the cache of "+repoID+" is in use; this job runs with none")
			_ = m.writeLock(dir, l)
			return nil, none(), nil
		}
		if exists && size >= m.quota() {
			// A full disk is deleted and made again: a cache miss, never a failed job.
			m.log("info", "the cache of "+repoID+" is full and is made again")
			if err := m.Driver.RemoveDisk(ctx, disk); err != nil {
				return nil, none(), fmt.Errorf("delete a full cache disk: %w", err)
			}
			exists = false
		}
		if !exists {
			if why := m.budgetWhy(ctx); why != "" {
				m.log("info", "no cache disk is made for "+repoID+": "+why)
				return nil, none(), nil
			}
			if err := os.MkdirAll(dir, 0o755); err != nil {
				return nil, none(), err
			}
			if err := m.Driver.NewDisk(ctx, disk, m.quota()); err != nil {
				return nil, none(), fmt.Errorf("make the cache disk: %w", err)
			}
		}
		l.Writer, l.Used = jobID, m.now()
		if err := m.writeLock(dir, l); err != nil {
			return nil, none(), err
		}
		return &hypervvm.CacheAttach{Path: disk}, m.releaser(repoID, lane, jobID, ""), nil
	}

	// Not trusted: read through a layer that vanishes. Nothing to read, nothing to give.
	if !exists || l.Writer != "" {
		if l.Writer != "" {
			m.log("info", "the cache of "+repoID+" is being written; this job runs with none")
		}
		_ = m.writeLock(dir, l)
		return nil, none(), nil
	}
	layer := filepath.Join(dir, safe(jobID)+layerSuffix)
	if err := m.Driver.NewDiff(ctx, disk, layer); err != nil {
		return nil, none(), fmt.Errorf("make the cache layer: %w", err)
	}
	l.Readers = append(l.Readers, jobID)
	l.Layers = append(l.Layers, layer)
	l.Used = m.now()
	if err := m.writeLock(dir, l); err != nil {
		_ = m.Driver.RemoveDisk(ctx, layer)
		return nil, none(), err
	}
	return &hypervvm.CacheAttach{Path: layer, Layer: true}, m.releaser(repoID, lane, jobID, layer), nil
}

// releaser gives the lane back; it is safe to call twice. The layer is deleted
// here too, although Instance.Close deletes it: the lock must not name a
// layer that is gone.
func (m *Manager) releaser(repoID, lane, jobID, layer string) func() {
	var once sync.Once
	return func() {
		once.Do(func() {
			ctx := context.Background()
			dir := m.laneDir(repoID, lane)
			m.mu.Lock()
			defer m.mu.Unlock()
			if layer != "" {
				_ = m.Driver.RemoveDisk(ctx, layer)
			}
			l, err := m.readLock(dir)
			if err != nil {
				m.log("warn", "give a cache lane back: "+err.Error())
				return
			}
			if l.Writer == jobID {
				l.Writer = ""
			}
			l.Readers = without(l.Readers, jobID)
			l.Layers = without(l.Layers, layer)
			l.Used = m.now()
			if err := m.writeLock(dir, l); err != nil {
				m.log("warn", "give a cache lane back: "+err.Error())
			}
			m.notify()
		})
	}
}

func without(xs []string, x string) []string {
	var out []string
	for _, v := range xs {
		if v != x {
			out = append(out, v)
		}
	}
	return out
}

// Recover is called once when the agent starts: every holder of every lane is
// dead then, so all locks are cleared and every layer is deleted (CRSP895).
func (m *Manager) Recover(ctx context.Context) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	lanes, err := m.lanes()
	if err != nil {
		return err
	}
	for _, ln := range lanes {
		l, _ := m.readLock(ln.dir)
		alive := m.Alive
		m.Alive = func(context.Context, string) bool { return false }
		m.prune(ctx, ln.dir, &l)
		m.Alive = alive
		// Layers a lock did not name (the lock write itself was lost) are found by name.
		ents, _ := os.ReadDir(ln.dir)
		for _, e := range ents {
			if strings.HasSuffix(e.Name(), layerSuffix) {
				_ = m.Driver.RemoveDisk(ctx, filepath.Join(ln.dir, e.Name()))
			}
		}
		l.Layers = nil
		if err := m.writeLock(ln.dir, l); err != nil {
			return err
		}
	}
	m.notify()
	return nil
}

type laneRef struct{ repo, lane, dir string }

// lanes lists the lane folders under Root. Callers hold m.mu.
func (m *Manager) lanes() ([]laneRef, error) {
	var out []laneRef
	repos, err := os.ReadDir(m.Root)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	for _, r := range repos {
		if !r.IsDir() {
			continue
		}
		ls, err := os.ReadDir(filepath.Join(m.Root, r.Name()))
		if err != nil {
			continue
		}
		for _, l := range ls {
			if l.IsDir() {
				out = append(out, laneRef{r.Name(), l.Name(), filepath.Join(m.Root, r.Name(), l.Name())})
			}
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].dir < out[j].dir })
	return out, nil
}

// budgetWhy is empty while a new disk fits the budget. Callers hold m.mu.
func (m *Manager) budgetWhy(ctx context.Context) string {
	if m.BudgetBytes <= 0 {
		return ""
	}
	total := m.totalLocked(ctx)
	if total+m.quota() > m.BudgetBytes {
		return fmt.Sprintf("the cache disks hold %d MB of the %d MB budget", total>>20, m.BudgetBytes>>20)
	}
	return ""
}
