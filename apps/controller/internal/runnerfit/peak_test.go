package runnerfit

import (
	"testing"
	"time"
)

func at(m int) time.Time { return time.Date(2026, 12, 1, 10, m, 0, 0, time.UTC) }

func TestPeakOverlap(t *testing.T) {
	now := at(60)
	cases := []struct {
		name string
		in   []Span
		want int
	}{
		{"none", nil, 0},
		{"one", []Span{{at(0), at(5)}}, 1},
		{"apart", []Span{{at(0), at(5)}, {at(10), at(15)}}, 1},
		{"touching is not overlapping", []Span{{at(0), at(5)}, {at(5), at(9)}}, 1},
		{"three at once", []Span{{at(0), at(30)}, {at(5), at(20)}, {at(10), at(12)}, {at(40), at(50)}}, 3},
		{"still running counts to now", []Span{{at(0), time.Time{}}, {at(50), at(55)}}, 2},
		{"no start is skipped", []Span{{time.Time{}, at(5)}}, 0},
		{"end before start is skipped", []Span{{at(9), at(5)}}, 0},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := PeakOverlap(c.in, now); got != c.want {
				t.Fatalf("got %d, want %d", got, c.want)
			}
		})
	}
}
