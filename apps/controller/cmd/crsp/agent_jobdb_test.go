package main

import (
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
)

// R5.205 d: the agent listens where the hooks dial, and its database of each
// job knows which runners run a job. The engine is never started here.
func TestAgentHookSocketIsWhereTheHooksDial(t *testing.T) {
	t.Setenv(hooks.SocketEnv, "")
	if got := agentHookSocket(); got != hooks.DefaultSocket() {
		t.Fatalf("socket %q, hooks dial %q", got, hooks.DefaultSocket())
	}
	t.Setenv(hooks.SocketEnv, "/x/y.sock")
	if got := agentHookSocket(); got != "/x/y.sock" {
		t.Fatalf("socket %q", got)
	}
}

func TestAgentJobDBForUsesTheGate(t *testing.T) {
	d := agentJobDBFor(agent.NewGate(load.NewSampler(nil)))
	if d == nil || d.Manager == nil || d.Manager.Engine == nil || d.Running == nil {
		t.Fatalf("incomplete database wiring: %+v", d)
	}
}
