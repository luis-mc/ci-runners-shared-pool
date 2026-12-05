package repos

import (
	"context"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poollayers"
)

// layerStatusFor is how long a layer state read from the machines is shown as it is on a list row; an older one is
// still shown while a new read runs beside the list (CRSP657).
const layerStatusFor = 30 * time.Second

// layerStatusTimeout bounds one background read of a layer's state from the machines' agents.
var layerStatusTimeout = 5 * time.Minute

// layerStates keeps the last layer state read from the machines, per layer and set of machines. The repository list
// reads only this: asking the agents (minutes when one does not answer) never holds a list (CRSP657).
type layerStates struct {
	mu      sync.Mutex
	known   map[string]layerStateEntry
	reading map[string]bool
}

type layerStateEntry struct {
	at time.Time
	st poollayers.Status
}

func layerStateKey(layer string, machineIDs []string) string {
	return layer + "|" + strings.Join(machineIDs, ",")
}

// remember keeps a state read from the machines.
func (c *layerStates) remember(key string, st poollayers.Status, at time.Time) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.known == nil {
		c.known = map[string]layerStateEntry{}
	}
	c.known[key] = layerStateEntry{at: at, st: st}
}

// cachedLayerStatus returns the last state of a layer read from the machines, at once, and starts one read beside
// the caller when there is none yet or it is older than layerStatusFor. ok is false while nothing was read yet.
func (s *Service) cachedLayerStatus(ctx context.Context, a poollayers.Adder, layer string, machineIDs []string) (poollayers.Status, bool) {
	key := layerStateKey(layer, machineIDs)
	now := s.cfg.Now()
	c := &s.layerSt
	c.mu.Lock()
	e, ok := c.known[key]
	start := (!ok || now.Sub(e.at) >= layerStatusFor) && !c.reading[key]
	if start {
		if c.reading == nil {
			c.reading = map[string]bool{}
		}
		c.reading[key] = true
	}
	c.mu.Unlock()
	if start {
		ids := append([]string(nil), machineIDs...)
		go func() {
			bg, cancel := context.WithTimeout(context.WithoutCancel(ctx), layerStatusTimeout)
			defer cancel()
			got, err := a.Status(bg, layer, ids)
			if err == nil {
				c.remember(key, got, s.cfg.Now())
			}
			c.mu.Lock()
			delete(c.reading, key)
			c.mu.Unlock()
		}()
	}
	return e.st, ok
}
