// Package startstats times each stage of a Windows VM job start and keeps a
// median (runners R5.161, CRSP901). The target is a median of 90 seconds from
// the start call to a listening runner.
package startstats

import (
	"sort"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
)

// Target is the median start time the design aims for (R5.161).
const Target = 90 * time.Second

// Window is how many of the latest starts the median reads.
const Window = 50

// Start is one timed start.
type Start struct {
	Job string
	// Repo is the repository the job was for, "" when the start did not know it.
	Repo   string
	At     time.Time
	Stages []hypervvm.Stage
}

// Total is the sum of the stage times of a start.
func (s Start) Total() time.Duration {
	var t time.Duration
	for _, st := range s.Stages {
		t += st.Took
	}
	return t
}

// Recorder keeps the latest starts. The zero value is ready to use.
type Recorder struct {
	mu     sync.Mutex
	starts []Start
	// Now is the clock; nil is time.Now.
	Now func() time.Time
}

// Record keeps the stage times of one start; it is the Backend.Stages callback.
func (r *Recorder) Record(job, repo string, stages []hypervvm.Stage) {
	if len(stages) == 0 {
		return
	}
	now := time.Now
	if r.Now != nil {
		now = r.Now
	}
	cp := append([]hypervvm.Stage(nil), stages...)
	r.mu.Lock()
	defer r.mu.Unlock()
	r.starts = append(r.starts, Start{Job: job, Repo: repo, At: now(), Stages: cp})
	if len(r.starts) > Window {
		r.starts = r.starts[len(r.starts)-Window:]
	}
}

// StageMedian is the median of one stage.
type StageMedian struct {
	Name   string
	Median time.Duration
}

// Summary is what the doctor and the runner page show.
type Summary struct {
	// Count is how many starts the medians read (at most Window).
	Count int
	// Median is the median total start time; Stages the median of each stage,
	// in start order.
	Median time.Duration
	Stages []StageMedian
	// Slowest names the stage with the largest median, "" with no starts.
	Slowest string
	// OverTarget is true when the median total is above Target.
	OverTarget bool
	// Last is the latest start, for the page of its runner.
	Last *Start
}

func median(ds []time.Duration) time.Duration {
	if len(ds) == 0 {
		return 0
	}
	s := append([]time.Duration(nil), ds...)
	sort.Slice(s, func(i, j int) bool { return s[i] < s[j] })
	n := len(s)
	if n%2 == 1 {
		return s[n/2]
	}
	return (s[n/2-1] + s[n/2]) / 2
}

// Summary reads the medians of the kept starts.
func (r *Recorder) Summary() Summary {
	r.mu.Lock()
	defer r.mu.Unlock()
	var out Summary
	out.Count = len(r.starts)
	if out.Count == 0 {
		return out
	}
	var totals []time.Duration
	per := map[string][]time.Duration{}
	for _, s := range r.starts {
		totals = append(totals, s.Total())
		for _, st := range s.Stages {
			per[st.Name] = append(per[st.Name], st.Took)
		}
	}
	out.Median = median(totals)
	out.OverTarget = out.Median > Target
	var worst time.Duration
	for _, name := range hypervvm.StageOrder {
		ds, ok := per[name]
		if !ok {
			continue
		}
		m := median(ds)
		out.Stages = append(out.Stages, StageMedian{Name: name, Median: m})
		if m > worst {
			worst, out.Slowest = m, name
		}
	}
	last := r.starts[len(r.starts)-1]
	out.Last = &last
	return out
}

// Of returns the stage times of the start of one job, if it is still kept.
func (r *Recorder) Of(job string) (Start, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for i := len(r.starts) - 1; i >= 0; i-- {
		if r.starts[i].Job == job {
			return r.starts[i], true
		}
	}
	return Start{}, false
}

// Latest returns up to n of the latest starts, newest first.
func (r *Recorder) Latest(n int) []Start {
	r.mu.Lock()
	defer r.mu.Unlock()
	var out []Start
	for i := len(r.starts) - 1; i >= 0 && len(out) < n; i-- {
		out = append(out, r.starts[i])
	}
	return out
}
