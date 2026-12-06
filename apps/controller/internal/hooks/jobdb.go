package hooks

import (
	"context"
	"fmt"
	"os"
	"path/filepath"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hygiene"
)

// The rule "A database for each job" on a native runner (runners R5.205). The
// controller put it in the runner's environment (hygiene.EnvJobDatabase). The
// job-started hook asks the agent for one database for this job and writes the
// old pool's db.env to the job's home; the job-completed hook asks the agent to
// remove the database and removes the file. The agent starts the database; a
// hook runs no container engine.

// dbEnvName is the file the job reads; the same name as the old pool.
const dbEnvName = "db.env"

func jobDatabaseOn(getenv func(string) string) bool { return getenv(hygiene.EnvJobDatabase) == "1" }

// jobHome is the home folder of the job's user, where db.env goes.
func jobHome(getenv func(string) string) string {
	if h := getenv("HOME"); h != "" {
		return h
	}
	return getenv("USERPROFILE")
}

// startJobDatabase returns 0 when the job has its database, and 1 after an
// ::error annotation when it could not be made: a job that needs a database
// fails here, in words, rather than in its first test.
func startJobDatabase(ctx context.Context, c Client, e Env, log func(string)) int {
	fail := func(why string) int {
		_, _ = fmt.Fprintln(e.Stdout, "::error title=crsp::The database for this job could not be started ("+why+"). Turn the rule A database for each job off, or fix the engine on this machine, then run the job again.")
		log("job-started: database for each job failed (" + why + ")")
		return 1
	}
	db, ok := c.(JobDBClient)
	if !ok {
		return fail("the agent cannot be reached")
	}
	home := jobHome(e.Getenv)
	if home == "" {
		return fail("the job has no home folder")
	}
	runner := e.Getenv("RUNNER_NAME")
	if runner == "" {
		return fail("the job has no runner name")
	}
	log("job-started: starting the database for this job")
	text, err := db.JobDBStart(ctx, runner)
	if err != nil {
		return fail(err.Error())
	}
	path := filepath.Join(home, dbEnvName)
	if err := os.WriteFile(path, []byte(text), 0o600); err != nil {
		_ = db.JobDBStop(context.WithoutCancel(ctx), runner)
		return fail("cannot write " + dbEnvName)
	}
	log("job-started: database ready, " + dbEnvName + " written to the job's home")
	return 0
}

// stopJobDatabase removes the file and asks the agent to remove the database.
// It never fails the hook: a database that stays is swept at the next start.
func stopJobDatabase(ctx context.Context, c Client, e Env, log func(string)) {
	if home := jobHome(e.Getenv); home != "" {
		if err := os.Remove(filepath.Join(home, dbEnvName)); err != nil && !os.IsNotExist(err) {
			log("job-completed: cannot remove " + dbEnvName + ": " + err.Error())
		}
	}
	db, ok := c.(JobDBClient)
	if !ok {
		log("job-completed: the agent cannot be reached; the database is removed at the next start")
		return
	}
	if err := db.JobDBStop(ctx, e.Getenv("RUNNER_NAME")); err != nil {
		log("job-completed: the database stays until the next start (" + err.Error() + ")")
		return
	}
	log("job-completed: database of this job removed")
}
