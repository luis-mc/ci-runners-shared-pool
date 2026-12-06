package forecast

import (
	"sort"
	"time"
)

// Demand forecast of jobs per day (port P9). The rule, in words, so the Charts sentence stays honest:
//
//  1. The history is the jobs per UTC day, oldest first. A day with no job is a day with 0 jobs; days the
//     history does not cover are absent.
//  2. The samples of a day are the same weekday of the previous 4 weeks. With fewer than 3 of them, the
//     samples are the previous 14 days. With fewer than 3 days of history, there is no forecast.
//  3. The point is the median of the samples; the range is p10 to p90 (nearest rank), the point inside it.
//  4. Pure: no clock, no store. The caller gives today.

// DayJobs is the number of jobs of one UTC day.
type DayJobs struct {
	Day  time.Time
	Jobs float64
}

// DemandDay is the forecast of one day: Jobs is the point, Lo and Hi the range.
type DemandDay struct {
	Day          time.Time
	Jobs, Lo, Hi float64
}

const (
	demandWeeks      = 4
	demandMinSamples = 3
	demandFallback   = 14
)

func dayOf(t time.Time) time.Time {
	u := t.UTC()
	return time.Date(u.Year(), u.Month(), u.Day(), 0, 0, 0, 0, time.UTC)
}

// ForecastDay forecasts one day from the history before it. ok is false when there are fewer than 3 days to
// learn from.
func ForecastDay(history []DayJobs, day time.Time) (DemandDay, bool) {
	day = dayOf(day)
	by := make(map[time.Time]float64, len(history))
	var earliest time.Time
	for _, h := range history {
		d := dayOf(h.Day)
		if !d.Before(day) {
			continue
		}
		by[d] = h.Jobs
		if earliest.IsZero() || d.Before(earliest) {
			earliest = d
		}
	}
	if len(by) < demandMinSamples {
		return DemandDay{}, false
	}
	var samples []float64
	for w := 1; w <= demandWeeks; w++ {
		d := day.AddDate(0, 0, -7*w)
		if d.Before(earliest) {
			break
		}
		samples = append(samples, by[d]) // a day with no job inside the history is 0
	}
	if len(samples) < demandMinSamples {
		samples = samples[:0]
		for i := 1; i <= demandFallback; i++ {
			d := day.AddDate(0, 0, -i)
			if d.Before(earliest) {
				break
			}
			samples = append(samples, by[d])
		}
	}
	if len(samples) < demandMinSamples {
		return DemandDay{}, false
	}
	pt := round1(Median(samples))
	lo, hi := round1(NearestRank(samples, 0.1)), round1(NearestRank(samples, 0.9))
	if lo > pt {
		lo = pt
	}
	if hi < pt {
		hi = pt
	}
	return DemandDay{Day: day, Jobs: pt, Lo: lo, Hi: hi}, true
}

// NextDays forecasts the n days after today from the history (days up to and including today are history;
// today itself is not forecast). It returns nothing when there is too little history.
func NextDays(history []DayJobs, today time.Time, n int) []DemandDay {
	var out []DemandDay
	for i := 1; i <= n; i++ {
		d, ok := ForecastDay(history, dayOf(today).AddDate(0, 0, i))
		if !ok {
			return nil
		}
		out = append(out, d)
	}
	return out
}

// Backtest is the forecast each day of the history would have had from the days before it (the figure the
// "forecast against what happened" chart draws). A day with too little history before it is absent.
func Backtest(history []DayJobs) map[time.Time]DemandDay {
	out := map[time.Time]DemandDay{}
	days := make([]time.Time, 0, len(history))
	for _, h := range history {
		days = append(days, dayOf(h.Day))
	}
	sort.Slice(days, func(i, j int) bool { return days[i].Before(days[j]) })
	for _, d := range days {
		if f, ok := ForecastDay(history, d); ok {
			out[d] = f
		}
	}
	return out
}

// WithinShare is the share (0 to 1) of the days whose actual jobs were within pct (0.2 = 20 percent) of the
// forecast point. A day with no forecast or no actual is not counted; a day with 0 forecast and 0 actual is
// within. It returns the number of days counted too.
func WithinShare(forecasts map[time.Time]DemandDay, actual map[time.Time]float64, pct float64) (share float64, counted int) {
	within := 0
	for d, f := range forecasts {
		a, ok := actual[d]
		if !ok {
			continue
		}
		counted++
		diff := a - f.Jobs
		if diff < 0 {
			diff = -diff
		}
		if diff <= f.Jobs*pct {
			within++
		}
	}
	if counted == 0 {
		return 0, 0
	}
	return float64(within) / float64(counted), counted
}
