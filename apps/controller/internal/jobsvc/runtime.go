package jobsvc

import (
	"context"
	"errors"
	"fmt"
	"io"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Labels every service container and network carries, so the cleanup sweep
// finds leftovers by label (runners R5.183).
const (
	LabelService = "crsp.service"
	LabelJob     = "crsp.job"
	LabelPool    = "crsp.svc-pool"
)

// ErrNotHealthy is returned when a service did not answer in the wait.
var ErrNotHealthy = errors.New("jobsvc: service did not become healthy")

// Result is what one engine call gave.
type Result struct {
	ExitCode       int
	Stdout, Stderr string
}

// Engine is the container engine as the runtime uses it: `docker <args>`
// with a secret environment (values passed by name, never in an argument).
type Engine interface {
	Run(ctx context.Context, secretEnv map[string]string, args ...string) (Result, error)
}

// Runtime starts and removes the services of one job.
type Runtime struct {
	Engine Engine
	Pool   string // the pool container, which joins the job's network
	Rand   io.Reader
	// Wait sleeps between health probes; Tries bounds them.
	Wait  func(context.Context, time.Duration) error
	Tries int
	// Learn is told every generated password, so logs hide it.
	Learn func(string)
}

var keyRe = regexp.MustCompile(`[^a-z0-9]+`)

// JobKey turns a runner name into the short name its containers carry.
func JobKey(runnerName string) string {
	k := strings.Trim(keyRe.ReplaceAllString(strings.ToLower(runnerName), "-"), "-")
	if len(k) > 40 {
		k = strings.Trim(k[:40], "-")
	}
	return k
}

func netName(key string) string       { return "crsp-svcnet-" + key }
func ctrName(key, name string) string { return "crsp-svc-" + key + "-" + name }
func scrub(s string, secrets ...string) string {
	for _, v := range secrets {
		if v != "" {
			s = strings.ReplaceAll(s, v, "***")
		}
	}
	return s
}

func first(s string) string {
	s = strings.TrimSpace(s)
	if i := strings.IndexByte(s, '\n'); i >= 0 {
		s = s[:i]
	}
	return s
}

// Start makes the job's network, starts every service on it (a built-in
// postgres is the pool's database and is skipped), and waits until each is
// healthy. On any failure everything it made is removed.
func (r *Runtime) Start(ctx context.Context, runnerName string, list []Spec) ([]Access, error) {
	key := JobKey(runnerName)
	var todo []Spec
	for _, s := range list {
		if s.Name != Postgres {
			todo = append(todo, s.Resolved())
		}
	}
	if len(todo) == 0 {
		return nil, nil
	}
	if res, err := r.Engine.Run(ctx, nil, "network", "create", "--label", LabelService+"=1", "--label", LabelJob+"="+key, "--label", LabelPool+"="+r.Pool, netName(key)); err != nil || res.ExitCode != 0 {
		return nil, r.fail("service network", res, err)
	}
	var out []Access
	fail := func(err error) ([]Access, error) {
		_ = r.Stop(context.WithoutCancel(ctx), runnerName)
		return nil, err
	}
	if res, err := r.Engine.Run(ctx, nil, "network", "connect", netName(key), r.Pool); err != nil || res.ExitCode != 0 {
		return fail(r.fail("service network", res, err))
	}
	for _, s := range todo {
		a := Access{Spec: s, Host: ctrName(key, s.Name)}
		if IsBuiltin(s.Name) {
			pw, err := NewPassword(r.Rand)
			if err != nil {
				return fail(err)
			}
			a.Password = pw
			if r.Learn != nil {
				r.Learn(pw)
			}
		}
		args, env := runArgs(key, r.Pool, a)
		if res, err := r.Engine.Run(ctx, env, args...); err != nil || res.ExitCode != 0 {
			return fail(r.fail("start "+s.Name, res, err, a.Password))
		}
		out = append(out, a)
	}
	for _, a := range out {
		if err := r.waitHealthy(ctx, a); err != nil {
			return fail(err)
		}
	}
	return out, nil
}

// runArgs is the `docker run` of one service and the secret environment it
// reads by name. No port is published.
func runArgs(key, pool string, a Access) ([]string, map[string]string) {
	args := []string{"run", "-d", "--name", a.Host, "--network", netName(key),
		"--label", LabelService + "=1", "--label", LabelJob + "=" + key, "--label", LabelPool + "=" + pool,
		"--restart", "no"}
	env := map[string]string{}
	pass := func(k, v string) { env[k] = v; args = append(args, "-e", k) }
	var tail []string
	switch a.Spec.Name {
	case MySQL:
		pass("MYSQL_ROOT_PASSWORD", a.Password)
		pass("MYSQL_USER", mysqlUser)
		pass("MYSQL_PASSWORD", a.Password)
		pass("MYSQL_DATABASE", mysqlDB)
	case Redis:
		pass("REDIS_PASSWORD", a.Password)
		pass("REDISCLI_AUTH", a.Password)
		tail = []string{"sh", "-c", `exec redis-server --requirepass "$REDIS_PASSWORD"`}
	case MongoDB:
		pass("MONGO_INITDB_ROOT_USERNAME", mongoUser)
		pass("MONGO_INITDB_ROOT_PASSWORD", a.Password)
	}
	args = append(args, a.Spec.Image)
	return append(args, tail...), env
}

// healthCmd is the command run inside a built-in's container; empty for a
// generic service, which is probed on its port.
func healthCmd(a Access) []string {
	switch a.Spec.Name {
	case MySQL:
		return []string{"sh", "-c", `mysqladmin ping -h127.0.0.1 -uroot -p"$MYSQL_ROOT_PASSWORD" --silent`}
	case Redis:
		return []string{"sh", "-c", `[ "$(redis-cli ping)" = PONG ]`}
	case MongoDB:
		return []string{"sh", "-c", `mongosh --quiet -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --eval "db.adminCommand('ping').ok" | grep -q 1`}
	}
	// A generic image may have no tools: the pool container opens the port.
	return nil
}

func (r *Runtime) waitHealthy(ctx context.Context, a Access) error {
	tries := r.Tries
	if tries <= 0 {
		tries = 60
	}
	var last string
	for i := 0; i < tries; i++ {
		var res Result
		var err error
		if hc := healthCmd(a); hc != nil {
			res, err = r.Engine.Run(ctx, nil, append([]string{"exec", a.Host}, hc...)...)
		} else {
			res, err = r.Engine.Run(ctx, nil, "exec", r.Pool, "sh", "-c", `exec 3<>"/dev/tcp/$1/$2"`, "sh", a.Host, strconv.Itoa(a.Spec.Port))
			if err == nil && res.ExitCode != 0 {
				// the pool image shell may be dash, which has no /dev/tcp
				res, err = r.Engine.Run(ctx, nil, "exec", r.Pool, "bash", "-c", `exec 3<>"/dev/tcp/$1/$2"`, "bash", a.Host, strconv.Itoa(a.Spec.Port))
			}
		}
		if err == nil && res.ExitCode == 0 {
			return nil
		}
		if err != nil {
			last = scrub(err.Error(), a.Password)
		} else {
			last = scrub(first(res.Stderr), a.Password)
		}
		if r.Wait != nil {
			if err := r.Wait(ctx, time.Second); err != nil {
				return err
			}
		}
	}
	if last != "" {
		return fmt.Errorf("%w: %s did not answer after %d tries: %s", ErrNotHealthy, a.Spec.Name, tries, last)
	}
	return fmt.Errorf("%w: %s did not answer after %d tries", ErrNotHealthy, a.Spec.Name, tries)
}

func (r *Runtime) fail(what string, res Result, err error, secrets ...string) error {
	if err != nil {
		return fmt.Errorf("%s: %s", what, scrub(err.Error(), secrets...))
	}
	return fmt.Errorf("%s: exit %d: %s", what, res.ExitCode, scrub(first(res.Stderr), secrets...))
}

// Stop removes the containers and the network of a job. A missing one is not
// an error.
func (r *Runtime) Stop(ctx context.Context, runnerName string) error {
	return r.removeJob(ctx, JobKey(runnerName))
}

func (r *Runtime) removeJob(ctx context.Context, key string) error {
	var firstErr error
	note := func(what string, res Result, err error) {
		if firstErr == nil && (err != nil) {
			firstErr = fmt.Errorf("%s: %v", what, err)
		}
		_ = res
	}
	res, err := r.Engine.Run(ctx, nil, "ps", "-a", "-q", "--filter", "label="+LabelJob+"="+key, "--filter", "label="+LabelService+"=1")
	note("list services", res, err)
	if ids := strings.Fields(res.Stdout); err == nil && len(ids) > 0 {
		res, err = r.Engine.Run(ctx, nil, append([]string{"rm", "-f", "-v"}, ids...)...)
		note("remove services", res, err)
	}
	// Disconnect only a pool container that is on the network: the engine logs
	// "is not connected" for every other call, on each failed start (CRSP846).
	if r.onNetwork(ctx, netName(key)) {
		if res, err = r.Engine.Run(ctx, nil, "network", "disconnect", "-f", netName(key), r.Pool); err != nil {
			note("leave network", res, err)
		}
	}
	res, err = r.Engine.Run(ctx, nil, "network", "rm", netName(key))
	note("remove network", res, err)
	return firstErr
}

// Sweep removes every service container and network whose job is not live.
// It finds them by label, so a crash or a cancel leaves nothing behind.
func (r *Runtime) Sweep(ctx context.Context, live func(jobKey string) bool) error {
	poolFilter := []string{"--filter", "label=" + LabelPool + "=" + r.Pool}
	res, err := r.Engine.Run(ctx, nil, append([]string{"ps", "-a", "--filter", "label=" + LabelService + "=1"}, append(poolFilter, "--format", `{{.Label "`+LabelJob+`"}}`)...)...)
	if err != nil {
		return err
	}
	keys := map[string]bool{}
	for _, k := range strings.Fields(res.Stdout) {
		keys[k] = true
	}
	res, err = r.Engine.Run(ctx, nil, append([]string{"network", "ls", "--filter", "label=" + LabelService + "=1"}, append(poolFilter, "--format", `{{.Label "`+LabelJob+`"}}`)...)...)
	if err != nil {
		return err
	}
	for _, k := range strings.Fields(res.Stdout) {
		keys[k] = true
	}
	var firstErr error
	for k := range keys {
		if live != nil && live(k) {
			continue
		}
		if err := r.removeJob(ctx, k); err != nil && firstErr == nil {
			firstErr = err
		}
	}
	return firstErr
}

// onNetwork says whether the pool container is connected to the network now.
// A network that is gone, or a container that is not on it, is false. When the
// engine cannot answer, it is true: the disconnect is then tried as before.
func (r *Runtime) onNetwork(ctx context.Context, net string) bool {
	res, err := r.Engine.Run(ctx, nil, "network", "inspect", "--format", `{{range .Containers}}{{.Name}} {{end}}`, net)
	if err != nil {
		return true
	}
	if res.ExitCode != 0 {
		return false
	}
	for _, n := range strings.Fields(res.Stdout) {
		if n == r.Pool {
			return true
		}
	}
	return false
}
