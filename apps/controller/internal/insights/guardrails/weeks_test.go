package guardrails

import (
	"testing"
	"time"
)

func TestBreakWeeks8(t *testing.T) {
	now := time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC) // a Friday; its Monday is 30 Nov
	at := func(m time.Month, d int) time.Time { return time.Date(2026, m, d, 9, 0, 0, 0, time.UTC) }
	total, w := BreakWeeks8([]time.Time{
		at(12, 1), at(12, 3), // this week: 2
		at(11, 29),         // the Sunday before: last week
		at(10, 12),         // Monday of the first week (12 Oct): in
		at(10, 11),         // the Sunday before it: out
		now.Add(time.Hour), // later than now: out
	}, now)
	if len(w) != 8 || total != 4 {
		t.Fatalf("total %d weeks %d", total, len(w))
	}
	if !w[7].Monday.Equal(at(11, 30).Truncate(24*time.Hour)) || w[7].Count != 2 || w[6].Count != 1 || w[0].Count != 1 || !w[0].Monday.Equal(time.Date(2026, 10, 12, 0, 0, 0, 0, time.UTC)) {
		t.Fatalf("%+v", w)
	}
}
