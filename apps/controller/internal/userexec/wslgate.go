package userexec

import (
	"sync"
	"time"
)

// WSLFix is the one plain fix the console shows next to it (OPS147). crsp never does it by itself.
const WSLFix = "Restart the WSL service."

// WaitingText is what the console says while WSL does not answer (CRSP857, OPS147).
const WaitingText = "WSL is not answering. " + WSLFix + " crsp waits and restarts nothing by itself."

// Back-off after a wsl.exe that did not answer: BackoffStart, doubled each time, up to BackoffMax.
var (
	BackoffStart = 30 * time.Second
	BackoffMax   = 10 * time.Minute
	// Now is the clock; tests replace it.
	Now = time.Now
)

// wslGate lets one wsl.exe run at a time. A wsl.exe that hangs holds the gate until the process ends (even when
// the caller gave up at its time limit), so probes never pile up behind a stuck WSL (OPS147, 29 Dec and 30 Dec).
type wslGate struct {
	mu      sync.Mutex
	running bool
	until   time.Time
	fails   int
	counted bool // the abandoned call already grew the back-off
}

var gate = &wslGate{}

// Guard runs f, which starts one wsl.exe and reports whether it timed out. It returns blocked=true without
// calling f when program is not wsl and so is not gated (blocked=false, f ran), when an earlier wsl.exe is still
// running, or, for a probe (not an explicit fix), while the back-off after a silent wsl.exe lasts.
//
// The caller waits at most wait for f. When f is not done by then (a process that ignores the kill) Guard returns
// abandoned=true and the gate stays closed until f ends, so no second wsl.exe starts.
func Guard(program string, probe bool, wait time.Duration, f func() (timedOut bool)) (blocked, abandoned bool) {
	if !ForUser(program) {
		f()
		return false, false
	}
	gate.mu.Lock()
	if gate.running || (probe && Now().Before(gate.until)) {
		gate.mu.Unlock()
		return true, false
	}
	gate.running = true
	gate.mu.Unlock()
	done := make(chan bool, 1)
	finished := make(chan struct{})
	go func() {
		to := f()
		gate.finish(to)
		close(finished)
		done <- to
	}()
	select {
	case <-done:
		return false, false
	case <-time.After(wait):
		gate.mu.Lock()
		gate.fail() // the caller gave up: that counts as silent even before the process ends
		gate.counted = true
		gate.mu.Unlock()
		return false, true
	}
}

func (g *wslGate) finish(timedOut bool) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.running = false
	counted := g.counted
	g.counted = false
	if timedOut {
		if !counted {
			g.fail()
		}
		return
	}
	g.fails, g.until = 0, time.Time{}
}

// fail grows the back-off; the caller holds mu.
func (g *wslGate) fail() {
	d := BackoffStart << g.fails
	if d > BackoffMax || d <= 0 {
		d = BackoffMax
	}
	g.fails++
	g.until = Now().Add(d)
}

// WSLWaiting is true while a wsl.exe is running or the back-off after a silent one lasts.
func WSLWaiting() bool {
	gate.mu.Lock()
	defer gate.mu.Unlock()
	return gate.running || Now().Before(gate.until)
}

// ResetGate clears the gate (tests only).
func ResetGate() {
	gate.mu.Lock()
	defer gate.mu.Unlock()
	gate.running, gate.until, gate.fails, gate.counted = false, time.Time{}, 0, false
}
