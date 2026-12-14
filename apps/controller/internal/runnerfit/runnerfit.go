// Package runnerfit answers how many runners of one size still fit on a
// machine (CRSP812). It is pure: the caller gives the saved size table, the
// runners that already sit on the machine, the machine's budget and the job
// history, and gets the numbers and the words back.
package runnerfit

import (
	"fmt"
	"math"
	"sort"
	"time"
)

// Basis of the answer: what the machine's budget rests on.
const (
	BasisMeasured  = "measured"
	BasisMeasuring = "measuring"
	BasisUnknown   = "unknown"
)

// Short names what is short when nothing more fits.
const (
	ShortMemory = "memory"
	ShortCPU    = "cpu"
	ShortBoth   = "both"
	ShortDocker = "docker"
)

// ReasonCode says what the recommended count rests on.
const (
	ReasonNoHistory = "no_job_history"
	ReasonHistory   = "job_history"
	ReasonNoRoom    = "no_room"
	ReasonUnknown   = "budget_unknown"
)

// Kinds of what frees room.
const (
	FreesSmaller = "smaller_size"
	FreesRemove  = "remove_runner"
	FreesBudget  = "larger_budget"
)

// NoHistoryCap is the recommended count when no job has waited or run on the
// pool in the history window.
const NoHistoryCap = 2

// Class is one size of the saved table.
type Class struct {
	Name      string
	CPUs      int
	MemoryGiB float64
	// DiskGiB is 0 when no disk is declared for the size.
	DiskGiB float64
}

// Runner is one runner already on the machine, or one ceiling slot of
// ephemeral runners. Skip marks a record that reserves nothing: a hidden
// registration or a failed runner.
type Runner struct {
	Class     string
	OS        string
	Ephemeral bool
	Skip      bool
}

// Budget is what the machine can give to runners.
type Budget struct {
	// Known is false when the machine's figures are not in yet.
	Known     bool
	CPUs      int
	MemoryGiB float64
	Basis     string
	// DockerMemoryGiB is the memory the Docker VM of a Windows host may hold
	// (the declared WSL memory); 0 when there is no cap.
	DockerMemoryGiB float64
}

// History is the job history of the pool for the system asked for.
type History struct {
	// PeakJobs is the most jobs that waited or ran at the same time over the
	// window; 0 when there was none.
	PeakJobs int
}

// Inputs are everything the answer reads.
type Inputs struct {
	MachineName string
	// HostOS is the machine's own system; OS is the system of the runner asked
	// for. A Linux runner on a Windows host runs in the Docker VM.
	HostOS  string
	OS      string
	Kind    string // persistent or ephemeral
	Class   string
	Table   []Class
	Runners []Runner
	Budget  Budget
	Jobs    History
}

// Need is what one runner of the asked size reserves.
type Need struct {
	CPUs      int
	MemoryGiB float64
	DiskGiB   float64 // 0 when not known
}

// Held is the runners of one size on the machine and what they reserve.
type Held struct {
	Class     string
	Count     int
	CPUs      int
	MemoryGiB float64
}

// Frees is one way to make room.
type Frees struct {
	Kind  string
	Class string // the smaller size, for FreesSmaller
	Text  string
}

// Answer is the whole answer for a machine, a system, a kind and a size.
type Answer struct {
	Known    bool
	Class    string
	OS, Kind string
	Need     Need
	Held     []Held
	HeldCPUs int
	// HeldMemoryGiB is what the runners on the machine reserve.
	HeldMemoryGiB float64
	CapCPUs       int
	CapMemoryGiB  float64
	FitsMore      int
	Recommended   int
	ReasonCode    string
	Reason        string
	// PeakJobs is the figure the recommendation read; 0 when none.
	PeakJobs int
	Basis    string
	Short    string
	Frees    []Frees
	// Over is set when the runners already reserve more than the budget holds
	// (a budget that shrank); it only reports.
	Over   Overage
	IsOver bool
}

func (in Inputs) class(name string) (Class, bool) {
	for _, c := range in.Table {
		if c.Name == name {
			return c, true
		}
	}
	return Class{}, false
}

func (in Inputs) dockerShared(os string) bool {
	return in.HostOS == "windows" && os == "linux" && in.Budget.DockerMemoryGiB > 0
}

// held totals what the counted runners reserve: all of them, and the Linux
// ones apart (they share the Docker VM on a Windows host).
func (in Inputs) held() (cpus int, mem, dockerMem float64, by map[string]*Held) {
	by = map[string]*Held{}
	for _, r := range in.Runners {
		if r.Skip {
			continue
		}
		c, ok := in.class(r.Class)
		if !ok {
			continue
		}
		cpus += c.CPUs
		mem += c.MemoryGiB
		if r.OS == "linux" && in.HostOS == "windows" {
			dockerMem += c.MemoryGiB
		}
		h := by[r.Class]
		if h == nil {
			h = &Held{Class: r.Class}
			by[r.Class] = h
		}
		h.Count++
		h.CPUs += c.CPUs
		h.MemoryGiB += c.MemoryGiB
	}
	return cpus, mem, dockerMem, by
}

func fit(room, need float64) int {
	if need <= 0 {
		return 0
	}
	n := int(math.Floor(room/need + 1e-9))
	return max(n, 0)
}

// Compute answers for the inputs. Known is false, with a reason, when the
// size is not in the table or the machine's budget is not known yet.
func Compute(in Inputs) Answer {
	a := Answer{Class: in.Class, OS: in.OS, Kind: in.Kind, Basis: BasisUnknown}
	cl, ok := in.class(in.Class)
	if !ok {
		a.Reason = fmt.Sprintf("%q is not a size of the table", in.Class)
		return a
	}
	a.Need = Need{CPUs: cl.CPUs, MemoryGiB: cl.MemoryGiB, DiskGiB: cl.DiskGiB}
	cpus, mem, dockerMem, by := in.held()
	a.HeldCPUs, a.HeldMemoryGiB = cpus, mem
	for _, c := range in.Table {
		if h := by[c.Name]; h != nil {
			a.Held = append(a.Held, *h)
		}
	}
	if !in.Budget.Known {
		a.ReasonCode = ReasonUnknown
		a.Reason = "the budget of this machine is not known yet; it is checked once its agent reports"
		return a
	}
	a.Known = true
	a.Over, a.IsOver = Over(in)
	a.Basis = in.Budget.Basis
	a.CapCPUs, a.CapMemoryGiB = in.Budget.CPUs, in.Budget.MemoryGiB
	byMem := fit(in.Budget.MemoryGiB-mem, cl.MemoryGiB)
	byCPU := fit(float64(in.Budget.CPUs-cpus), float64(cl.CPUs))
	a.FitsMore = min(byMem, byCPU)
	byDocker := -1
	if in.dockerShared(in.OS) {
		byDocker = fit(in.Budget.DockerMemoryGiB-dockerMem, cl.MemoryGiB)
		a.FitsMore = min(a.FitsMore, byDocker)
	}
	if a.FitsMore == 0 {
		a.Short = short(byMem, byCPU, byDocker)
		a.ReasonCode = ReasonNoRoom
		a.Reason = in.noRoomText(a.Short)
		a.Frees = in.frees(a)
		return a
	}
	a.PeakJobs = in.Jobs.PeakJobs
	if in.Jobs.PeakJobs <= 0 {
		a.Recommended = min(a.FitsMore, NoHistoryCap)
		a.ReasonCode = ReasonNoHistory
		a.Reason = "no job history yet"
		return a
	}
	a.Recommended = max(min(a.FitsMore, in.Jobs.PeakJobs), 1)
	a.ReasonCode = ReasonHistory
	a.Reason = fmt.Sprintf("the most %s jobs that waited or ran at once in the last 7 days is %d", in.OS, in.Jobs.PeakJobs)
	return a
}

func short(byMem, byCPU, byDocker int) string {
	switch {
	case byDocker == 0 && byMem > 0 && byCPU > 0:
		return ShortDocker
	case byMem == 0 && byCPU == 0:
		return ShortBoth
	case byMem == 0 || byDocker == 0:
		return ShortMemory
	}
	return ShortCPU
}

func (in Inputs) noRoomText(sh string) string {
	switch sh {
	case ShortMemory:
		return "the memory budget is used up; CPUs are not the limit"
	case ShortCPU:
		return "the CPU budget is used up; memory is not the limit"
	case ShortDocker:
		return "the memory of the Docker VM is used up by the Linux runners; the machine itself has room"
	}
	return "the memory and the CPU budget are both used up"
}

// fitsOf says how many runners of class c would fit now.
func (in Inputs) fitsOf(c Class) int {
	x := in
	x.Class = c.Name
	return Compute(x).FitsMore
}

func (in Inputs) frees(a Answer) []Frees {
	var out []Frees
	// The largest smaller size that fits at least once.
	for i := len(in.Table) - 1; i >= 0; i-- {
		c := in.Table[i]
		if c.CPUs >= a.Need.CPUs && c.MemoryGiB >= a.Need.MemoryGiB {
			continue
		}
		if in.fitsOf(c) >= 1 {
			out = append(out, Frees{Kind: FreesSmaller, Class: c.Name,
				Text: fmt.Sprintf("choose a smaller size: %s needs %d CPUs and %s GiB and fits %d", c.Name, c.CPUs, gib(c.MemoryGiB), in.fitsOf(c))})
			break
		}
	}
	out = append(out, Frees{Kind: FreesRemove,
		Text: fmt.Sprintf("remove a runner: a %s runner gives back %d CPUs and %s GiB", a.Class, a.Need.CPUs, gib(a.Need.MemoryGiB))})
	out = append(out, Frees{Kind: FreesBudget, Text: "raise the pool budget in Pool configuration"})
	return out
}

func gib(v float64) string { return fmt.Sprintf("%g", math.Round(v*10)/10) }

// DoesNotFit is the refusal of an add or a resize.
type DoesNotFit struct {
	Machine  string
	Class    string
	Asked    int
	FitsMore int
	Answer   Answer
	msg      string
}

func (e *DoesNotFit) Error() string { return e.msg }

func plural(n int, word string) string {
	if n == 1 {
		return word
	}
	return word + "s"
}

// Check refuses count runners above what still fits, with the numbers. It
// refuses a size that is not in the table; a budget that is not known refuses
// nothing, because there is nothing to check against.
func Check(in Inputs, count int) error {
	a := Compute(in)
	if a.Class != "" && a.Need.CPUs == 0 {
		return &DoesNotFit{Machine: in.MachineName, Class: in.Class, Asked: count, Answer: a, msg: a.Reason}
	}
	if !a.Known || count <= a.FitsMore {
		return nil
	}
	e := &DoesNotFit{Machine: in.MachineName, Class: in.Class, Asked: count, FitsMore: a.FitsMore, Answer: a}
	if a.FitsMore == 0 {
		e.msg = fmt.Sprintf("%s has no room for another %s runner: %s; asked for %d. %s", in.MachineName, in.Class, a.Reason, count, freesLine(a))
		return e
	}
	e.msg = fmt.Sprintf("%s has room for %d more %s %s; asked for %d", in.MachineName, a.FitsMore, in.Class, plural(a.FitsMore, "runner"), count)
	return e
}

func freesLine(a Answer) string {
	s := ""
	for i, f := range a.Frees {
		if i > 0 {
			s += "; "
		}
		s += f.Text
	}
	if s == "" {
		return ""
	}
	return "To make room: " + s + "."
}

// CheckResize checks a runner changing from one size to another: the runner
// gives its old size back first, then one runner of the new size must fit.
func CheckResize(in Inputs, from, to string) error {
	idx := -1
	for i, r := range in.Runners {
		if !r.Skip && r.Class == from && r.OS == in.OS {
			idx = i
			break
		}
	}
	if idx < 0 {
		return &DoesNotFit{Machine: in.MachineName, Class: to, Asked: 1, msg: fmt.Sprintf("%s has no %s runner to change", in.MachineName, from)}
	}
	x := in
	x.Runners = append(append([]Runner(nil), in.Runners[:idx]...), in.Runners[idx+1:]...)
	x.Class = to
	return Check(x, 1)
}

// Overage is what the runners reserve above the budget.
type Overage struct {
	CPUs      int
	MemoryGiB float64
	Text      string
}

// Over reports when the runners reserve more than the budget holds, as a
// budget that shrank would leave them. It only reports; nothing is removed.
func Over(in Inputs) (Overage, bool) {
	if !in.Budget.Known {
		return Overage{}, false
	}
	cpus, mem, _, _ := in.held()
	o := Overage{CPUs: max(cpus-in.Budget.CPUs, 0), MemoryGiB: math.Max(mem-in.Budget.MemoryGiB, 0)}
	if o.CPUs == 0 && o.MemoryGiB == 0 {
		return Overage{}, false
	}
	o.Text = fmt.Sprintf("the runners reserve %d CPUs and %s GiB; the budget holds %d CPUs and %s GiB", cpus, gib(mem), in.Budget.CPUs, gib(in.Budget.MemoryGiB))
	return o, true
}

// Span is the time one job waited or ran. A zero End means the job has not
// finished.
type Span struct{ Start, End time.Time }

// PeakOverlap is the most spans that overlap at one moment. An unfinished span
// ends at now; a span with no start, or that ends before it starts, is
// skipped. Spans that only touch do not overlap.
func PeakOverlap(spans []Span, now time.Time) int {
	type edge struct {
		at    time.Time
		delta int
	}
	var edges []edge
	for _, s := range spans {
		end := s.End
		if end.IsZero() {
			end = now
		}
		if s.Start.IsZero() || end.Before(s.Start) {
			continue
		}
		edges = append(edges, edge{s.Start, 1}, edge{end, -1})
	}
	sort.Slice(edges, func(i, j int) bool {
		if !edges[i].at.Equal(edges[j].at) {
			return edges[i].at.Before(edges[j].at)
		}
		return edges[i].delta < edges[j].delta // ends first
	})
	cur, peak := 0, 0
	for _, e := range edges {
		cur += e.delta
		peak = max(peak, cur)
	}
	return peak
}
