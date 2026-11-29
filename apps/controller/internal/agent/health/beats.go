package health

import (
	"sync"
	"time"
)

// sampleLife is how long a round trip or skew figure stays known after the
// last good sample; a link that stopped answering shows unknown, not a stale number.
const sampleLife = 3 * time.Minute

// maxPending is how many unanswered heartbeats are remembered.
const maxPending = 16

// busyTaint is the longest the agent may be busy with another message between
// a heartbeat and its answer before the sample says nothing about the link.
const busyTaint = 500 * time.Millisecond

// Beats keeps what the heartbeats and the session say about the link to the
// controller: the round trip, the last answer, the reconnects of 24 hours and
// the clock skew. The agent's link feeds it; the clock is injected.
//
// Every answer is paired with the heartbeat it echoes (CRSP420). An answer that
// was queued, or that came after a sleep, is measured against its own heartbeat
// or dropped, never against a newer one: that gave a round trip of seconds and
// a clock "hours ahead" on a PC that had slept.
type Beats struct {
	mu         sync.Mutex
	now        func() time.Time
	pending    map[int64]time.Time // sent_at_unix_ms of a heartbeat -> local send time
	rtt        time.Duration
	haveRTT    bool
	lastBeat   time.Time
	skew       time.Duration
	haveSkew   bool
	sampledAt  time.Time
	busyEnd    time.Time
	busyLen    time.Duration
	reconnects []time.Time
	opened     bool
}

// NewBeats makes a Beats; now nil is time.Now.
func NewBeats(now func() time.Time) *Beats {
	if now == nil {
		now = time.Now
	}
	return &Beats{now: now, pending: map[int64]time.Time{}}
}

// Sent records that the heartbeat stamped sentMs (its sent_at_unix_ms) left.
func (b *Beats) Sent(sentMs int64) {
	b.mu.Lock()
	defer b.mu.Unlock()
	now := b.now()
	for k, t := range b.pending {
		if now.Sub(t) > sampleLife {
			delete(b.pending, k)
		}
	}
	if len(b.pending) >= maxPending {
		clear(b.pending)
	}
	b.pending[sentMs] = now
}

// Busy records that the agent spent [start, end] handling one message, so it
// read nothing else then. A round trip that overlaps a long one is not a measure of the link.
func (b *Beats) Busy(start, end time.Time) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.busyEnd, b.busyLen = end, end.Sub(start)
}

// Replied records the controller's heartbeat answer. echoMs is the
// sent_at_unix_ms of the heartbeat it answers and controllerMs the controller's
// clock in the answer. The round trip is the time since that heartbeat left; the
// skew is the agent's clock at the middle of the trip minus the controller's.
// An answer that echoes nothing known (an older controller, a heartbeat of a
// lost session) counts as a sign of life only. at is when the answer was read.
func (b *Beats) Replied(controllerMs, echoMs int64, at time.Time) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.lastBeat = at
	sent, ok := b.pending[echoMs]
	if !ok {
		return
	}
	delete(b.pending, echoMs)
	for k := range b.pending { // older ones can no longer be answered in order
		if k < echoMs {
			delete(b.pending, k)
		}
	}
	rtt := at.Sub(sent)
	if rtt < 0 || rtt > sampleLife || (b.busyLen >= busyTaint && b.busyEnd.After(sent)) {
		return
	}
	b.rtt, b.haveRTT = rtt, true
	mid := sent.Add(rtt / 2)
	b.skew, b.haveSkew = mid.Sub(time.UnixMilli(controllerMs)), true
	b.sampledAt = at
}

// Reconnected records a session that opened after a lost one.
func (b *Beats) Reconnected() {
	b.mu.Lock()
	b.reconnects = append(b.reconnects, b.now())
	b.mu.Unlock()
}

// Opened records that a session opened; every one after the first counts as a reconnect.
func (b *Beats) Opened() {
	b.mu.Lock()
	again := b.opened
	b.opened = true
	b.mu.Unlock()
	if again {
		b.Reconnected()
	}
}

// BeatsView is a snapshot of Beats.
type BeatsView struct {
	RTT          time.Duration
	RTTKnown     bool
	LastBeat     time.Time
	Reconnects24 int
	Skew         time.Duration
	SkewKnown    bool
}

// View returns the figures and drops reconnects older than 24 hours.
func (b *Beats) View() BeatsView {
	b.mu.Lock()
	defer b.mu.Unlock()
	cut := b.now().Add(-24 * time.Hour)
	keep := b.reconnects[:0]
	for _, t := range b.reconnects {
		if t.After(cut) {
			keep = append(keep, t)
		}
	}
	b.reconnects = keep
	fresh := !b.sampledAt.IsZero() && b.now().Sub(b.sampledAt) <= sampleLife
	return BeatsView{RTT: b.rtt, RTTKnown: b.haveRTT && fresh, LastBeat: b.lastBeat, Reconnects24: len(keep), Skew: b.skew, SkewKnown: b.haveSkew && fresh}
}
