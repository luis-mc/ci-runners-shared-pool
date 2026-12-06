package joblog

import (
	"container/list"
	"sync"
	"time"
)

type cacheKey struct {
	JobID   int64
	Attempt int
}

type cacheEntry struct {
	key     cacheKey
	steps   []Step
	lines   [][]Line
	over    bool
	size    int64
	expires time.Time
}

// cache keeps parsed logs of finished jobs per job and attempt. It holds at most maxBytes of line text and
// drops an entry after ttl; the oldest used entry goes first. It is safe for concurrent use.
type cache struct {
	mu       sync.Mutex
	maxBytes int64
	ttl      time.Duration
	now      func() time.Time
	used     int64
	order    *list.List // front = most recently used
	items    map[cacheKey]*list.Element
}

func newCache(maxBytes int64, ttl time.Duration, now func() time.Time) *cache {
	return &cache{maxBytes: maxBytes, ttl: ttl, now: now, order: list.New(), items: map[cacheKey]*list.Element{}}
}

func (c *cache) get(k cacheKey) (*cacheEntry, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	el, ok := c.items[k]
	if !ok {
		return nil, false
	}
	e := el.Value.(*cacheEntry)
	if !c.now().Before(e.expires) {
		c.remove(el)
		return nil, false
	}
	c.order.MoveToFront(el)
	return e, true
}

// put stores an entry. An entry bigger than the whole cache is not kept.
func (c *cache) put(e *cacheEntry) {
	for _, st := range e.lines {
		for _, l := range st {
			e.size += int64(len(l.Text)) + 48
		}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if el, ok := c.items[e.key]; ok {
		c.remove(el)
	}
	if e.size > c.maxBytes {
		return
	}
	e.expires = c.now().Add(c.ttl)
	c.items[e.key] = c.order.PushFront(e)
	c.used += e.size
	for c.used > c.maxBytes {
		c.remove(c.order.Back())
	}
}

func (c *cache) remove(el *list.Element) {
	e := el.Value.(*cacheEntry)
	c.order.Remove(el)
	delete(c.items, e.key)
	c.used -= e.size
}

func (c *cache) len() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return len(c.items)
}
