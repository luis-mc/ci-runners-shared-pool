package agent

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// PoolLayerRunner is the part of ContainerRunners that runs one pool layer
// script in the persistent pool container (CRSP522). The container backend
// implements it.
type PoolLayerRunner interface {
	RunPoolLayer(ctx context.Context, script string, args []string, stdin string) (exitCode int, output string, err error)
}

// DefaultPoolLayerTimeout bounds one pool layer step when the controller sends none.
const DefaultPoolLayerTimeout = 30 * time.Minute

// PoolLayerScript maps one PoolLayer action to the pool's script, its
// arguments and its standard input. Only these four actions exist.
func PoolLayerScript(m *agentv1.PoolLayer) (script string, args []string, stdin string, err error) {
	layer, version := m.GetLayer(), m.GetVersion()
	switch m.GetAction() {
	case "state":
		return "layer-state.sh", []string{layer}, "", nil
	case "add":
		return "add-layer.sh", []string{layer, version}, strings.Join(m.GetPackages(), "\n") + "\n", nil
	case "check":
		return "check-layer.sh", []string{layer, version}, "", nil
	case "runner":
		return "layer-runner.sh", []string{layer, version, m.GetRunner()}, "", nil
	}
	return "", nil, "", fmt.Errorf("pool layer action %q is not one this agent knows", m.GetAction())
}

// poolLayer runs one PoolLayer step and answers once with a RunnerResult.
func (l *link) poolLayer(ctx context.Context, m *agentv1.PoolLayer) {
	id := m.GetCommandId()
	script, args, stdin, err := PoolLayerScript(m)
	if err != nil {
		l.answerHost(id, false, "failed", -1, nil, err)
		return
	}
	var pr PoolLayerRunner
	if cs, ok := l.cfg.Caches.(containerSource); ok && cs.ContainerRunners() != nil {
		pr, _ = cs.ContainerRunners().(PoolLayerRunner)
	}
	if pr == nil {
		l.answerHost(id, false, "failed", -1, nil, errors.New("this machine has no persistent Linux pool"))
		return
	}
	limit := time.Duration(m.GetTimeoutSeconds()) * time.Second
	if limit <= 0 {
		limit = DefaultPoolLayerTimeout
	}
	runCtx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	code, out, err := pr.RunPoolLayer(runCtx, script, args, stdin)
	switch {
	case err != nil:
		l.answerHost(id, false, "failed", -1, []byte(out), err)
	case code != 0:
		l.answerHost(id, false, "failed", code, []byte(out), fmt.Errorf("%s exited with code %d", script, code))
	default:
		l.answerHost(id, true, "done", 0, []byte(out), nil)
	}
}
