package hooks_test

import (
	"bytes"
	"context"
	"errors"
	"net"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hygiene"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler/slots"
)

// dbAgent is the agent with a fake database for each job: it runs no engine.
type dbAgent struct {
	agent
	mu      sync.Mutex
	started []string
	stopped []string
	fail    error
}

const fakeDBEnv = "DB_HOST=127.0.0.1\nDB_PORT=49153\nDB_USER=crsp\nDB_PASSWORD=pw-from-fake\nDB_NAME=crsp\n"

func (d *dbAgent) JobDBStart(_ context.Context, runner string) (string, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.fail != nil {
		return "", d.fail
	}
	d.started = append(d.started, runner)
	return fakeDBEnv, nil
}

func (d *dbAgent) JobDBStop(_ context.Context, runner string) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.stopped = append(d.stopped, runner)
	return nil
}

func dbHookEnv(t *testing.T, w *world, d *dbAgent, rule string) (hooks.Env, *bytes.Buffer, string) {
	t.Helper()
	sock := filepath.Join(t.TempDir(), "agent.sock")
	ln, err := (&net.ListenConfig{}).Listen(context.Background(), "unix", sock)
	if err != nil {
		t.Skipf("unix sockets are not available here: %v", err)
	}
	done := make(chan error, 1)
	go func() { done <- hooks.Serve(ln, d) }()
	t.Cleanup(func() {
		_ = ln.Close()
		if err := <-done; err != nil {
			t.Logf("serve: %v", err)
		}
	})
	home := t.TempDir()
	env := map[string]string{
		hooks.SocketEnv: sock, "GITHUB_REPOSITORY": "o/r", "GITHUB_RUN_ID": "5", "GITHUB_JOB": "test",
		"RUNNER_NAME": "pool-1", "HOME": home, "CRSP_HOLDER_PID": "4242", hygiene.EnvJobDatabase: rule,
	}
	var out bytes.Buffer
	return hooks.Env{Getenv: func(k string) string { return env[k] }, Stdout: &out, Stderr: &out,
		Measure: func() load.Reading { return quiet }}, &out, home
}

// R5.205: with the rule on, job-started writes db.env to the job's home (0600)
// through the agent; job-completed removes the database and the file.
func TestHooksStartAndStopTheJobDatabase(t *testing.T) {
	w := newWorld(t)
	d := &dbAgent{agent: agent{w.eng, slots.Defaults()}}
	e, out, home := dbHookEnv(t, w, d, "1")
	if code := hooks.Run(context.Background(), []string{"job-started"}, e); code != 0 {
		t.Fatalf("exit %d\n%s", code, out)
	}
	b, err := os.ReadFile(filepath.Join(home, "db.env"))
	if err != nil || string(b) != fakeDBEnv {
		t.Fatalf("db.env %q, %v", b, err)
	}
	if fi, _ := os.Stat(filepath.Join(home, "db.env")); fi.Mode().Perm()&0o077 != 0 && !strings.Contains(strings.ToLower(os.Getenv("OS")), "windows") {
		t.Fatalf("db.env mode %v", fi.Mode())
	}
	if len(d.started) != 1 || d.started[0] != "pool-1" {
		t.Fatalf("started %v", d.started)
	}
	if strings.Contains(out.String(), "pw-from-fake") {
		t.Fatal("the password reached the log")
	}
	if code := hooks.Run(context.Background(), []string{"job-completed"}, e); code != 0 {
		t.Fatalf("job-completed exit %d", code)
	}
	if _, err := os.Stat(filepath.Join(home, "db.env")); !os.IsNotExist(err) {
		t.Fatalf("db.env stays: %v", err)
	}
	if len(d.stopped) != 1 || d.stopped[0] != "pool-1" {
		t.Fatalf("stopped %v", d.stopped)
	}
}

// R5.205: the rule off (or unset) asks the agent for nothing.
func TestHooksWithoutTheRuleLeaveTheDatabaseAlone(t *testing.T) {
	for _, rule := range []string{"", "0"} {
		w := newWorld(t)
		d := &dbAgent{agent: agent{w.eng, slots.Defaults()}}
		e, out, home := dbHookEnv(t, w, d, rule)
		if code := hooks.Run(context.Background(), []string{"job-started"}, e); code != 0 {
			t.Fatalf("exit %d\n%s", code, out)
		}
		_ = hooks.Run(context.Background(), []string{"job-completed"}, e)
		if _, err := os.Stat(filepath.Join(home, "db.env")); !os.IsNotExist(err) || len(d.started)+len(d.stopped) != 0 {
			t.Fatalf("rule %q: file %v, started %v, stopped %v", rule, err, d.started, d.stopped)
		}
	}
}

// R5.205: a database that cannot start fails the job at the start, in words.
func TestHookFailsWhenTheJobDatabaseCannotStart(t *testing.T) {
	w := newWorld(t)
	d := &dbAgent{agent: agent{w.eng, slots.Defaults()}, fail: errors.New("jobdb: start the database: exit 125")}
	e, out, home := dbHookEnv(t, w, d, "1")
	if code := hooks.Run(context.Background(), []string{"job-started"}, e); code != 1 {
		t.Fatalf("exit %d, want 1", code)
	}
	if !strings.Contains(out.String(), "::error title=crsp::The database for this job could not be started") {
		t.Fatalf("output %q", out)
	}
	if _, err := os.Stat(filepath.Join(home, "db.env")); !os.IsNotExist(err) {
		t.Fatal("db.env written for a failed start")
	}
}

// R5.205: an agent that has no database service says so, and the job fails at the start.
func TestHookFailsWhenTheAgentHasNoJobDatabase(t *testing.T) {
	w := newWorld(t)
	d := &dbAgent{agent: agent{w.eng, slots.Defaults()}}
	e, out, _ := dbHookEnv(t, w, d, "1")
	sock := e.Getenv(hooks.SocketEnv)
	_ = sock
	// a second agent that only knows the gate
	ln, err := (&net.ListenConfig{}).Listen(context.Background(), "unix", filepath.Join(t.TempDir(), "plain.sock"))
	if err != nil {
		t.Skip(err)
	}
	done := make(chan error, 1)
	go func() { done <- hooks.Serve(ln, agent{w.eng, slots.Defaults()}) }()
	t.Cleanup(func() {
		_ = ln.Close()
		if err := <-done; err != nil {
			t.Logf("serve: %v", err)
		}
	})
	env := map[string]string{hooks.SocketEnv: ln.Addr().String(), "GITHUB_REPOSITORY": "o/r", "GITHUB_RUN_ID": "6", "GITHUB_JOB": "t",
		"RUNNER_NAME": "pool-1", "HOME": t.TempDir(), "CRSP_HOLDER_PID": "4242", hygiene.EnvJobDatabase: "1"}
	e.Getenv = func(k string) string { return env[k] }
	if code := hooks.Run(context.Background(), []string{"job-started"}, e); code != 1 {
		t.Fatalf("exit %d, want 1\n%s", code, out)
	}
	if !strings.Contains(out.String(), "no database for each job") {
		t.Fatalf("output %q", out)
	}
}
