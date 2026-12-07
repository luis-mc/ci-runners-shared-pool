package load

import (
	"sync"
	"time"
)

// The Docker read of a Windows machine goes through `docker`, then `wsl docker`.
// When WSL hangs, each call waits for its limit and the next tick starts
// another: calls pile up (CRSP714). The guard keeps the read to one call in
// flight, ends each call at a hard limit and, while Docker does not answer,
// waits longer between tries (30 s, doubling to 10 min).
// DockerLimit is the hard limit of one Docker or WSL read call (a variable so a
// test can shorten it).
var DockerLimit = 8 * time.Second

const (
	// DockerNote is what the machine says while Docker cannot be read.
	DockerNote = "Docker cannot be read"

	dockerBackoffFirst = 30 * time.Second
	dockerBackoffMax   = 10 * time.Minute
)

// dockerGuard is the state of the Docker read of one Sampler.
type dockerGuard struct {
	mu       sync.Mutex
	inFlight bool
	failures int
	until    time.Time
}

// begin says whether a read may start now: none is in flight and the backoff
// is over. A true answer must be followed by end.
func (g *dockerGuard) begin(now time.Time) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.inFlight || now.Before(g.until) {
		return false
	}
	g.inFlight = true
	return true
}

// end records the outcome of a read that began.
func (g *dockerGuard) end(now time.Time, readable bool) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.inFlight = false
	if readable {
		g.failures, g.until = 0, time.Time{}
		return
	}
	wait := dockerBackoffFirst << g.failures
	if wait > dockerBackoffMax || wait <= 0 {
		wait = dockerBackoffMax
	}
	g.failures++
	g.until = now.Add(wait)
}

// limitedProbe is a Probe whose Run ends at limit: the call that does not answer
// is given up on (OSProbe also kills its process at its own limit) and counts as
// not run.
type limitedProbe struct {
	Probe
	limit time.Duration
}

type runAnswer struct {
	res Result
	ok  bool
}

// Run implements Probe.
func (l limitedProbe) Run(argv []string) (Result, bool) {
	ch := make(chan runAnswer, 1)
	go func() {
		res, ok := l.Probe.Run(argv)
		ch <- runAnswer{res, ok}
	}()
	t := time.NewTimer(l.limit)
	defer t.Stop()
	select {
	case a := <-ch:
		return a.res, a.ok
	case <-t.C:
		return Result{}, false
	}
}
