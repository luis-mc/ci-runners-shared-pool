package netscan

import (
	"sort"
	"sync"
)

// MemoryStore keeps the permission and the ignored machines in memory. The controller wires a durable Store; this one
// is the default and the test store.
type MemoryStore struct {
	mu      sync.Mutex
	enabled bool
	ignored map[string]Found
}

// NewMemoryStore returns a store with scanning off and nothing ignored.
func NewMemoryStore() *MemoryStore { return &MemoryStore{ignored: map[string]Found{}} }

// Enabled implements Store.
func (m *MemoryStore) Enabled() bool { m.mu.Lock(); defer m.mu.Unlock(); return m.enabled }

// SetEnabled implements Store.
func (m *MemoryStore) SetEnabled(on bool) { m.mu.Lock(); m.enabled = on; m.mu.Unlock() }

// Ignored implements Store, in the order of id.
func (m *MemoryStore) Ignored() []Found {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := make([]Found, 0, len(m.ignored))
	for _, f := range m.ignored {
		out = append(out, f)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID < out[j].ID })
	return out
}

// Ignore implements Store.
func (m *MemoryStore) Ignore(f Found) { m.mu.Lock(); m.ignored[f.ID] = f; m.mu.Unlock() }

// Unignore implements Store.
func (m *MemoryStore) Unignore(id string) { m.mu.Lock(); delete(m.ignored, id); m.mu.Unlock() }
