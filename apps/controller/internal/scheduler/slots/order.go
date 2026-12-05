package slots

import (
	"sort"
	"time"
)

// Ordered is a ticket with its place in the order of service.
type Ordered struct {
	Ticket Ticket
	// Place is 1 for first in the order of service, counting passed-over tickets.
	Place int
	// PassedOver is true when the ticket's repository is at its parallel limit (R5.10).
	PassedOver bool
}

// Order sorts the tickets of one machine into the order of service: higher
// repository priority first, then lower event class, then fair share (the
// repository with the fewest jobs running in the pool first), then the earlier
// queued time, then the random suffix (R5.8, R5.9). A ticket whose repository
// already runs its maximum parallel jobs is marked passed over and keeps its
// place (R5.10). running is jobs running per repository in the pool; limits is
// the maximum parallel jobs per repository (absent or 0: no limit).
func Order(tickets []Ticket, running map[string]int, limits map[string]int) []Ordered {
	return OrderBy(tickets, running, limits, OrderOptions{})
}

// ShortestPlace says where "shortest first" sits among the keys.
type ShortestPlace int

// The places of the shortest-first key. ShortestOff leaves the order as R5.8 has it.
const (
	ShortestOff ShortestPlace = iota
	// ShortestBeforeOldest decides before the queued time: among tickets that tie on priority, event class
	// and fair share, the job with the shorter median duration goes first.
	ShortestBeforeOldest
	// ShortestAfterOldest only breaks a tie of the queued time.
	ShortestAfterOldest
)

// OrderOptions are the settings of the order of service beyond R5.8.
type OrderOptions struct {
	Shortest ShortestPlace
	// NoFairShare leaves the fair-share key out: Oldest first and Shortest first do not give each repository a turn.
	// The zero value keeps fair share on, as R5.8 has it.
	NoFairShare bool
	// Median gives the median duration of a job's past runs (by repository, workflow and job name). ok is
	// false when the job has no history; such a job goes last among equals. Nil means no job has history.
	Median func(Job) (d time.Duration, ok bool)
}

// OrderBy is Order with the shortest-first key (owner decision D182). It
// reads each ticket's median once before it sorts.
func OrderBy(tickets []Ticket, running map[string]int, limits map[string]int, opt OrderOptions) []Ordered {
	ts := append([]Ticket(nil), tickets...)
	med := map[string]time.Duration{}
	if opt.Shortest != ShortestOff && opt.Median != nil {
		for _, t := range ts {
			if d, ok := opt.Median(t.Job); ok {
				med[t.ID] = d
			}
		}
	}
	// shorter: -1 when a goes first, 1 when b does, 0 on a tie.
	shorter := func(a, b Ticket) int {
		da, oka := med[a.ID]
		db, okb := med[b.ID]
		switch {
		case oka && okb && da != db:
			if da < db {
				return -1
			}
			return 1
		case oka && !okb:
			return -1
		case !oka && okb:
			return 1
		}
		return 0
	}
	sort.SliceStable(ts, func(i, j int) bool {
		a, b := ts[i], ts[j]
		if a.Priority != b.Priority {
			return a.Priority > b.Priority
		}
		if a.EventClass != b.EventClass {
			return a.EventClass < b.EventClass
		}
		if !opt.NoFairShare {
			if ra, rb := running[a.Job.Repository], running[b.Job.Repository]; ra != rb {
				return ra < rb
			}
		}
		if opt.Shortest == ShortestBeforeOldest {
			if c := shorter(a, b); c != 0 {
				return c < 0
			}
		}
		if a.QueuedAtNs != b.QueuedAtNs {
			return a.QueuedAtNs < b.QueuedAtNs
		}
		if opt.Shortest == ShortestAfterOldest {
			if c := shorter(a, b); c != 0 {
				return c < 0
			}
		}
		return a.Random < b.Random
	})
	out := make([]Ordered, len(ts))
	for i, t := range ts {
		lim := limits[t.Job.Repository]
		out[i] = Ordered{Ticket: t, Place: i + 1, PassedOver: lim > 0 && running[t.Job.Repository] >= lim}
	}
	return out
}

// FirstInLine is the first ticket of the order of service that is not passed
// over (R5.11). ok is false when there is none.
func FirstInLine(o []Ordered) (t Ticket, ok bool) {
	for _, x := range o {
		if !x.PassedOver {
			return x.Ticket, true
		}
	}
	return Ticket{}, false
}

// Ahead counts the tickets before id that are not passed over, for "N ahead in the queue".
func Ahead(o []Ordered, id string) int {
	n := 0
	for _, x := range o {
		if x.Ticket.ID == id {
			return n
		}
		if !x.PassedOver {
			n++
		}
	}
	return n
}
