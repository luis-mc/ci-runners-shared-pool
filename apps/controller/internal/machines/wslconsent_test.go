package machines

import (
	"testing"
	"time"
)

// "Not now" covers the same change, or one that moved by less than 2 GiB, until it ends (CRSP976).
func TestWSLDismissalSilences(t *testing.T) {
	now := time.Date(2027, 1, 2, 0, 0, 0, 0, time.UTC)
	d := &WSLDismissal{MemoryGiB: 16, Processors: 8, Until: now.Add(time.Hour)}
	for _, c := range []struct {
		mem, procs int
		at         time.Time
		want       bool
	}{
		{16, 8, now, true}, {17, 8, now, true}, {18, 8, now, false}, {14, 8, now, false},
		{16, 6, now, false}, {16, 8, now.Add(2 * time.Hour), false},
	} {
		if got := d.Silences(&WSLProposal{MemoryGiB: c.mem, Processors: c.procs}, c.at); got != c.want {
			t.Errorf("%+v: %v", c, got)
		}
	}
}
