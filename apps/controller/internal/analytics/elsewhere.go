package analytics

import (
	"context"
	"errors"
	"fmt"
	"math"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights/waits"
)

// Unknown reasons.
const (
	NoHistoryOnPool   = "no_history_on_pool"
	TooFewRuns        = "too_few_runs"
	NoMatchingMachine = "no_matching_machine"
)

// RanOn is where a job ran in the range.
type RanOn struct {
	Kind        string // hosted or other
	Label       string
	Runs        int
	P50Seconds  int // run time, 0 when unknown
	WaitSeconds int // median time from created to started, 0 when unknown
	CostWeek    *float64
}

// Candidate is a pool machine that could take the job.
type Candidate struct {
	MachineID, Machine, OS, Arch string
	Online                       bool
	Runs                         int
	// The numbers are nil when the pool never ran the job on this machine MinRuns times in the range.
	WaitSeconds, RunSeconds, ChangeSeconds *int
	ChangeMoneyWeek                        *float64
}

// ElsewhereItem is one repository job that ran off the pool.
type ElsewhereItem struct {
	Repository, Job string
	RanOn           RanOn
	Known           bool
	UnknownReason   string
	Candidates      []Candidate
}

// ElsewhereList is the answer of RunElsewhere.
type ElsewhereList struct {
	Days      int
	Items     []ElsewhereItem
	Generated time.Time
}

func median(v []float64) float64 {
	if len(v) == 0 {
		return 0
	}
	s := append([]float64(nil), v...)
	sort.Float64s(s)
	if n := len(s); n%2 == 0 {
		return (s[n/2-1] + s[n/2]) / 2
	}
	return s[len(s)/2]
}

func secs(a, b time.Time) (float64, bool) {
	if a.IsZero() || b.IsZero() || b.Before(a) {
		return 0, false
	}
	return b.Sub(a).Seconds(), true
}

func osName(j insights.JobFact) string {
	k := waits.OSArchOf(j)
	if i := strings.IndexByte(k, '-'); i > 0 {
		k = k[:i]
	}
	return k
}

type jobKey struct{ repo, job string }

// RunElsewhere lists, for each repository job that ran on a GitHub-hosted or other runner in the range, the
// pool machines that could take it and what the pool's own history says about the change. A number exists only
// when the pool ran that job on that machine MinRuns times; otherwise the item is unknown, and says why.
func (s *Service) RunElsewhere(ctx context.Context, days int) (ElsewhereList, error) {
	w, err := s.window(days)
	if err != nil {
		return ElsewhereList{}, err
	}
	if s.o.Jobs == nil || s.o.Machines == nil {
		return ElsewhereList{}, errors.New("analytics: run elsewhere needs the job history and the machines")
	}
	jobs, err := s.o.Jobs.JobsBetween(ctx, w, 0)
	if err != nil {
		return ElsewhereList{}, fmt.Errorf("analytics: read jobs: %w", err)
	}
	machines, err := s.o.Machines.PoolMachines(ctx)
	if err != nil {
		return ElsewhereList{}, fmt.Errorf("analytics: read machines: %w", err)
	}
	away := map[jobKey][]insights.JobFact{}
	onPool := map[jobKey]map[string][]insights.JobFact{}
	for _, j := range jobs {
		k := jobKey{j.Repository, j.JobName}
		switch j.Origin {
		case insights.OriginOther, insights.OriginHosted:
			away[k] = append(away[k], j)
		case insights.OriginCrsp:
			if j.MachineID != "" && j.Result == "success" {
				if onPool[k] == nil {
					onPool[k] = map[string][]insights.JobFact{}
				}
				onPool[k][j.MachineID] = append(onPool[k][j.MachineID], j)
			}
		}
	}
	out := ElsewhereList{Days: days, Items: []ElsewhereItem{}, Generated: w.To}
	for k, aj := range away {
		out.Items = append(out.Items, s.item(ctx, k, aj, onPool[k], machines, days))
	}
	sort.Slice(out.Items, func(i, k int) bool {
		a, b := out.Items[i], out.Items[k]
		if a.RanOn.Runs != b.RanOn.Runs {
			return a.RanOn.Runs > b.RanOn.Runs
		}
		if a.Repository != b.Repository {
			return a.Repository < b.Repository
		}
		return a.Job < b.Job
	})
	return out, nil
}

func (s *Service) item(ctx context.Context, k jobKey, aj []insights.JobFact, pool map[string][]insights.JobFact, machines []Machine, days int) ElsewhereItem {
	it := ElsewhereItem{Repository: k.repo, Job: k.job}
	it.RanOn = RanOn{Kind: "other", Label: aj[0].RunnerName, Runs: len(aj)}
	var runs, waitsS []float64
	var billed float64
	priced := false
	hosted := 0
	for _, j := range aj {
		if j.Origin == insights.OriginHosted {
			hosted++
		}
		if r, ok := secs(j.StartedAt, j.CompletedAt); ok {
			runs = append(runs, r)
			if j.Origin == insights.OriginHosted && s.o.PerMinute != nil {
				if rate, ok := s.o.PerMinute(ctx, osName(j)); ok {
					billed += math.Ceil(r/60) * rate
					priced = true
				}
			}
		}
		if q, ok := secs(j.CreatedAt, j.StartedAt); ok {
			waitsS = append(waitsS, q)
		}
	}
	if hosted*2 > len(aj) {
		it.RanOn.Kind = "hosted"
	}
	it.RanOn.P50Seconds = int(math.Round(median(runs)))
	it.RanOn.WaitSeconds = int(math.Round(median(waitsS)))
	if priced {
		week := billed * 7 / float64(days)
		it.RanOn.CostWeek = &week
	}
	wantOS, wantArch := splitSystem(waits.OSArchOf(aj[0]))
	for _, m := range machines {
		mArch := normArch(m.Arch)
		if (wantOS != "" && !strings.EqualFold(wantOS, m.OS)) || (wantArch != "" && wantArch != mArch) {
			continue
		}
		c := Candidate{MachineID: m.ID, Machine: m.Name, OS: m.OS, Arch: m.Arch, Online: m.Online}
		hist := pool[m.ID]
		c.Runs = len(hist)
		if len(hist) >= MinRuns {
			var r, q []float64
			for _, j := range hist {
				if v, ok := secs(j.StartedAt, j.CompletedAt); ok {
					r = append(r, v)
				}
				if v, ok := secs(j.CreatedAt, j.StartedAt); ok {
					q = append(q, v)
				}
			}
			if len(r) >= MinRuns && len(q) >= MinRuns && it.RanOn.P50Seconds > 0 {
				run, wait := int(math.Round(median(r))), int(math.Round(median(q)))
				change := run + wait - it.RanOn.P50Seconds - it.RanOn.WaitSeconds
				c.RunSeconds, c.WaitSeconds, c.ChangeSeconds = &run, &wait, &change
				if it.RanOn.CostWeek != nil {
					m := -*it.RanOn.CostWeek // the pool runs it for nothing the page can price
					c.ChangeMoneyWeek = &m
				}
			}
		}
		it.Candidates = append(it.Candidates, c)
	}
	sort.SliceStable(it.Candidates, func(i, k int) bool {
		a, b := it.Candidates[i], it.Candidates[k]
		if (a.ChangeSeconds != nil) != (b.ChangeSeconds != nil) {
			return a.ChangeSeconds != nil
		}
		if a.ChangeSeconds != nil && *a.ChangeSeconds != *b.ChangeSeconds {
			return *a.ChangeSeconds < *b.ChangeSeconds
		}
		return a.MachineID < b.MachineID
	})
	for _, c := range it.Candidates {
		if c.ChangeSeconds != nil {
			it.Known = true
			return it
		}
	}
	switch {
	case len(it.Candidates) == 0:
		it.UnknownReason = NoMatchingMachine
	case len(pool) == 0:
		it.UnknownReason = NoHistoryOnPool
	default:
		it.UnknownReason = TooFewRuns
	}
	return it
}

// splitSystem splits "linux-x64" into its parts; a part the labels did not name is "".
func splitSystem(k string) (osPart, arch string) {
	osPart, arch, _ = strings.Cut(k, "-")
	if strings.HasPrefix(osPart, "unknown") {
		osPart = ""
	}
	if osPart == "linux" || osPart == "windows" || osPart == "macos" || osPart == "" {
		return osPart, arch
	}
	return "", arch
}

func normArch(a string) string {
	switch strings.ToLower(a) {
	case "amd64", "x86_64", "x64":
		return "x64"
	case "arm64", "aarch64":
		return "arm64"
	}
	return strings.ToLower(a)
}
