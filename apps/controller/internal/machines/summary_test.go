package machines

import (
	"testing"
	"time"
)

func TestStateReasonOnlyPlannedRestartsAreExpectedBack(t *testing.T) {
	on := Machine{Online: true}
	off := Machine{Online: false, LastSeen: time.Date(2026, 1, 2, 3, 4, 5, 0, time.UTC)}
	cases := []struct {
		name    string
		v       View
		reason  string
		planned bool
	}{
		{"healthy", View{Machine: on}, "", false},
		{"offline", View{Machine: off}, "no heartbeat", false},
		{"update", View{Machine: off, PendingChange: &Change{Kind: KindAgentUpdate, State: ChangeWaiting}}, "rebooting for an update", true},
		{"service restart", View{Machine: on, PendingChange: &Change{Kind: KindServiceRestart, State: ChangeWaiting}}, "restarting the crsp service", true},
		{"owner drain", View{Machine: on, PendingChange: &Change{Kind: KindDrain, State: ChangeWaiting}}, "drained by the owner", false},
	}
	for _, c := range cases {
		if got := c.v.StateReason(); got != c.reason {
			t.Errorf("%s: reason %q, want %q", c.name, got, c.reason)
		}
		if got := c.v.PlannedRestart(); got != c.planned {
			t.Errorf("%s: planned %v, want %v", c.name, got, c.planned)
		}
	}
	if ts, ok := (View{Machine: off}).StateSince(); !ok || !ts.Equal(off.LastSeen) {
		t.Errorf("offline since last seen: %v %v", ts, ok)
	}
	if _, ok := (View{Machine: on}).StateSince(); ok {
		t.Error("state_since must not be guessed for a healthy machine")
	}
}

func TestPausedUntilIgnoresPast(t *testing.T) {
	now := time.Now()
	v := View{Settings: Settings{PauseUntil: now.Add(-time.Hour)}, Policy: Policy{PauseUntil: now.Add(time.Hour)}}
	if got, ok := v.PausedUntil(now); !ok || !got.Equal(now.Add(time.Hour)) {
		t.Fatalf("got %v %v", got, ok)
	}
	if _, ok := (View{Settings: Settings{PauseUntil: now.Add(-time.Hour)}}).PausedUntil(now); ok {
		t.Fatal("past pause shown")
	}
}
