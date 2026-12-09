// Package analytics answers the Analytics page of the console (docs/features/ci-run-insights, CRSP752): the
// suggestions with the state the owner gave them, the jobs that could run elsewhere, and the failures by cause.
// Everything is read from the job history and the findings the controller already keeps; the only thing this
// package stores is the state of a suggestion (applied, hidden until, shown again).
package analytics

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights/trends"
)

// Errors of the state changes.
var (
	ErrNotFound = errors.New("no such suggestion")
	ErrConflict = errors.New("the suggestion is not in a state that allows this")
	ErrBadDays  = errors.New("days must be 1, 7, 14, 30 or 90")
)

// MinRuns is how many runs of a job on a machine the pool needs before crsp gives numbers for it.
const MinRuns = 5

// State is the state of a suggestion.
type State string

// States.
const (
	Open    State = "open"
	Applied State = "applied"
	Hidden  State = "hidden"
)

// Stored is the saved state of one suggestion. Absent (no row) means open.
type Stored struct {
	ID          string
	State       State // Applied or Hidden
	HiddenUntil time.Time
	AppliedAt   time.Time
}

// StateStore keeps the state of suggestions. Implemented over internal/store.
type StateStore interface {
	Get(ctx context.Context, id string) (Stored, bool, error)
	All(ctx context.Context) (map[string]Stored, error)
	Put(ctx context.Context, s Stored, now time.Time) error
	Delete(ctx context.Context, id string) error
}

// Machine is a pool machine a job could be given to.
type Machine struct {
	ID, Name, OS, Arch string
	Online             bool
}

// Machines lists the machines of the pool.
type Machines interface {
	PoolMachines(ctx context.Context) ([]Machine, error)
}

// Options are the inputs of Service. Findings, State and Jobs are needed by the routes that use them.
type Options struct {
	Findings insights.FindingStore
	State    StateStore
	Jobs     insights.JobSource
	Machines Machines
	// PerMinute is the price of one billed minute of a GitHub-hosted runner of the system ("linux", "windows",
	// "macos"); nil or ok false means no price.
	PerMinute func(ctx context.Context, os string) (float64, bool)
	Now       func() time.Time
}

// Service answers the Analytics routes.
type Service struct{ o Options }

// New returns the service.
func New(o Options) *Service { return &Service{o: o} }

func (s *Service) now() time.Time {
	if s.o.Now != nil {
		return s.o.Now().UTC()
	}
	return time.Now().UTC()
}

func (s *Service) window(days int) (insights.Window, error) {
	if !insights.ValidDays(days) {
		return insights.Window{}, ErrBadDays
	}
	n := s.now()
	return insights.Window{From: n.Add(-time.Duration(days) * 24 * time.Hour), To: n}, nil
}

// ---------------------------------------------------------------------------------------------------------------
// Suggestions

// Kind is the kind of a suggestion, as the page words it.
type Kind string

// Kinds.
const (
	KindSecondMachine Kind = "second_machine"
	KindCache         Kind = "cache"
	KindMoveJob       Kind = "move_job"
	KindFlakyTest     Kind = "flaky_test"
	KindSlots         Kind = "slots"
	KindOther         Kind = "other"
)

// KindOf maps a finding kind to the suggestion kind.
func KindOf(k insights.Kind) Kind {
	switch k {
	case insights.KindPoolSize:
		return KindSecondMachine
	case insights.KindWorkflowCache:
		return KindCache
	case insights.KindIdleNextToQueue, insights.KindHousekeepingLane:
		return KindMoveJob
	case insights.KindTestFlaky:
		return KindFlakyTest
	case insights.KindRepoSlots:
		return KindSlots
	}
	return KindOther
}

// Suggestion is one suggestion with its state.
type Suggestion struct {
	ID          string
	Kind        Kind
	Title       string
	Why         string
	Repository  string
	Subject     string
	MinutesWeek int
	Jobs        int // finished jobs the basis read; 0 when unknown
	From, To    time.Time
	Confidence  string // high, medium, low
	Action      insights.ActionKind
	FindingID   int64
	State       State
	HiddenUntil time.Time
	AppliedAt   time.Time
	FirstSeen   time.Time
	LastSeen    time.Time
}

// SuggestionList is the answer of Suggestions.
type SuggestionList struct {
	Items       []Suggestion
	OpenCount   int
	OpenMinutes int
	EnoughData  bool
	Generated   time.Time
}

// IDOf is the id of the suggestion made from a finding.
func IDOf(findingID int64) string { return fmt.Sprintf("finding-%d", findingID) }

func findingIDOf(id string) (int64, bool) {
	var n int64
	rest, ok := strings.CutPrefix(id, "finding-")
	if !ok || rest == "" {
		return 0, false
	}
	for _, c := range rest {
		if c < '0' || c > '9' || n > 1<<50 {
			return 0, false
		}
		n = n*10 + int64(c-'0')
	}
	return n, true
}

func confidenceOf(minutes int, jobs int) string {
	switch {
	case jobs >= 200 && minutes >= 60:
		return "high"
	case jobs >= 50:
		return "medium"
	}
	return "low"
}

func stateAt(st Stored, ok bool, now time.Time) (State, time.Time, time.Time) {
	switch {
	case !ok:
		return Open, time.Time{}, time.Time{}
	case st.State == Applied:
		return Applied, time.Time{}, st.AppliedAt
	case st.State == Hidden && st.HiddenUntil.After(now):
		return Hidden, st.HiddenUntil, time.Time{}
	}
	return Open, time.Time{}, time.Time{} // a hide that ended: shown again
}

func countDone(jobs []insights.JobFact) int {
	n := 0
	for _, j := range jobs {
		if !j.CompletedAt.IsZero() {
			n++
		}
	}
	return n
}

// Suggestions lists the open findings of the pool as suggestions, hidden ones included, newest saving first.
func (s *Service) Suggestions(ctx context.Context, days int) (SuggestionList, error) {
	w, err := s.window(days)
	if err != nil {
		return SuggestionList{}, err
	}
	if s.o.Findings == nil || s.o.State == nil {
		return SuggestionList{}, errors.New("analytics: suggestions need findings and a state store")
	}
	var done int
	if s.o.Jobs != nil {
		jobs, err := s.o.Jobs.JobsBetween(ctx, w, 0)
		if err != nil {
			return SuggestionList{}, fmt.Errorf("analytics: read jobs: %w", err)
		}
		done = countDone(jobs)
	}
	states, err := s.o.State.All(ctx)
	if err != nil {
		return SuggestionList{}, err
	}
	out := SuggestionList{Items: []Suggestion{}, EnoughData: done >= 50, Generated: w.To}
	seen := map[int64]bool{}
	for _, hidden := range []bool{false, true} {
		cursor := ""
		for {
			items, _, next, err := s.o.Findings.List(ctx, insights.Filter{Hidden: hidden, Limit: 200, Cursor: cursor})
			if err != nil {
				return SuggestionList{}, fmt.Errorf("analytics: list findings: %w", err)
			}
			for _, f := range items {
				if seen[f.ID] {
					continue
				}
				seen[f.ID] = true
				id := IDOf(f.ID)
				st, ok := states[id]
				state, until, at := stateAt(st, ok, w.To)
				out.Items = append(out.Items, Suggestion{
					ID: id, Kind: KindOf(f.Kind), Title: f.Title, Why: f.Fix, Repository: f.Repository, Subject: f.Subject,
					MinutesWeek: f.MinutesSavedWeek, Jobs: done, From: w.From, To: w.To, Confidence: confidenceOf(f.MinutesSavedWeek, done),
					Action: f.Action, FindingID: f.ID, State: state, HiddenUntil: until, AppliedAt: at, FirstSeen: f.FirstSeen, LastSeen: f.LastSeen})
				if state == Open {
					out.OpenCount++
					out.OpenMinutes += f.MinutesSavedWeek
				}
			}
			if next == "" {
				break
			}
			cursor = next
		}
	}
	sort.SliceStable(out.Items, func(i, k int) bool {
		a, b := out.Items[i], out.Items[k]
		if a.MinutesWeek != b.MinutesWeek {
			return a.MinutesWeek > b.MinutesWeek
		}
		return a.ID < b.ID
	})
	return out, nil
}

// find returns the suggestion by id from the current list.
func (s *Service) find(ctx context.Context, id string) (Suggestion, error) {
	if _, ok := findingIDOf(id); !ok {
		return Suggestion{}, ErrNotFound
	}
	l, err := s.Suggestions(ctx, 14)
	if err != nil {
		return Suggestion{}, err
	}
	for _, x := range l.Items {
		if x.ID == id {
			return x, nil
		}
	}
	return Suggestion{}, ErrNotFound
}

// Apply records that the suggestion was applied. ErrConflict when it is hidden.
func (s *Service) Apply(ctx context.Context, id string) (Suggestion, error) {
	x, err := s.find(ctx, id)
	if err != nil {
		return Suggestion{}, err
	}
	switch x.State {
	case Hidden:
		return Suggestion{}, ErrConflict
	case Applied:
		return x, nil
	}
	now := s.now()
	if err := s.o.State.Put(ctx, Stored{ID: id, State: Applied, AppliedAt: now}, now); err != nil {
		return Suggestion{}, err
	}
	x.State, x.AppliedAt = Applied, now
	return x, nil
}

// HideFor is how long a hide lasts.
const HideFor = 7 * 24 * time.Hour

// Hide hides the suggestion for 7 days. ErrConflict when it is applied.
func (s *Service) Hide(ctx context.Context, id string) (Suggestion, error) {
	x, err := s.find(ctx, id)
	if err != nil {
		return Suggestion{}, err
	}
	if x.State == Applied {
		return Suggestion{}, ErrConflict
	}
	now := s.now()
	until := now.Add(HideFor)
	if err := s.o.State.Put(ctx, Stored{ID: id, State: Hidden, HiddenUntil: until}, now); err != nil {
		return Suggestion{}, err
	}
	x.State, x.HiddenUntil = Hidden, until
	return x, nil
}

// Show shows a hidden suggestion again. ErrConflict when it is not hidden now.
func (s *Service) Show(ctx context.Context, id string) (Suggestion, error) {
	x, err := s.find(ctx, id)
	if err != nil {
		return Suggestion{}, err
	}
	if x.State != Hidden {
		return Suggestion{}, ErrConflict
	}
	if err := s.o.State.Delete(ctx, id); err != nil {
		return Suggestion{}, err
	}
	x.State, x.HiddenUntil = Open, time.Time{}
	return x, nil
}

// ---------------------------------------------------------------------------------------------------------------
// Failure causes

// Runner detail reasons.
const (
	ReasonRunnerLost     = "runner_lost"
	ReasonMachineOffline = "machine_offline"
	ReasonSetupStep      = "setup_step"
)

// Count is a reason and its jobs.
type Count struct {
	Reason string
	Jobs   int
}

// CauseRow is one cause with its jobs.
type CauseRow struct {
	Cause  string
	Jobs   int
	Share  float64
	Detail []Count // runner only
	Reruns Reruns
}

// Reruns is what happened when the failed jobs of one cause were run again (a later attempt of the same run and job).
type Reruns struct {
	Failed int // failed jobs of the cause that have a later attempt
	Passed int // of those, how many had a later attempt that passed
	// LastResult and LastAt are the newest re-run of the cause (empty and zero when none was run).
	LastResult string
	LastAt     time.Time
}

type attemptKey struct {
	repo, run int64
	ident     string
}

// rerunIndex groups the attempts of every job by run and job identity, so a failed attempt finds its later ones.
func rerunIndex(jobs []insights.JobFact) map[attemptKey][]insights.JobFact {
	idx := map[attemptKey][]insights.JobFact{}
	for _, j := range jobs {
		k := attemptKey{j.RepositoryID, j.RunID, j.JobIdent}
		idx[k] = append(idx[k], j)
	}
	return idx
}

// add counts the re-runs of failed attempt j into r.
func (r *Reruns) add(j insights.JobFact, idx map[attemptKey][]insights.JobFact) {
	var last *insights.JobFact
	passed := false
	for _, a := range idx[attemptKey{j.RepositoryID, j.RunID, j.JobIdent}] {
		if a.RunAttempt <= j.RunAttempt {
			continue
		}
		if a.Result == "success" {
			passed = true
		}
		if last == nil || a.RunAttempt > last.RunAttempt {
			a := a
			last = &a
		}
	}
	if last == nil {
		return
	}
	r.Failed++
	if passed {
		r.Passed++
	}
	at := last.CompletedAt
	if at.IsZero() {
		at = last.CreatedAt
	}
	if at.After(r.LastAt) {
		r.LastAt, r.LastResult = at, last.Result
	}
}

// RepoCauses is the failures of one repository by cause.
type RepoCauses struct {
	Repository                     string
	Code, Flaky, Runner, Cancelled int
}

// Causes is the answer of FailureCauses.
type Causes struct {
	Days        int
	TotalFailed int
	Causes      []CauseRow
	ByRepo      []RepoCauses
	Generated   time.Time
}

// runnerReason says why a job counted as a runner failure.
func runnerReason(j insights.JobFact) string {
	wr := strings.ToLower(j.WaitReason)
	switch {
	case j.Result == "lost", strings.Contains(wr, "lost"):
		return ReasonRunnerLost
	case strings.Contains(wr, "offline"):
		return ReasonMachineOffline
	}
	return ReasonSetupStep // timed out before the job ever started
}

// FailureCauses splits the failed jobs of the range by cause.
func (s *Service) FailureCauses(ctx context.Context, days int) (Causes, error) {
	w, err := s.window(days)
	if err != nil {
		return Causes{}, err
	}
	if s.o.Jobs == nil {
		return Causes{}, errors.New("analytics: failure causes need the job history")
	}
	// Read a longer span so a retry that passed after the range still marks the failure flaky.
	jobs, err := s.o.Jobs.JobsBetween(ctx, insights.Window{From: w.From, To: w.To.Add(24 * time.Hour)}, 0)
	if err != nil {
		return Causes{}, fmt.Errorf("analytics: read jobs: %w", err)
	}
	out := Causes{Days: days, Generated: w.To, Causes: []CauseRow{}, ByRepo: []RepoCauses{}}
	counts := map[string]int{}
	detail := map[string]int{}
	repos := map[string]*RepoCauses{}
	reruns := map[string]*Reruns{}
	idx := rerunIndex(jobs)
	for _, c := range trends.Classify(jobs) {
		if c.Job.CompletedAt.Before(w.From) || c.Job.CompletedAt.After(w.To) {
			continue
		}
		counts[c.Cause]++
		out.TotalFailed++
		rr := reruns[c.Cause]
		if rr == nil {
			rr = &Reruns{}
			reruns[c.Cause] = rr
		}
		rr.add(c.Job, idx)
		r := repos[c.Job.Repository]
		if r == nil {
			r = &RepoCauses{Repository: c.Job.Repository}
			repos[c.Job.Repository] = r
		}
		switch c.Cause {
		case trends.CauseCode:
			r.Code++
		case trends.CauseFlaky:
			r.Flaky++
		case trends.CauseRunner:
			r.Runner++
			detail[runnerReason(c.Job)]++
		case trends.CauseCancelled:
			r.Cancelled++
		}
	}
	for _, c := range trends.Causes {
		row := CauseRow{Cause: c, Jobs: counts[c]}
		if rr := reruns[c]; rr != nil {
			row.Reruns = *rr
		}
		if out.TotalFailed > 0 {
			row.Share = float64(row.Jobs) / float64(out.TotalFailed)
		}
		if c == trends.CauseRunner {
			for _, r := range []string{ReasonRunnerLost, ReasonMachineOffline, ReasonSetupStep} {
				if detail[r] > 0 {
					row.Detail = append(row.Detail, Count{Reason: r, Jobs: detail[r]})
				}
			}
		}
		out.Causes = append(out.Causes, row)
	}
	for _, r := range repos {
		out.ByRepo = append(out.ByRepo, *r)
	}
	sort.Slice(out.ByRepo, func(i, k int) bool {
		a, b := out.ByRepo[i], out.ByRepo[k]
		ta, tb := a.Code+a.Flaky+a.Runner+a.Cancelled, b.Code+b.Flaky+b.Runner+b.Cancelled
		if ta != tb {
			return ta > tb
		}
		return a.Repository < b.Repository
	})
	return out, nil
}
