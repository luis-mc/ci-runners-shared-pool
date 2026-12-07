package jobsdata

import (
	"context"
	"time"
)

// The optional readers of the CRSP728 insight APIs. The SQLite store implements them beside Reader; a Reader that
// does not leaves the routes answering 501 (find them with As).

// LastRun is the result of one finished run, for the strip of results of a repository.
type LastRun struct {
	RunID     int64
	Attempt   int
	Result    Result
	CreatedAt time.Time
}

// RepoActivity is what one repository is doing now and how its latest runs ended.
type RepoActivity struct {
	RepositoryID int64
	Repository   string
	// RunsActive have a job running; RunsWaiting have only queued jobs left.
	RunsActive, RunsWaiting  int
	JobsRunning, JobsWaiting int
	// JobsFinished completed in the window; JobsFailed is the part that failed, timed out or was lost.
	JobsFinished, JobsFailed int
	// Last is the last finished runs, newest first, at most LastRunsKept.
	Last []LastRun
}

// LastRunsKept is how many finished runs a repository's strip holds.
const LastRunsKept = 10

// ActivityReader reads the activity of every repository that has runs.
type ActivityReader interface {
	// RepositoryActivity gives the repositories with runs, busiest first, at most limit (0 is no limit), only
	// repositoryID when it is not 0. total counts the repositories before limit. Finished jobs count from since.
	RepositoryActivity(ctx context.Context, since time.Time, repositoryID int64, limit int) (rows []RepoActivity, total int, err error)
}

// FilterMeta is the text a runs list can be narrowed by besides the filters of RunFilter.
type FilterMeta struct {
	// Q is free text: found in the run's title, workflow name, branch, actor, repository or head commit.
	Q string
	// WorkflowName and Actor match exactly (case-insensitive).
	WorkflowName, Actor string
}

// LoadAtStart is how loaded the machine was when a job took its slot, in percent of the machine. A value the
// agent did not know is nil, never 0.
type LoadAtStart struct {
	CPUPct, MemoryPct *float64
	At                time.Time
}

// JobUsage is what crsp recorded about a job beyond GitHub's own facts (CRSP728). A field is nil when it was
// not recorded: jobs from before the table, jobs that took no slot of a pool machine, readers with no count.
type JobUsage struct {
	Load *LoadAtStart
	// DiskWrittenBytes is what the job wrote to disk, as the agent counted it when the job ended.
	DiskWrittenBytes *int64
}

// UsageWriter is the optional half of a Writer that stores JobUsage. A nil field leaves the stored value.
type UsageWriter interface {
	SetJobUsage(ctx context.Context, jobID int64, u JobUsage) error
}

// UsageReader is the optional half of a Reader that reads JobUsage; found is false when none was recorded.
type UsageReader interface {
	GetJobUsage(ctx context.Context, jobID int64) (u JobUsage, found bool, err error)
}
