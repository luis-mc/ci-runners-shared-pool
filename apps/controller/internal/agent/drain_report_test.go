package agent

import "testing"

// CRSP409: an idle report ends the drain id only when it is still the one the
// report was for; a newer Drain that came in meanwhile stays and is reported.
func TestClearDrainKeepsANewerDrain(t *testing.T) {
	l := &link{}
	l.setDrain("ch_old")
	l.clearDrain("ch_old")
	if l.drainID != "" {
		t.Fatalf("drain id = %q, want cleared", l.drainID)
	}
	l.setDrain("ch_new", "runner-1")
	l.clearDrain("ch_old")
	if l.drainID != "ch_new" || len(l.drainRunners) != 1 {
		t.Fatalf("newer drain lost: %q %v", l.drainID, l.drainRunners)
	}
}
