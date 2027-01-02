package load

import (
	"testing"
	"time"
)

// feedPressure gives the tracker one reading every 5 s for d and returns the last answer.
func feedPressure(t *pressureTracker, now *time.Time, pct float64, d time.Duration) Pressure {
	var p Pressure
	for end := now.Add(d); ; *now = now.Add(5 * time.Second) {
		p = t.observe(*now, pct, true)
		if !now.Before(end) {
			return p
		}
	}
}

func TestPressureIgnoresAShortSpike(t *testing.T) {
	var tr pressureTracker
	now := time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC)
	for range 10 {
		if p := feedPressure(&tr, &now, 99, 30*time.Second); p.Hold || p.Warn {
			t.Fatalf("a 30 s spike: %+v", p)
		}
		now = now.Add(5 * time.Second)
		feedPressure(&tr, &now, 50, 10*time.Second)
		now = now.Add(5 * time.Second)
	}
}

func TestPressureWarnHoldRelease(t *testing.T) {
	var tr pressureTracker
	now := time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC)
	step := func(pct float64, d time.Duration, want Pressure) {
		t.Helper()
		if p := feedPressure(&tr, &now, pct, d); p != want {
			t.Fatalf("%.0f %% for %s: got %+v, want %+v", pct, d, p, want)
		}
		now = now.Add(5 * time.Second)
	}
	step(82, 4*time.Minute, Pressure{})
	step(82, 2*time.Minute, Pressure{Warn: true})
	step(92, 30*time.Second, Pressure{Warn: true})
	step(92, time.Minute, Pressure{Warn: true, Hold: true})
	step(87, 5*time.Minute, Pressure{Warn: true, Hold: true}) // not under 85
	step(70, time.Minute, Pressure{Warn: true, Hold: true})   // not long enough
	step(86, 10*time.Second, Pressure{Warn: true, Hold: true})
	step(70, time.Minute, Pressure{Warn: true, Hold: true}) // the clock started again
	step(70, 2*time.Minute, Pressure{})
}

func TestPressureUnknownAndGap(t *testing.T) {
	var tr pressureTracker
	now := time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC)
	tr.observe(now, 95, true)
	if p := tr.observe(now.Add(time.Hour), 95, true); p.Hold {
		t.Fatalf("a sleep is not a minute of pressure: %+v", p)
	}
	now = now.Add(time.Hour)
	now = now.Add(5 * time.Second)
	if p := feedPressure(&tr, &now, 95, 2*time.Minute); !p.Hold {
		t.Fatalf("held: %+v", p)
	}
	if p := tr.observe(now.Add(5*time.Second), 0, false); !p.Hold {
		t.Fatalf("an unknown figure releases nothing: %+v", p)
	}
}
