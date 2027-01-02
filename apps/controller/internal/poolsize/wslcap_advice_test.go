package poolsize

import "testing"

func TestAdviseWSLCap(t *testing.T) {
	g := func(f float64) int64 { return int64(f * float64(GiB)) }
	base := WSLCapInput{TotalBytes: g(32), HostP95Bytes: g(20), PeakBytes: g(9), Ready: true, LargestJobBytes: g(4), CurrentBytes: g(27), SharePct: 85}
	for _, c := range []struct {
		name     string
		change   func(*WSLCapInput)
		state    string
		cap      int
		censored bool
	}{
		{"design example: room 8.8, need 11.25", func(*WSLCapInput) {}, WSLCapOK, 8, false},
		{"need is the smallest", func(i *WSLCapInput) { i.HostP95Bytes = g(8) }, WSLCapOK, 11, false},
		{"share is the smallest", func(i *WSLCapInput) { i.HostP95Bytes, i.SharePct = g(8), 30 }, WSLCapOK, 9, false},
		{"largest job plus system is the floor of need", func(i *WSLCapInput) { i.PeakBytes = g(1) }, WSLCapOK, 5, false},
		{"never below 4", func(i *WSLCapInput) { i.SharePct = 10 }, WSLCapOK, 4, false},
		{"peak at 85 percent of the cap is censored", func(i *WSLCapInput) { i.HostP95Bytes, i.PeakBytes, i.CurrentBytes = g(8), g(7), g(8) }, WSLCapOK, 10, true},
		{"just under 85 percent is not", func(i *WSLCapInput) { i.HostP95Bytes, i.PeakBytes, i.CurrentBytes = g(8), g(6.7), g(8) }, WSLCapOK, 8, false},
		{"a kill for memory is censored", func(i *WSLCapInput) { i.HostP95Bytes, i.Killed, i.CurrentBytes = g(8), true, g(12) }, WSLCapOK, 15, true},
		{"under 24 hours of samples", func(i *WSLCapInput) { i.Ready = false }, WSLCapMeasuring, 0, false},
		{"no room", func(i *WSLCapInput) { i.HostP95Bytes = g(25) }, WSLCapNoRoom, 0, false},
		{"small PC keeps a 2 GiB margin", func(i *WSLCapInput) { i.TotalBytes, i.HostP95Bytes = g(16), g(8) }, WSLCapOK, 6, false},
	} {
		t.Run(c.name, func(t *testing.T) {
			in := base
			c.change(&in)
			got := AdviseWSLCap(in)
			if got.State != c.state || got.CapGiB != c.cap || got.Censored != c.censored {
				t.Fatalf("got %+v, want state %s cap %d censored %v", got, c.state, c.cap, c.censored)
			}
		})
	}
}
