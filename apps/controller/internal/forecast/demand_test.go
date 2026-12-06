package forecast

import (
	"testing"
	"time"
)

var d0 = time.Date(2026, 11, 2, 0, 0, 0, 0, time.UTC) // a Monday

func hist(n int, f func(i int, d time.Time) float64) []DayJobs {
	var out []DayJobs
	for i := 0; i < n; i++ {
		d := d0.AddDate(0, 0, i)
		out = append(out, DayJobs{Day: d, Jobs: f(i, d)})
	}
	return out
}

func TestForecastDayNeedsHistory(t *testing.T) {
	if _, ok := ForecastDay(hist(2, func(int, time.Time) float64 { return 5 }), d0.AddDate(0, 0, 2)); ok {
		t.Fatal("2 days of history must give no forecast")
	}
}

func TestForecastDaySameWeekday(t *testing.T) {
	// Weekdays 10 jobs, weekends 2: the forecast of a Monday follows the Mondays.
	h := hist(28, func(_ int, d time.Time) float64 {
		if d.Weekday() == time.Saturday || d.Weekday() == time.Sunday {
			return 2
		}
		return 10
	})
	mon, ok := ForecastDay(h, d0.AddDate(0, 0, 28))
	if !ok || mon.Jobs != 10 || mon.Lo != 10 || mon.Hi != 10 {
		t.Fatalf("monday %+v %v", mon, ok)
	}
	sat, _ := ForecastDay(h, d0.AddDate(0, 0, 33))
	if sat.Jobs != 2 {
		t.Fatalf("saturday %+v", sat)
	}
}

func TestForecastDayFallsBackToRecentDays(t *testing.T) {
	// 6 days of history: only 0 or 1 same weekdays, so the previous days are the samples.
	h := hist(6, func(i int, _ time.Time) float64 { return float64(i + 1) }) // 1..6
	f, ok := ForecastDay(h, d0.AddDate(0, 0, 6))
	if !ok || f.Jobs != 3.5 || f.Lo > f.Jobs || f.Hi < f.Jobs || f.Lo < 1 || f.Hi > 6 {
		t.Fatalf("%+v %v", f, ok)
	}
}

func TestNextDaysAndBacktest(t *testing.T) {
	h := hist(28, func(int, time.Time) float64 { return 8 })
	today := d0.AddDate(0, 0, 27)
	next := NextDays(h, today, 7)
	if len(next) != 7 || !next[0].Day.Equal(today.AddDate(0, 0, 1)) || next[6].Jobs != 8 {
		t.Fatalf("%+v", next)
	}
	if NextDays(nil, today, 7) != nil {
		t.Fatal("no history, no forecast")
	}
	bt := Backtest(h)
	if _, ok := bt[d0]; ok {
		t.Fatal("first day has nothing before it")
	}
	if f, ok := bt[d0.AddDate(0, 0, 20)]; !ok || f.Jobs != 8 {
		t.Fatalf("%+v", f)
	}
	actual := map[time.Time]float64{}
	for _, x := range h {
		actual[x.Day] = x.Jobs
	}
	actual[d0.AddDate(0, 0, 20)] = 20 // one day far off
	share, n := WithinShare(bt, actual, 0.2)
	if n != len(bt) || share >= 1 || share < 0.9 {
		t.Fatalf("share %v of %d (%d forecasts)", share, n, len(bt))
	}
	if s, n := WithinShare(nil, actual, 0.2); s != 0 || n != 0 {
		t.Fatal("empty")
	}
}
