package agentlink

import (
	"context"
	"errors"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// ErrAgentCannotAddLayer is a machine whose agent does not say `pool_layers`
// in its machine report: an older agent. Nothing is sent to it (CRSP522).
var ErrAgentCannotAddLayer = errors.New("the agent of this machine cannot add a layer to its pool yet: update the agent first")

// PoolLayerStep is one step of adding a layer to a machine's persistent Linux
// pool (CRSP522): action state, add, check or runner.
type PoolLayerStep struct {
	Action, Layer, Version, Runner string
	Packages                       []string
	Timeout                        time.Duration
}

// PoolLayerOutcome is how one step went: the script's exit code and output. A
// step that ran and failed is no error; an error means no answer came.
type PoolLayerOutcome struct {
	OK       bool
	ExitCode int
	Output   string
	Message  string
}

// RunPoolLayer sends one pool layer step to the machine's agent and waits for
// its answer.
func (l *Link) RunPoolLayer(ctx context.Context, machineID string, s PoolLayerStep) (PoolLayerOutcome, error) {
	rep, ok := l.Reports()[machineID]
	if !ok || !rep.GetPoolLayers() {
		return PoolLayerOutcome{}, ErrAgentCannotAddLayer
	}
	timeout := s.Timeout
	if timeout <= 0 {
		timeout = time.Minute
	}
	r, err := l.callWait(ctx, machineID, timeout+time.Minute, func(id string) *agentv1.SessionResponse {
		return &agentv1.SessionResponse{Message: &agentv1.SessionResponse_PoolLayer{PoolLayer: &agentv1.PoolLayer{
			CommandId: id, Action: s.Action, Layer: s.Layer, Version: s.Version, Runner: s.Runner, Packages: s.Packages,
			TimeoutSeconds: int32(timeout / time.Second), //nolint:gosec // bounded by the caller
		}}}
	})
	if r == nil {
		return PoolLayerOutcome{}, err
	}
	out := PoolLayerOutcome{OK: err == nil, ExitCode: int(r.GetExitCode()), Output: r.GetOutput()}
	if err != nil {
		out.Message = err.Error()
	}
	return out, nil
}
