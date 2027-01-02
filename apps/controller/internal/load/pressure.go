package load

import "time"

// Memory pressure of the host (CRSP978, owner decision D331): warn at 80 %,
// hold new jobs at 90 %. A short spike is ignored: each level needs the figure
// to stay there. Running jobs are never stopped.
const (
	PressureWarnPct      = 80.0
	PressureWarnAfter    = 5 * time.Minute
	PressureHoldPct      = 90.0
	PressureHoldAfter    = time.Minute
	PressureReleasePct   = 85.0
	PressureReleaseAfter = 2 * time.Minute
	// pressureGap: after a longer pause between samples (sleep, suspend) nothing counts as having lasted.
	pressureGap = time.Minute
)

// Pressure is what the host memory calls for now.
type Pressure struct {
	// Warn is set with Hold too.
	Warn, Hold bool
}

type pressureTracker struct {
	last, warnSince, holdSince, releaseSince time.Time
	warn, hold                               bool
}

// lasted starts or stops the clock of one condition and says whether it has
// held for d.
func lasted(since *time.Time, now time.Time, on bool, d time.Duration) bool {
	if !on {
		*since = time.Time{}
		return false
	}
	if since.IsZero() {
		*since = now
	}
	return now.Sub(*since) >= d
}

// observe takes one sample of the host's used memory in percent. An unknown
// figure changes no level and restarts every clock.
func (t *pressureTracker) observe(now time.Time, pct float64, known bool) Pressure {
	if !t.last.IsZero() && (now.Sub(t.last) > pressureGap || now.Before(t.last)) {
		t.warnSince, t.holdSince, t.releaseSince = time.Time{}, time.Time{}, time.Time{}
	}
	t.last = now
	if !known {
		t.warnSince, t.holdSince, t.releaseSince = time.Time{}, time.Time{}, time.Time{}
		return Pressure{Warn: t.warn || t.hold, Hold: t.hold}
	}
	if lasted(&t.holdSince, now, pct >= PressureHoldPct, PressureHoldAfter) {
		t.hold = true
	}
	if lasted(&t.releaseSince, now, t.hold && pct < PressureReleasePct, PressureReleaseAfter) {
		t.hold, t.releaseSince = false, time.Time{}
	}
	warned := lasted(&t.warnSince, now, pct >= PressureWarnPct, PressureWarnAfter)
	switch {
	case warned:
		t.warn = true
	case pct < PressureWarnPct:
		t.warn = false
	}
	return Pressure{Warn: t.warn || t.hold, Hold: t.hold}
}
