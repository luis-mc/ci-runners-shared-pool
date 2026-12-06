package jobdb_test

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobdb"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
)

// fakeEngine is a container engine that runs nothing: it records every call
// and keeps the containers a fake `docker run` made. The host engine is never used.
type fakeEngine struct {
	calls      []string
	containers map[string]string // name -> job key label
	secrets    []map[string]string
	unhealthy  int // pg_isready fails this many times first
	runFails   bool
}

func (f *fakeEngine) Run(_ context.Context, secretEnv map[string]string, args ...string) (jobsvc.Result, error) {
	f.calls = append(f.calls, strings.Join(args, " "))
	if f.containers == nil {
		f.containers = map[string]string{}
	}
	switch args[0] {
	case "run":
		if f.runFails {
			return jobsvc.Result{ExitCode: 125, Stderr: "no such image; password " + secretEnv["POSTGRES_PASSWORD"]}, nil
		}
		f.secrets = append(f.secrets, secretEnv)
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
		return jobsvc.Result{Stdout: "abc123\n"}, nil
	case "port":
		return jobsvc.Result{Stdout: "127.0.0.1:49153\n"}, nil
	case "exec":
		if f.unhealthy > 0 {
			f.unhealthy--
			return jobsvc.Result{ExitCode: 2, Stdout: "no response"}, nil
		}
		return jobsvc.Result{Stdout: "accepting connections"}, nil
	case "ps":
		var out []string
		want := ""
		for _, a := range args {
			if strings.HasPrefix(a, "label="+jobdb.LabelJob+"=") {
				want = strings.TrimPrefix(a, "label="+jobdb.LabelJob+"=")
			}
		}
		for n, job := range f.containers {
			switch {
			case want != "" && job == want:
				out = append(out, n)
			case want == "":
				out = append(out, job)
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

func newManager(f *fakeEngine) *jobdb.Manager {
	return &jobdb.Manager{Engine: f, Rand: strings.NewReader(strings.Repeat("a", 4096)), Tries: 3,
		Wait: func(context.Context, time.Duration) error { return nil }}
}

// R5.205: start makes one database for the job and writes db.env with the old
// pool's keys, readable by its owner only.
func TestStartWritesTheOldPoolKeys(t *testing.T) {
	f := &fakeEngine{}
	m := newManager(f)
	home := t.TempDir()
	var learned []string
	m.Learn = func(s string) { learned = append(learned, s) }
	acc, err := m.Start(context.Background(), "Runner 7", home)
	if err != nil {
		t.Fatal(err)
	}
	if acc.Path != filepath.Join(home, "db.env") || acc.Host != "127.0.0.1" || acc.Port != "49153" {
		t.Fatalf("access %+v", acc)
	}
	b, err := os.ReadFile(acc.Path)
	if err != nil {
		t.Fatal(err)
	}
	text := string(b)
	for _, key := range []string{"DATABASE_URL", "PGHOST", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE"} {
		if !strings.Contains(text, key+"=") {
			t.Errorf("db.env misses %q:\n%s", key, text)
		}
	}
	for _, line := range []string{"PGHOST=127.0.0.1", "PGPORT=49153", "PGUSER=crsp", "PGDATABASE=crsp"} {
		if !strings.Contains(text, line+"\n") {
			t.Errorf("db.env misses the line %q", line)
		}
	}
	if fi, _ := os.Stat(acc.Path); runtime.GOOS != "windows" && fi.Mode().Perm() != 0o600 { // Windows has no Unix modes
		t.Errorf("mode %v", fi.Mode())
	}
	if len(learned) != 1 || !strings.Contains(text, learned[0]) {
		t.Errorf("the password must be learned for the log mask: %v", learned)
	}
	if len(f.containers) != 1 || f.containers["crsp-jobdb-runner-7"] != "runner-7" {
		t.Fatalf("containers %v", f.containers)
	}
	for _, c := range f.calls {
		if strings.Contains(c, learned[0]) {
			t.Fatalf("the password is in an engine argument: %s", c)
		}
	}
	published := false
	for _, c := range f.calls {
		if strings.HasPrefix(c, "run ") && strings.Contains(c, "-p 127.0.0.1::5432") {
			published = true
		}
	}
	if !published {
		t.Errorf("the database must be published on loopback only: %v", f.calls)
	}
}

// One database per job, never shared: a second job gets its own, with its own
// password; a second start of the same job replaces its database.
func TestOneDatabasePerJob(t *testing.T) {
	f := &fakeEngine{}
	m := newManager(f)
	m.Rand = nil // real random passwords
	a, b := t.TempDir(), t.TempDir()
	if _, err := m.Start(context.Background(), "runner-a", a); err != nil {
		t.Fatal(err)
	}
	if _, err := m.Start(context.Background(), "runner-b", b); err != nil {
		t.Fatal(err)
	}
	if len(f.containers) != 2 {
		t.Fatalf("containers %v", f.containers)
	}
	if f.secrets[0]["POSTGRES_PASSWORD"] == f.secrets[1]["POSTGRES_PASSWORD"] {
		t.Fatal("two jobs share a password")
	}
	if _, err := m.Start(context.Background(), "runner-a", a); err != nil || len(f.containers) != 2 {
		t.Fatalf("restart %v %v", err, f.containers)
	}
}

// The database goes when the job ends, with its db.env.
func TestStopRemovesTheDatabaseAndTheFile(t *testing.T) {
	f := &fakeEngine{}
	m := newManager(f)
	home := t.TempDir()
	if _, err := m.Start(context.Background(), "runner-a", home); err != nil {
		t.Fatal(err)
	}
	if err := m.Stop(context.Background(), "runner-a", home); err != nil {
		t.Fatal(err)
	}
	if len(f.containers) != 0 {
		t.Fatalf("left %v", f.containers)
	}
	if _, err := os.Stat(filepath.Join(home, "db.env")); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("db.env stays: %v", err)
	}
	if err := m.Stop(context.Background(), "runner-a", home); err != nil {
		t.Fatalf("a second stop is not an error: %v", err)
	}
}

// A cancelled or crashed job leaves its database: the sweep of the next start
// removes every one whose job is not live, and only those.
func TestSweepRemovesLeftoversOfDeadJobsOnly(t *testing.T) {
	f := &fakeEngine{containers: map[string]string{"crsp-jobdb-dead": "dead", "crsp-jobdb-live": "live"}}
	m := newManager(f)
	if err := m.Sweep(context.Background(), func(k string) bool { return k == "live" }); err != nil {
		t.Fatal(err)
	}
	if len(f.containers) != 1 || f.containers["crsp-jobdb-live"] != "live" {
		t.Fatalf("containers %v", f.containers)
	}
}

// A database that never answers fails the start with a clear error, leaves
// nothing behind and shows no password.
func TestUnhealthyDatabaseCleansUp(t *testing.T) {
	f := &fakeEngine{unhealthy: 99}
	m := newManager(f)
	home := t.TempDir()
	_, err := m.Start(context.Background(), "runner-a", home)
	if !errors.Is(err, jobdb.ErrNotHealthy) {
		t.Fatalf("err %v", err)
	}
	if len(f.containers) != 0 {
		t.Fatalf("left %v", f.containers)
	}
	if _, serr := os.Stat(filepath.Join(home, "db.env")); !errors.Is(serr, os.ErrNotExist) {
		t.Fatal("db.env was written for a database that never answered")
	}
}

func TestFailedRunHidesThePassword(t *testing.T) {
	f := &fakeEngine{runFails: true}
	m := newManager(f)
	_, err := m.Start(context.Background(), "runner-a", t.TempDir())
	if err == nil || strings.Contains(err.Error(), "aaaaaaaa") || !strings.Contains(err.Error(), "***") {
		t.Fatalf("err %v", err)
	}
}
