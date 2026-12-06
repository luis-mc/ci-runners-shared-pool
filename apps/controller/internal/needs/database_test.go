package needs

import (
	"strings"
	"testing"
)

const dbWorkflow = "jobs:\n  t:\n    runs-on: [self-hosted, linux]\n    steps:\n      - run: |\n          . \"$HOME/db.env\"\n          make\n  s:\n    runs-on: [self-hosted, linux]\n    services:\n      db:\n        image: postgres:16\n    steps:\n      - run: make\n"

func databaseResults(t *testing.T, repo Repo) map[string]Result {
	t.Helper()
	rec := Scan(map[string][]byte{".github/workflows/w.yml": []byte(dbWorkflow)}, nil)
	out := map[string]Result{}
	for _, r := range Match(rec, linuxPool(), repo) {
		if r.Database != "" {
			out[r.Database] = r
		}
	}
	return out
}

// R5.204 (CRSP651): the Review warns when jobs expect a database the profile
// does not give.
func TestReviewWarnsWhenTheProfileHasNoDatabase(t *testing.T) {
	got := databaseResults(t, Repo{PoolOn: true})
	env, svc := got[DatabaseEnv], got[DatabaseServices]
	if env.Status != NeedsFix || env.Action != ActChangeWorkflow || !strings.Contains(env.Problem, "db.env") ||
		!strings.Contains(env.Problem, "postgres service") || len(env.Jobs) != 1 || env.Jobs[0].Job != "t" {
		t.Errorf("db_env %+v", env)
	}
	if svc.Status != NeedsFix || !strings.Contains(svc.Problem, "do not run services: containers") ||
		!strings.Contains(svc.Problem, "Give the profile the postgres service") || svc.Jobs[0].Job != "s" {
		t.Errorf("services %+v", svc)
	}
}

func TestReviewDatabaseWithTheProfileService(t *testing.T) {
	got := databaseResults(t, Repo{PoolOn: true, Database: true})
	if got[DatabaseEnv].Status != Ready {
		t.Errorf("db_env %+v", got[DatabaseEnv])
	}
	// A services: block still gets nothing on a pool runner, so it stays a warning.
	if svc := got[DatabaseServices]; svc.Status != NeedsFix || !strings.Contains(svc.Problem, "add a step that runs `crsp services-env`") {
		t.Errorf("services %+v", svc)
	}
}

func TestNoDatabaseNeedWithoutDatabaseJobs(t *testing.T) {
	rec := Scan(map[string][]byte{"w.yml": []byte("jobs:\n  t:\n    runs-on: [self-hosted, linux]\n    steps:\n      - run: make\n")}, nil)
	for _, n := range rec.Needs {
		if n.Database != "" {
			t.Fatalf("unexpected %+v", n)
		}
	}
}
