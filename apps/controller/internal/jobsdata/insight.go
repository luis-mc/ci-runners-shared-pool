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
