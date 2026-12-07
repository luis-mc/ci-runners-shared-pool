package load

import (
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// hangProbe never answers a docker call until released.
type hangProbe struct {
	*fakeProbe
	release chan struct{}
	calls   atomic.Int64
	docker  atomic.Int64  // docker and wsl calls only
	started chan struct{} // closed on the first call that blocks
	once    sync.Once
}

func (h *hangProbe) Run(argv []string) (Result, bool) {
	h.calls.Add(1)
	if argv[0] == "docker" || argv[0] == "wsl" {
		h.docker.Add(1)
	}
	h.once.Do(func() {
		if h.started != nil {
			close(h.started)
		}
	})
	<-h.release
	return Result{}, false
}

// CRSP714: a call that does not answer ends at the hard limit and counts as
// not run.
func TestLimitedProbeGivesUpOnAHungCall(t *testing.T) {
	h := &hangProbe{fakeProbe: &fakeProbe{os: "windows"}, release: make(chan struct{})}
	defer close(h.release)
	start := time.Now()
	res, ok := limitedProbe{Probe: h, limit: 20 * time.Millisecond}.Run([]string{"wsl", "docker", "ps"})
	if ok || res.Code != 0 || time.Since(start) > 2*time.Second {
		t.Fatalf("ok=%v after %v", ok, time.Since(start))
	}
}

// CRSP714: at most one read is in flight, and a failed read waits 30 s, then
// 60 s, up to 10 min; a good read ends the wait.
func TestDockerGuardOneInFlightAndBackoff(t *testing.T) {
	var g dockerGuard
	now := time.Date(2026, 12, 7, 10, 0, 0, 0, time.UTC)
	if !g.begin(now) {
		t.Fatal("first read must start")
	}
	if g.begin(now) {
		t.Fatal("a second read while one is in flight")
	}
	g.end(now, false)
	if g.begin(now.Add(29 * time.Second)) {
		t.Fatal("started inside the first backoff")
	}
	if !g.begin(now.Add(30 * time.Second)) {
		t.Fatal("must start after 30 s")
	}
	g.end(now.Add(30*time.Second), false)
	if g.begin(now.Add(30*time.Second + 59*time.Second)) {
		t.Fatal("the second wait is 60 s")
	}
	for i := 0; i < 12; i++ {
		at := now.Add(time.Duration(i+2) * time.Hour)
		if !g.begin(at) {
			t.Fatal("must start")
		}
		g.end(at, false)
	}
	if g.until.Sub(now.Add(13*time.Hour)) != dockerBackoffMax {
		t.Fatalf("wait is capped at %v, got %v", dockerBackoffMax, g.until.Sub(now.Add(13*time.Hour)))
	}
	at := now.Add(24 * time.Hour)
	if !g.begin(at) {
		t.Fatal("must start")
	}
	g.end(at, true)
	if !g.begin(at) || g.failures != 0 {
		t.Fatal("a good read ends the wait")
	}
}

// CRSP714: while WSL hangs, Refresh calls pile up no further: one call is in
// flight, later Refresh calls return at once and the reason names Docker.
func TestRefreshDoesNotPileUpWhileWSLHangs(t *testing.T) {
	old := DockerLimit
	DockerLimit = 300 * time.Millisecond
	t.Cleanup(func() { DockerLimit = old })
	h := &hangProbe{fakeProbe: &fakeProbe{os: "windows", now: time.Date(2026, 12, 7, 10, 0, 0, 0, time.UTC)}, release: make(chan struct{}), started: make(chan struct{})}
	s := NewSampler(h)
	var wg sync.WaitGroup
	wg.Add(1)
	go func() { defer wg.Done(); s.Refresh() }()
	<-h.started
	before := h.calls.Load()
	for i := 0; i < 5; i++ {
		s.Refresh() // returns at once: one Refresh at a time
	}
	if h.calls.Load() != before {
		t.Fatalf("calls grew from %d to %d while one Refresh ran", before, h.calls.Load())
	}
	close(h.release)
	wg.Wait()
	// The next Refresh is inside the backoff: no Docker call, and the note says why.
	n := h.docker.Load()
	s.Refresh()
	if h.docker.Load() != n {
		t.Fatalf("a Docker call was made inside the backoff")
	}
	s.mu.Lock()
	note := s.extras.dockerNote
	s.mu.Unlock()
	if note != DockerNote {
		t.Fatalf("note = %q", note)
	}
}
