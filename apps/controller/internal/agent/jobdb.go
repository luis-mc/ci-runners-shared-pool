package agent

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobdb"
)

// JobDatabase is the agent's side of the rule "A database for each job" on a
// native runner (runners R5.205). The runner's hooks call JobDBStart and
// JobDBStop over the agent socket (it satisfies hooks.JobDBClient). The agent,
// not the hook, runs the engine; the hook writes db.env in its own home.
type JobDatabase struct {
	Manager *jobdb.Manager
	// Running lists the runners that run a job now (Gate.Running); the sweep
	// at a start keeps their databases.
	Running func() []string
}

// JobDBStart sweeps the databases of dead jobs, then makes the database of this
// runner's job and returns the text of db.env.
func (d *JobDatabase) JobDBStart(ctx context.Context, runnerName string) (string, error) {
	live := map[string]bool{}
	if d.Running != nil {
		for _, r := range d.Running() {
			live[jobdb.Key(r)] = true
		}
	}
	mine := jobdb.Key(runnerName)
	// A sweep that fails does not stop the job: the leftover is a container,
	// not a reason to refuse the database.
	_ = d.Manager.Sweep(ctx, func(k string) bool { return live[k] && k != mine })
	a, err := d.Manager.Create(ctx, runnerName)
	if err != nil {
		return "", err
	}
	return a.Text, nil
}

// JobDBStop removes the database of the runner's job.
func (d *JobDatabase) JobDBStop(ctx context.Context, runnerName string) error {
	return d.Manager.Stop(ctx, runnerName, "")
}

// RunnerNames is the runner names of the running jobs, for JobDatabase.Running.
func RunnerNames(g *Gate) func() []string {
	return func() []string {
		var out []string
		for _, j := range g.Running() {
			if j.RunnerName != "" {
				out = append(out, j.RunnerName)
			}
		}
		return out
	}
}
