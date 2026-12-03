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

// PoolImageRunner is the part of ContainerRunners that rebuilds the image of
// the persistent pool and says whether it has a layer (IMG7). The container
// backend implements it.
type PoolImageRunner interface {
	// RebuildPoolImage moves the pool to the image of the layers: built aside,
	// swapped once no job runs. It returns at once.
	RebuildPoolImage(ctx context.Context, layers []string) (started bool, err error)
	// PoolImageHasLayer says whether the image the pool runs has the layer.
	PoolImageHasLayer(ctx context.Context, layer string) (bool, error)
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
	if a := m.GetAction(); a == "rebuild" || a == "built" {
		l.poolImage(ctx, m)
		return
	}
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

// poolImage answers the two image actions: "rebuild" (layers in Packages) and
// "built" (the layer in Layer; the output says "built" or "not built").
func (l *link) poolImage(ctx context.Context, m *agentv1.PoolLayer) {
	id := m.GetCommandId()
	var pr PoolImageRunner
	if cs, ok := l.cfg.Caches.(containerSource); ok && cs.ContainerRunners() != nil {
		pr, _ = cs.ContainerRunners().(PoolImageRunner)
	}
	if pr == nil {
		l.answerHost(id, false, "failed", -1, nil, errors.New("this machine has no Linux pool image to rebuild"))
		return
	}
	if m.GetAction() == "built" {
		ok, err := pr.PoolImageHasLayer(ctx, m.GetLayer())
		out := "not built\n"
		if ok {
			out = "built\n"
		}
		if err != nil {
			l.answerHost(id, false, "failed", -1, nil, err)
			return
		}
		l.answerHost(id, true, "done", 0, []byte(out), nil)
		return
	}
	started, err := pr.RebuildPoolImage(ctx, m.GetPackages())
	if err != nil {
		l.answerHost(id, false, "failed", -1, nil, err)
		return
	}
	out := "no pool runs here yet; the first start builds the image\n"
	if started {
		out = "rebuild started\n"
	}
	l.answerHost(id, true, "done", 0, []byte(out), nil)
}
