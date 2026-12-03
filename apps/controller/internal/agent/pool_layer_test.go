package agent_test

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// poolScripts is a pool container that records the layer scripts it runs.
type poolScripts struct {
	mu    sync.Mutex
	calls []string
	code  int
}

func (p *poolScripts) Clean(context.Context) ([]agent.ContainerClean, error) { return nil, nil }
func (p *poolScripts) Apply(context.Context, string, bool, bool) error       { return nil }
func (p *poolScripts) RunPoolLayer(_ context.Context, script string, args []string, stdin string) (int, string, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.calls = append(p.calls, script+" "+strings.Join(args, " ")+"|"+stdin)
	return p.code, "out of " + script + "\n", nil
}

// CRSP522: the controller sends one pool layer step; the agent runs the pool's
// script of that action, with the packages on stdin, and answers once.
func TestPoolLayerStepRunsThePoolScriptOfItsAction(t *testing.T) {
	pool := &poolScripts{}
	r := startHostWith(t, func(c *agent.Config) { c.Caches = agent.FoundRunners{Container: pool} })
	waitFor(t, "pool_layers in the report", func() bool { return r.lk.Reports()[r.id].GetPoolLayers() })
	out, err := r.lk.RunPoolLayer(context.Background(), r.id, agentlink.PoolLayerStep{
		Action: "add", Layer: "browsers", Version: "1.65.1", Packages: []string{"libnss3", "libgbm1"}, Timeout: 5 * time.Second})
	if err != nil || !out.OK || out.Output != "out of add-layer.sh\n" {
		t.Fatalf("add: %+v %v", out, err)
	}
	pool.code = 1
	out, err = r.lk.RunPoolLayer(context.Background(), r.id, agentlink.PoolLayerStep{Action: "runner", Layer: "browsers", Version: "1.65.1", Runner: "p1"})
	if err != nil || out.OK || out.ExitCode != 1 {
		t.Fatalf("failed step: %+v %v", out, err)
	}
	want := []string{"add-layer.sh browsers 1.65.1|libnss3\nlibgbm1\n", "layer-runner.sh browsers 1.65.1 p1|"}
	if strings.Join(pool.calls, ";") != strings.Join(want, ";") {
		t.Fatalf("calls %q", pool.calls)
	}
	if _, err := r.lk.RunPoolLayer(context.Background(), "other", agentlink.PoolLayerStep{Action: "state"}); !errors.Is(err, agentlink.ErrAgentCannotAddLayer) {
		t.Fatalf("unknown machine: %v", err)
	}
}

func TestPoolLayerScriptKnowsOnlyItsActions(t *testing.T) {
	if _, _, _, err := agent.PoolLayerScript(&agentv1.PoolLayer{Action: "exec"}); err == nil {
		t.Fatal("an unknown action maps to a script")
	}
	s, args, _, err := agent.PoolLayerScript(&agentv1.PoolLayer{Action: "state", Layer: "browsers"})
	if err != nil || s != "layer-state.sh" || len(args) != 1 {
		t.Fatalf("state: %s %v %v", s, args, err)
	}
}
