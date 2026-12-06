//go:build !windows

package agent_test

import (
	"context"
	"errors"
	"path/filepath"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"
)

// R5.205 d: the agent serves the hook socket and a hook client gets and
// removes the database of its job over it. The engine is a fake: no container
// engine runs.
func TestHookSocketServesTheJobDatabase(t *testing.T) {
	f := &dbEngine{containers: map[string]string{"crsp-jobdb-dead": "dead"}}
	path := filepath.Join(t.TempDir(), "agent.sock")
	stop, err := agent.StartHookServer(path, newJobDatabase(f))
	if err != nil {
		t.Fatal(err)
	}
	c := &hooks.SocketClient{Path: path}
	ctx := context.Background()
	text, err := c.JobDBStart(ctx, "pool-1")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(text, "PGHOST=127.0.0.1") {
		t.Fatalf("db.env %q", text)
	}
	if _, dead := f.containers["crsp-jobdb-dead"]; dead || len(f.containers) != 1 {
		t.Fatalf("start must sweep the dead job and make one database: %v", f.containers)
	}
	if err := c.JobDBStop(ctx, "pool-1"); err != nil {
		t.Fatal(err)
	}
	if len(f.containers) != 0 {
		t.Fatalf("stop left %v", f.containers)
	}
	// The gate calls are not forwarded: the hook sees the agent as not reachable for them.
	if _, err := c.Hello(ctx); err == nil {
		t.Fatal("hello must say not reachable")
	}
	stop()
	if _, err := c.JobDBStart(ctx, "pool-1"); err == nil {
		t.Fatal("a stopped agent must not answer")
	}
}

// R5.205 d: Run starts the hook socket and stops it with the agent.
func TestRunServesTheHookSocketUntilItStops(t *testing.T) {
	c := startController(t)
	code, _ := c.Svc.CreateJoinCode(context.Background(), "owner", 0)
	cfg := fastConfig(t, c, code.Code)
	cfg.HookSocket = filepath.Join(t.TempDir(), "agent.sock")
	f := &dbEngine{}
	cfg.JobDBFor = func(g *agent.Gate) *agent.JobDatabase {
		d := newJobDatabase(f)
		d.Running = agent.RunnerNames(g)
		return d
	}
	stop := runAgent(t, cfg)
	cl := &hooks.SocketClient{Path: cfg.HookSocket}
	waitFor(t, "the hook socket", func() bool {
		_, err := cl.JobDBStart(context.Background(), "pool-2")
		return err == nil
	})
	if err := stop(); err != nil && !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
	if _, err := cl.JobDBStart(context.Background(), "pool-2"); err == nil {
		t.Fatal("the socket must close with the agent")
	}
}
