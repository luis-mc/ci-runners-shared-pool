package guardrails

import "time"

// BreakWeeks is the number of weeks the breaks history covers.
const BreakWeeks = 8

// BreakWeeks8 counts the breaks of one guardrail by week, the last 8 weeks, oldest first (port P9). brokeAt is
// the time of each report that said the guardrail broke. The last week is the one that holds now; a week
// starts on Monday, UTC. Breaks before the first week or after now are not counted. It returns the total too.
func BreakWeeks8(brokeAt []time.Time, now time.Time) (total int, weeks []WeekCount) {
	last := mondayOf(now)
	weeks = make([]WeekCount, BreakWeeks)
	for i := range weeks {
		weeks[i].Monday = last.AddDate(0, 0, -7*(BreakWeeks-1-i))
	}
	for _, t := range brokeAt {
		if t.After(now) {
			continue
		}
		m := mondayOf(t)
		for i := range weeks {
			if weeks[i].Monday.Equal(m) {
				weeks[i].Count++
				total++
				break
			}
		}
	}
	return total, weeks
}

func mondayOf(t time.Time) time.Time {
	u := t.UTC()
	d := time.Date(u.Year(), u.Month(), u.Day(), 0, 0, 0, 0, time.UTC)
	back := (int(d.Weekday()) + 6) % 7
	return d.AddDate(0, 0, -back)
}
