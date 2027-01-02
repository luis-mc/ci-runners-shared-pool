package load

import (
	"testing"
	"time"
)

func TestParseGuestMemory(t *testing.T) {
	g, ok := ParseGuestMemory("MemTotal:  8388608 kB\nMemFree: 10 kB\nMemAvailable:  6291456 kB\nnr_free_pages 3\noom_kill 2\n")
	if !ok || g.TotalBytes != 8<<30 || g.UsedBytes != 2<<30 || g.OOMKills != 2 {
		t.Fatalf("got %+v ok=%v", g, ok)
	}
	if _, ok := ParseGuestMemory("MemTotal: 8 kB\n"); ok {
		t.Fatal("no MemAvailable must not parse")
	}
}

// The 7-day tracker keeps the peak, says nothing under 24 hours and remembers a kill.
func TestHostUsePeakAndKilled(t *testing.T) {
	var h HostUse
	start := time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)
	h.Add(start, 2)
	h.Add(start.Add(time.Hour), 9)
	h.MarkKilled()
	if st := h.Stats(start.Add(2 * time.Hour)); st.Ready || st.PeakBytes != 0 || !st.Killed {
		t.Fatalf("under 24 h: %+v", st)
	}
	h.Add(start.Add(25*time.Hour), 3)
	if st := h.Stats(start.Add(25 * time.Hour)); !st.Ready || st.PeakBytes != 9 || !st.Killed {
		t.Fatalf("after 24 h: %+v", st)
	}
	if st := h.Stats(start.Add(HostUseWindow + 2*time.Hour)); st.Killed || st.PeakBytes != 3 {
		t.Fatalf("the peak and the kill leave with the window: %+v", st)
	}
}
