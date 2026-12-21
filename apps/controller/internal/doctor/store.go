package doctor

import (
	"context"
	"sort"
	"strconv"
	"sync"
	"time"
)

// RunState is where a run is.
type RunState string

// Run states.
const (
	Running RunState = "running"
	Done    RunState = "done"
	Failed  RunState = "failed"
	// Cancelled is a run the person stopped (LOOK492). The store keeps it as done with the checks that finished; only the
	// API and the engine's recent list say cancelled.
	Cancelled RunState = "cancelled"
)

// Trigger is what started a run.
type Trigger string

// Triggers.
const (
	TriggerWeb      Trigger = "web"
	TriggerCLI      Trigger = "cli"
	TriggerSchedule Trigger = "schedule"
	TriggerSystem   Trigger = "system"
)

// Run is one doctor run with its findings (spec 7.4).
type Run struct {
	ID         string
	Trigger    Trigger
	State      RunState
	Scope      Scope
	StartedBy  string
	StartedAt  time.Time
	FinishedAt time.Time
	Worst      Severity
	Counts     map[Severity]int
	Findings   []Finding
	// Checks are the ids of the checks the run covered (the scope's selection), so
	// a store can tell a check that reported nothing from one that was not run.
	Checks []string
	// Plan is the live view of the checks of the run, one entry a check with its own state (LOOK492). Not stored.
	Plan []PlanCheck
}

// PlanCheck is one check of a run and where it is.
type PlanCheck struct {
	ID    string
	State string // pending, running, done
	// RunningMS is how long a running check has run, set when the plan is read.
	RunningMS int64
}

// Store keeps runs and the latest finding per check and subject (spec 7.5).
// The SQLite adapter over doctor_runs, doctor_findings and doctor_state lives
// with the store feature; MemStore is the in-process one used by tests and by
// a controller before that adapter is wired.
type Store interface {
	// SaveRun inserts or replaces a run by ID. A run with state done also
	// updates the latest finding per check and subject.
	SaveRun(ctx context.Context, r Run) error
	// GetRun returns a run with its findings.
	GetRun(ctx context.Context, id string) (Run, bool, error)
	// Latest returns the latest finding per check and subject, worst first,
	// filtered by severity and group when set, and when the newest run ended.
	Latest(ctx context.Context, severity Severity, group Group) ([]Finding, time.Time, error)
}

// MemStore is an in-memory Store.
type MemStore struct {
	mu     sync.Mutex
	runs   map[string]Run
	latest map[[3]string]Finding
	last   time.Time
	// covered is when the newest done run that covered a check began: per check
	// for a run of the whole fleet, per check and subject for a run limited to machines or repositories.
	covered map[[3]string]time.Time
}

// NewMemStore makes an empty MemStore.
func NewMemStore() *MemStore {
	return &MemStore{runs: map[string]Run{}, latest: map[[3]string]Finding{}, covered: map[[3]string]time.Time{}}
}

var _ Store = (*MemStore)(nil)

// SaveRun implements Store.
func (m *MemStore) SaveRun(_ context.Context, r Run) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	r.Findings = append([]Finding(nil), r.Findings...)
	m.runs[r.ID] = r
	if r.State == Done {
		for _, f := range r.Findings {
			m.latest[[3]string{f.Check, f.Subject.Kind, f.Subject.ID}] = f
		}
		m.markCovered(r)
		if r.FinishedAt.After(m.last) {
			m.last = r.FinishedAt
		}
	}
	return nil
}

// GetRun implements Store.
func (m *MemStore) GetRun(_ context.Context, id string) (Run, bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	r, ok := m.runs[id]
	r.Findings = append([]Finding(nil), r.Findings...)
	return r, ok, nil
}

// Latest implements Store.
func (m *MemStore) Latest(_ context.Context, severity Severity, group Group) ([]Finding, time.Time, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []Finding
	for _, f := range m.latest {
		if severity != "" && f.Severity != severity {
			continue
		}
		if group != "" && GroupOf(f.Check) != group {
			continue
		}
		out = append(out, f)
	}
	SortFindings(out)
	return out, m.last, nil
}

// GroupOf is the group of a check ID: the part before the first dot.
func GroupOf(checkID string) Group {
	for i := 0; i < len(checkID); i++ {
		if checkID[i] == '.' {
			return Group(checkID[:i])
		}
	}
	return Group(checkID)
}

// SortFindings orders worst first, then by check, subject name and ID.
func SortFindings(fs []Finding) {
	sort.SliceStable(fs, func(i, j int) bool {
		a, b := fs[i], fs[j]
		if a.Severity.Rank() != b.Severity.Rank() {
			return a.Severity.Rank() > b.Severity.Rank()
		}
		if a.Check != b.Check {
			return a.Check < b.Check
		}
		if a.Subject.Name != b.Subject.Name {
			return a.Subject.Name < b.Subject.Name
		}
		return a.Subject.ID < b.Subject.ID
	})
}

// Forget drops the latest finding of a check and subject, for a check that no
// longer reports it after a fix (CRSP608). Other stores may leave it to the next full run.
func (m *MemStore) Forget(_ context.Context, check, kind, id string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.latest, [3]string{check, kind, id})
}

// Forgetter is the optional part of a Store that can drop a stale finding.
type Forgetter interface {
	Forget(ctx context.Context, check, kind, id string)
}

func (m *MemStore) markCovered(r Run) {
	set := func(k [3]string) {
		if r.StartedAt.After(m.covered[k]) {
			m.covered[k] = r.StartedAt
		}
	}
	for _, c := range r.Checks {
		if len(r.Scope.Machines) == 0 && len(r.Scope.Repositories) == 0 {
			set([3]string{c})
			continue
		}
		for _, id := range r.Scope.Machines {
			set([3]string{c, "machine", id})
		}
		for _, id := range r.Scope.Repositories {
			set([3]string{c, "repository", strconv.FormatInt(id, 10)})
		}
	}
}

// CoveredSince says when the newest done run that covered the check and subject began;
// the zero time means no run did.
func (m *MemStore) CoveredSince(_ context.Context, check, kind, id string) time.Time {
	m.mu.Lock()
	defer m.mu.Unlock()
	a, b := m.covered[[3]string{check}], m.covered[[3]string{check, kind, id}]
	if b.After(a) {
		return b
	}
	return a
}

// Coverer is the optional part of a Store that knows which runs covered a check (CRSP618).
type Coverer interface {
	CoveredSince(ctx context.Context, check, kind, id string) time.Time
}
