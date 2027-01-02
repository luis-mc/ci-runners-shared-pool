package agent

import "time"

// wslHold keeps new jobs out while WSL restarts (machines R5.105, CRSP976).
type wslHold struct {
	until time.Time
	// knocked is set when a job asked to start while the hold was on.
	knocked bool
}

// HoldForWSL keeps new jobs out for at most limit. It answers false, and holds
// nothing, while a job runs: the check and the hold are one step (R5.32).
func (g *Gate) HoldForWSL(limit time.Duration) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	if len(g.running) > 0 {
		return false
	}
	g.wsl = wslHold{until: g.clock().Add(limit)}
	return true
}

// ReleaseWSL ends the hold.
func (g *Gate) ReleaseWSL() {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.wsl = wslHold{}
}

// WSLKnocked reports whether a job asked to start since HoldForWSL.
func (g *Gate) WSLKnocked() bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.wsl.knocked
}

func (g *Gate) wslHoldsLocked() bool {
	if g.wsl.until.IsZero() || g.clock().After(g.wsl.until) {
		return false
	}
	g.wsl.knocked = true
	return true
}
