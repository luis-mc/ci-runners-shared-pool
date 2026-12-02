package main

import (
	"context"
	"errors"
	"log/slog"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poollayers"
)

// linkSteps runs pool layer steps over the agent link (CRSP522).
type linkSteps struct{ link *agentlink.Link }

func (l linkSteps) RunStep(ctx context.Context, machineID string, s poollayers.Step) (poollayers.StepResult, error) {
	if l.link == nil {
		return poollayers.StepResult{}, errors.New("remote machines are not reachable from this controller")
	}
	out, err := l.link.RunPoolLayer(ctx, machineID, agentlink.PoolLayerStep{
		Action: s.Action, Layer: s.Layer, Version: s.Version, Runner: s.Runner, Packages: s.Packages, Timeout: s.Timeout})
	return poollayers.StepResult{OK: out.OK, ExitCode: out.ExitCode, Output: out.Output, Message: out.Message}, err
}

// newPoolLayers is the Adder of layers to running pools: the files route over
// the agent link, the image route over the Images tab choice. No rebuild path
// is wired yet: an image layer is turned on and built in at the next image
// build (poollayers.Rebuilder).
func newPoolLayers(link *agentlink.Link, images poollayers.ImageLayers, logger *slog.Logger) *poollayers.Service {
	return &poollayers.Service{Steps: linkSteps{link: link}, Images: images,
		Log: func(msg string, kv ...any) { logger.Info(msg, kv...) }}
}

// layerAdderSetter is the repositories service's setter for the Adder.
type layerAdderSetter interface{ SetLayerAdder(poollayers.Adder) }

// wirePoolLayers hands the Adder to the service that takes one.
func wirePoolLayers(target any, a poollayers.Adder) bool {
	s, ok := target.(layerAdderSetter)
	if ok {
		s.SetLayerAdder(a)
	}
	return ok
}
