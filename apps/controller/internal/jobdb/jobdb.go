// Package jobdb starts one PostgreSQL database for each job of a repository
// whose rule "A database for each job" is on, writes the old pool's db.env, and
// removes the database when the job ends (runners R5.205, CRSP652).
//
// It is for jobs that cannot take the profile service of R5.204: a native
// (Windows) runner, or a repository that keeps reading db.env. The database is
// one container on the host engine, published on the loopback address only,
// with a password made for the job. One database serves one job, never two.
// A cancelled or crashed job leaves a container behind; Sweep removes every
// one whose job is not live, and the next start calls it first.
package jobdb

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// Labels of the container, so the sweep finds leftovers by label.
const (
	LabelDB  = "crsp.jobdb"
	LabelJob = "crsp.jobdb-job"
)

// FileName is the file the job reads; the same name as the old pool.
const FileName = "db.env"

// Image is the database image; the same server as the pool's database.
const Image = "postgres:16"

const (
	user = "crsp"
	name = "crsp"
	port = "5432"
)

// ErrNotHealthy: the database did not answer in the wait.
var ErrNotHealthy = errors.New("jobdb: the database did not become ready")

// Manager starts and removes the databases of jobs.
type Manager struct {
	Engine jobsvc.Engine
	Rand   io.Reader
	// Wait sleeps between health probes; Tries bounds them (60 when 0).
	Wait  func(context.Context, time.Duration) error
	Tries int
	// Learn is told every generated password, so logs hide it.
	Learn func(string)
	// WriteFile writes a file readable by its owner only; nil is os.WriteFile
	// with mode 0600. Remove deletes it; nil is os.Remove.
	WriteFile func(path string, data []byte) error
	Remove    func(path string) error
}

var keyRe = regexp.MustCompile(`[^a-z0-9]+`)

// Key turns a runner name into the short name the container carries.
func Key(runnerName string) string {
	k := strings.Trim(keyRe.ReplaceAllString(strings.ToLower(runnerName), "-"), "-")
	if len(k) > 40 {
		k = strings.Trim(k[:40], "-")
	}
	return k
}

func ctrName(key string) string { return "crsp-jobdb-" + key }

// Access is the database of one job.
type Access struct {
	Key  string
	Host string
	Port string
	Path string // the db.env that was written; empty after Create
	// Text is the content of db.env. It holds the password: callers write it
	// to a file readable by its owner only and never log it.
	Text string
}

// Start makes the job's database and waits until it answers, then writes
// home/db.env. On any failure everything it made is removed. A second Start of
// the same job replaces the first: one database per job.
func (m *Manager) Start(ctx context.Context, runnerName, home string) (Access, error) {
	a, err := m.Create(ctx, runnerName)
	if err != nil {
		return Access{}, err
	}
	path := filepath.Join(home, FileName)
	write := m.WriteFile
	if write == nil {
		write = func(p string, b []byte) error { return os.WriteFile(p, b, 0o600) }
	}
	if err := write(path, []byte(a.Text)); err != nil {
		_ = m.Stop(context.WithoutCancel(ctx), runnerName, home)
		return Access{}, fmt.Errorf("jobdb: cannot write %s: %w", FileName, err)
	}
	a.Path = path
	return a, nil
}

// Create makes the job's database and waits until it answers; it writes no
// file. The agent uses it for a hook that writes db.env in its own home (the
// agent and the runner are not the same user). On any failure everything it
// made is removed.
func (m *Manager) Create(ctx context.Context, runnerName string) (Access, error) {
	key := Key(runnerName)
	if key == "" {
		return Access{}, errors.New("jobdb: the job has no runner name")
	}
	_ = m.remove(ctx, key)
	pw, err := jobsvc.NewPassword(m.Rand)
	if err != nil {
		return Access{}, err
	}
	if m.Learn != nil {
		m.Learn(pw)
	}
	fail := func(err error) (Access, error) {
		_ = m.remove(context.WithoutCancel(ctx), key)
		return Access{}, err
	}
	env := map[string]string{"POSTGRES_PASSWORD": pw}
	args := []string{"run", "-d", "--name", ctrName(key), "--label", LabelDB + "=1", "--label", LabelJob + "=" + key,
		"--restart", "no", "-p", "127.0.0.1::" + port,
		"-e", "POSTGRES_PASSWORD", "-e", "POSTGRES_USER=" + user, "-e", "POSTGRES_DB=" + name, Image}
	if res, err := m.Engine.Run(ctx, env, args...); err != nil || res.ExitCode != 0 {
		return fail(failure("start the database", res, err, pw))
	}
	res, err := m.Engine.Run(ctx, nil, "port", ctrName(key), port+"/tcp")
	if err != nil || res.ExitCode != 0 {
		return fail(failure("read the database port", res, err, pw))
	}
	host, hostPort, ok := splitPort(res.Stdout)
	if !ok {
		return fail(fmt.Errorf("jobdb: the engine gave no port for the database: %q", firstLine(res.Stdout)))
	}
	if err := m.waitHealthy(ctx, key, pw); err != nil {
		return fail(err)
	}
	text := runners.DBAccess{Host: host, Port: hostPort, User: user, Database: name, Password: pw}.DBEnvFile()
	return Access{Key: key, Host: host, Port: hostPort, Text: text}, nil
}

// Stop removes the job's database and its db.env. A missing one is not an error.
func (m *Manager) Stop(ctx context.Context, runnerName, home string) error {
	rm := m.Remove
	if rm == nil {
		rm = os.Remove
	}
	var first error
	if home != "" {
		if err := rm(filepath.Join(home, FileName)); err != nil && !errors.Is(err, os.ErrNotExist) {
			first = err
		}
	}
	if err := m.remove(ctx, Key(runnerName)); err != nil && first == nil {
		first = err
	}
	return first
}

func (m *Manager) remove(ctx context.Context, key string) error {
	res, err := m.Engine.Run(ctx, nil, "ps", "-a", "-q", "--filter", "label="+LabelDB+"=1", "--filter", "label="+LabelJob+"="+key)
	if err != nil {
		return err
	}
	ids := strings.Fields(res.Stdout)
	if len(ids) == 0 {
		return nil
	}
	if _, err := m.Engine.Run(ctx, nil, append([]string{"rm", "-f", "-v"}, ids...)...); err != nil {
		return err
	}
	return nil
}

// Sweep removes every database whose job is not live: the one a cancel or a
// crash left behind. The next start calls it before it makes a new one.
func (m *Manager) Sweep(ctx context.Context, live func(jobKey string) bool) error {
	res, err := m.Engine.Run(ctx, nil, "ps", "-a", "--filter", "label="+LabelDB+"=1", "--format", `{{.Label "`+LabelJob+`"}}`)
	if err != nil {
		return err
	}
	seen := map[string]bool{}
	var first error
	for _, k := range strings.Fields(res.Stdout) {
		if seen[k] || (live != nil && live(k)) {
			continue
		}
		seen[k] = true
		if err := m.remove(ctx, k); err != nil && first == nil {
			first = err
		}
	}
	return first
}

func (m *Manager) waitHealthy(ctx context.Context, key, pw string) error {
	tries := m.Tries
	if tries <= 0 {
		tries = 60
	}
	last := ""
	for i := 0; i < tries; i++ {
		res, err := m.Engine.Run(ctx, nil, "exec", ctrName(key), "pg_isready", "-h", "127.0.0.1", "-U", user, "-d", name)
		if err == nil && res.ExitCode == 0 {
			return nil
		}
		if err != nil {
			last = scrub(err.Error(), pw)
		} else {
			last = scrub(firstLine(res.Stdout+res.Stderr), pw)
		}
		if m.Wait != nil {
			if err := m.Wait(ctx, time.Second); err != nil {
				return err
			}
		}
	}
	if last != "" {
		return fmt.Errorf("%w after %d tries: %s", ErrNotHealthy, tries, last)
	}
	return fmt.Errorf("%w after %d tries", ErrNotHealthy, tries)
}

// splitPort reads the first line of `docker port`: 127.0.0.1:49153.
func splitPort(out string) (host, port string, ok bool) {
	line := firstLine(out)
	i := strings.LastIndex(line, ":")
	if i <= 0 || i == len(line)-1 {
		return "", "", false
	}
	host, port = line[:i], line[i+1:]
	if host == "0.0.0.0" || host == "::" || host == "[::]" {
		host = "127.0.0.1"
	}
	return host, port, true
}

func firstLine(s string) string {
	s = strings.TrimSpace(s)
	if i := strings.IndexByte(s, '\n'); i >= 0 {
		s = s[:i]
	}
	return s
}

func scrub(s string, secrets ...string) string {
	for _, v := range secrets {
		if v != "" {
			s = strings.ReplaceAll(s, v, "***")
		}
	}
	return s
}

func failure(what string, res jobsvc.Result, err error, secrets ...string) error {
	if err != nil {
		return fmt.Errorf("jobdb: %s: %s", what, scrub(err.Error(), secrets...))
	}
	return fmt.Errorf("jobdb: %s: exit %d: %s", what, res.ExitCode, scrub(firstLine(res.Stderr), secrets...))
}
