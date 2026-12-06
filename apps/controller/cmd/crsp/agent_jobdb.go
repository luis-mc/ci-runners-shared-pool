package main

import (
	"context"
	"crypto/rand"
	"os"
	"os/exec"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobdb"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
)

// hostEngine runs `docker <args>` on the host for the database of each job.
// Secret values go in the program's environment, never in an argument.
type hostEngine struct{}

func (hostEngine) Run(ctx context.Context, secretEnv map[string]string, args ...string) (jobsvc.Result, error) {
	c := exec.CommandContext(ctx, "docker", args...)
	c.Env = os.Environ()
	for k, v := range secretEnv {
		c.Env = append(c.Env, k+"="+v)
	}
	var out, errb limitedBuffer
	c.Stdout, c.Stderr = &out, &errb
	err := c.Run()
	res := jobsvc.Result{Stdout: out.String(), Stderr: errb.String()}
	if ee, ok := err.(*exec.ExitError); ok {
		res.ExitCode = ee.ExitCode()
		return res, nil
	}
	return res, err
}

// limitedBuffer keeps the first 1 MiB of what a program writes.
type limitedBuffer struct{ b []byte }

func (l *limitedBuffer) Write(p []byte) (int, error) {
	if room := 1<<20 - len(l.b); room > 0 {
		if len(p) < room {
			room = len(p)
		}
		l.b = append(l.b, p[:room]...)
	}
	return len(p), nil
}

func (l *limitedBuffer) String() string { return string(l.b) }

// agentHookSocket is where the agent listens for the runner hooks: the path
// the hooks dial when the runner's environment names none (hooks.SocketEnv).
func agentHookSocket() string {
	if p := os.Getenv(hooks.SocketEnv); p != "" {
		return p
	}
	return hooks.DefaultSocket()
}

// agentJobDBFor builds the database of each job once the agent's gate exists.
func agentJobDBFor(g *agent.Gate) *agent.JobDatabase {
	return &agent.JobDatabase{
		Manager: &jobdb.Manager{Engine: hostEngine{}, Rand: rand.Reader, Learn: secretRedactor.Add},
		Running: agent.RunnerNames(g),
	}
}
