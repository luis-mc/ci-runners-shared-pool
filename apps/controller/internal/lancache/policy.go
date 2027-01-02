package lancache

import (
	"errors"
	"sort"
	"strings"
	"time"
)

// The eviction order of the cache service (CRSP971). Over the cap, entries go
// until the store is at 90% of it: first those unused for 7 days, then the
// least recently used, taken from a repository that holds more than half the
// cap while another one also has entries.
const (
	idleAge    = 7 * 24 * time.Hour
	lowWater   = 0.9
	repoShare  = 0.5
	diskMargin = 5 << 30
)

// DefaultDiskFloor is the free disk below which the service stops all saves.
const DefaultDiskFloor int64 = 10 << 30

// ErrDiskLow is returned for a save while the disk is under the floor.
var ErrDiskLow = errors.New("the disk is almost full: nothing is saved")

// DiskRule says how much disk the service leaves free.
type DiskRule struct {
	// Floor is the free space under which nothing is saved; within 5 GiB of it
	// the store shrinks to half its cap.
	Floor int64
	// Free reads the free bytes of the store's disk.
	Free func() (int64, error)
}

// capFor is the cap that holds now and whether saves are open. A disk that
// cannot be read does not close the cache.
func (r DiskRule) capFor(capBytes int64) (int64, bool) {
	if r.Free == nil {
		return capBytes, true
	}
	free, err := r.Free()
	if err != nil {
		return capBytes, true
	}
	switch {
	case free < r.Floor:
		return capBytes / 2, false
	case free < r.Floor+diskMargin:
		return capBytes / 2, true
	}
	return capBytes, true
}

// scopeOf is the repository part of an index name.
func scopeOf(name string) string {
	parts := strings.SplitN(name, "/", 3)
	if len(parts) < 3 {
		return ""
	}
	return parts[1]
}

// evictPlanned drops entries in the service's order until the store holds at
// most capNow*lowWater, never keep. It does nothing under capNow.
func (s *Store) evictPlanned(keep string, capNow int64) {
	total := s.sizeLocked()
	if total <= capNow {
		return
	}
	refs := map[string]int{}
	perScope := map[string]int64{}
	var names []string
	for n, e := range s.index {
		refs[e.Digest]++
		perScope[scopeOf(n)] += e.Size
		if n != keep {
			names = append(names, n)
		}
	}
	old := s.now().Add(-idleAge)
	sort.Slice(names, func(i, j int) bool {
		a, b := s.index[names[i]], s.index[names[j]]
		if a.Used.Equal(b.Used) {
			return names[i] < names[j]
		}
		return a.Used.Before(b.Used)
	})
	target := int64(float64(capNow) * lowWater)
	limit := int64(float64(capNow) * repoShare)
	for total > target && len(names) > 0 {
		at := 0
		if s.index[names[0]].Used.After(old) {
			at = max(0, firstOfBigScope(names, perScope, limit))
		}
		n := names[at]
		names = append(names[:at], names[at+1:]...)
		e := s.index[n]
		delete(s.index, n)
		perScope[scopeOf(n)] -= e.Size
		if perScope[scopeOf(n)] <= 0 {
			delete(perScope, scopeOf(n))
		}
		refs[e.Digest]--
		if refs[e.Digest] == 0 {
			total -= e.Size
			s.removeBlob(e.Digest)
		}
	}
}

// firstOfBigScope is the oldest entry of a repository over limit, when more
// than one repository holds entries; -1 when there is none.
func firstOfBigScope(names []string, perScope map[string]int64, limit int64) int {
	if len(perScope) < 2 {
		return -1
	}
	for i, n := range names {
		if perScope[scopeOf(n)] > limit {
			return i
		}
	}
	return -1
}

// UsePolicy turns on the service's eviction order and disk rule.
func (s *Store) UsePolicy(r DiskRule) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.policy = &r
}

// Maintain writes the reads noted since the last save, drops idle entries and
// shrinks the store when the disk is low. The service runs it on a timer.
func (s *Store) Maintain() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.policy != nil {
		old := s.now().Add(-idleAge)
		capNow, _ := s.policy.capFor(s.cap)
		// Under pressure the order above applies; idle entries go first anyway.
		if s.sizeLocked() > int64(float64(capNow)*lowWater) {
			for n, e := range s.index {
				if e.Used.Before(old) {
					delete(s.index, n)
					if !s.heldLocked(e.Digest) {
						s.removeBlob(e.Digest)
					}
					s.dirty = true
				}
			}
		}
		if s.sizeLocked() > capNow {
			s.evictPlanned("", capNow)
			s.dirty = true
		}
	}
	if !s.dirty {
		return nil
	}
	return s.saveLocked()
}

func (s *Store) heldLocked(digest string) bool {
	for _, e := range s.index {
		if e.Digest == digest {
			return true
		}
	}
	return false
}
