package jobsdata

import (
	"context"
	"time"
)

// The reader behind the recommendations route (CRSP730). It hands the rules plain facts; the rules and their
// thresholds live in the api package.

// MachineFact is how busy and how present one machine was.
type MachineFact struct {
	ID, Name string
	// Online and LastSeen are as the machine row says; LastSeen is zero when never seen.
	Online   bool
	LastSeen time.Time
	// Samples are the load samples since the start of the load window; BusySamples are those at or over the
	// busy line (CPU or memory, as the reader was asked).
	Samples, BusySamples int
}

// RepoWaitFact is how long the jobs of one repository waited for a runner.
type RepoWaitFact struct {
	RepositoryID int64
	Repository   string
	// Waits are the seconds between queued and started of its jobs that finished in the window, at most
	// WaitRowsKept rows over all repositories (newest first).
	Waits []float64
}

// RunnerFact is a persistent runner and when it last ran a job.
type RunnerFact struct {
	ID, Name, MachineID, MachineName string
	// Created is when the runner was made; LastJob is when its last job finished, zero when it never ran one.
	Created, LastJob time.Time
}

// WaitRowsKept bounds the finished jobs read for the wait rule.
const WaitRowsKept = 5000

// PoolFacts is everything the recommendation rules read.
type PoolFacts struct {
	Machines []MachineFact
	Waits    []RepoWaitFact
	Runners  []RunnerFact
}

// PoolFactsQuery says what to read.
type PoolFactsQuery struct {
	Now time.Time
	// LoadSince starts the machine load window; BusyCPUPct and BusyMemPct are the busy line of a sample.
	LoadSince              time.Time
	BusyCPUPct, BusyMemPct float64
	// WaitSince starts the wait window.
	WaitSince time.Time
	// RunnerIdleBefore: persistent idle runners whose last job (or creation) is before this are returned.
	RunnerIdleBefore time.Time
}

// RecommendationReader reads the facts of the recommendation rules.
type RecommendationReader interface {
	PoolFacts(ctx context.Context, q PoolFactsQuery) (PoolFacts, error)
}
