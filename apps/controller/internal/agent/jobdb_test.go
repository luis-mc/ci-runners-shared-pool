package agent_test

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobdb"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
)

// dbEngine is a container engine that runs nothing; it keeps the containers a
// fake `docker run` made, by job key. The host engine is never used.
type dbEngine struct{ containers map[string]string }

func (f *dbEngine) Run(_ context.Context, _ map[string]string, args ...string) (jobsvc.Result, error) {
	if f.containers == nil {
		f.containers = map[string]string{}
	}
	switch args[0] {
	case "run":
		var name, job string
		for i, a := range args {
			if a == "--name" {
				name = args[i+1]
			}
			if strings.HasPrefix(a, jobdb.LabelJob+"=") {
				job = strings.TrimPrefix(a, jobdb.LabelJob+"=")
			}
		}
		f.containers[name] = job
	case "port":
		return jobsvc.Result{Stdout: "127.0.0.1:49153\n"}, nil
	case "ps":
		want := ""
		for _, a := range args {
			if strings.HasPrefix(a, "label="+jobdb.LabelJob+"=") {
				want = strings.TrimPrefix(a, "label="+jobdb.LabelJob+"=")
			}
		}
		var out []string
		for n, job := range f.containers {
			if want == "" {
				out = append(out, job)
			} else if job == want {
				out = append(out, n)
			}
		}
		return jobsvc.Result{Stdout: strings.Join(out, "\n")}, nil
	case "rm":
		for _, id := range args[3:] {
			delete(f.containers, id)
		}
	}
	return jobsvc.Result{}, nil
}

func newJobDatabase(f *dbEngine, running ...string) *agent.JobDatabase {
	return &agent.JobDatabase{
		Manager: &jobdb.Manager{Engine: f, Rand: strings.NewReader(strings.Repeat("x", 4096)), Tries: 1},
		Running: func() []string { return running },
	}
}

// R5.205: a start gives the text of db.env, sweeps the databases of dead jobs
// and keeps those of runners that run a job now.
func TestJobDatabaseStartSweepsDeadJobsOnly(t *testing.T) {
	f := &dbEngine{containers: map[string]string{
		"crsp-jobdb-dead": "dead", "crsp-jobdb-busy": "busy", "crsp-jobdb-pool-1": "pool-1",
	}}
	d := newJobDatabase(f, "busy", "pool-1")
	text, err := d.JobDBStart(context.Background(), "pool-1")
	if err != nil {
		t.Fatal(err)
	}
	for _, k := range []string{"PGHOST=127.0.0.1", "PGPORT=49153", "PGPASSWORD="} {
		if !strings.Contains(text, k) {
			t.Fatalf("db.env %q lacks %s", text, k)
		}
	}
	if _, ok := f.containers["crsp-jobdb-dead"]; ok {
		t.Fatal("the dead job's database stays")
	}
	if _, ok := f.containers["crsp-jobdb-busy"]; !ok {
		t.Fatal("the database of a job that runs was removed")
	}
	if len(f.containers) != 2 {
		t.Fatalf("containers %v: one database for the runner's job, never two", f.containers)
	}
}

// R5.205: a stop removes the runner's database and no other.
func TestJobDatabaseStopRemovesOnlyThisRunnersDatabase(t *testing.T) {
	f := &dbEngine{containers: map[string]string{"crsp-jobdb-pool-1": "pool-1", "crsp-jobdb-pool-2": "pool-2"}}
	if err := newJobDatabase(f).JobDBStop(context.Background(), "pool-1"); err != nil {
		t.Fatal(err)
	}
	if _, ok := f.containers["crsp-jobdb-pool-1"]; ok || len(f.containers) != 1 {
		t.Fatalf("containers %v", f.containers)
	}
}
