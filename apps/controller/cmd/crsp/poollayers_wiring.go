package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poollayers"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry/builds"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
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

// linkRebuilder rebuilds a machine's Linux pool image over the agent link
// (IMG7): the agent builds aside, drains and swaps; "built" asks it whether the
// image the pool runs has the layer.
type linkRebuilder struct {
	link   *agentlink.Link
	images poollayers.ImageLayers
}

const rebuildStepTimeout = 2 * time.Minute

func (r linkRebuilder) StartRebuild(ctx context.Context, _ audit.Actor, machineID string) error {
	if r.link == nil {
		return nil // no machine is reachable: the layer is built in at the next image build
	}
	have, err := r.images.GetImageLayers(ctx, machineID, "linux")
	if err != nil {
		return err
	}
	layers := make([]string, 0, len(have))
	for _, id := range have {
		layers = append(layers, poollayers.NormalLayerID(id))
	}
	out, err := r.link.RunPoolLayer(ctx, machineID, agentlink.PoolLayerStep{Action: "rebuild", Packages: layers, Timeout: rebuildStepTimeout})
	if errors.Is(err, agentlink.ErrAgentCannotAddLayer) {
		return nil // an older agent builds the layer in at its next image build
	}
	if err != nil {
		return err
	}
	if !out.OK {
		return fmt.Errorf("the image rebuild did not start: %s", out.Message)
	}
	return nil
}

func (r linkRebuilder) Built(ctx context.Context, machineID, imageLayerID string) (bool, error) {
	if r.link == nil {
		return false, nil
	}
	out, err := r.link.RunPoolLayer(ctx, machineID, agentlink.PoolLayerStep{Action: "built", Layer: poollayers.NormalLayerID(imageLayerID), Timeout: rebuildStepTimeout})
	if err != nil {
		return false, err
	}
	return out.OK && strings.TrimSpace(out.Output) == "built", nil
}

// newPoolLayers is the Adder of layers to running pools: the files route over
// the agent link, the image route over the Images tab choice and the rebuild
// of the pool image over the same link (IMG7).
func newPoolLayers(link *agentlink.Link, images poollayers.ImageLayers, logger *slog.Logger) *poollayers.Service {
	return &poollayers.Service{Steps: linkSteps{link: link}, Images: images,
		Rebuild: linkRebuilder{link: link, images: images},
		Log:     func(msg string, kv ...any) { logger.Info(msg, kv...) }}
}

// The repositories service takes the Adder (a compile-time check: the
// wiring calls SetLayerAdder directly).
var _ poollayers.Adder = (*poollayers.Service)(nil)

// repairPoolLayers gives the runners of each Linux machine's pool the layers
// the machine has (IMG10). The first pass runs at once; a machine that is not
// reachable yet is tried again at the next pass.
func repairPoolLayers(ctx context.Context, logger *slog.Logger, pl *poollayers.Service, ms *machines.Service, every time.Duration) {
	pass := func() {
		views, err := ms.List(ctx)
		if err != nil {
			return
		}
		if err := pl.RepairAll(ctx, linuxMachineIDs(views)); err != nil {
			logger.Warn("pool layer repair", "err", err)
		}
	}
	pass()
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			pass()
		}
	}
}

// linuxMachineIDs are the live machines that serve Linux.
func linuxMachineIDs(views []machines.View) []string {
	var out []string
	for _, v := range views {
		m := v.Machine
		if !m.RemovedAt.IsZero() || m.State == "removed" || !m.Online {
			continue
		}
		if slices.Contains(servedOSes(v), runners.OSName("linux")) {
			out = append(out, m.ID)
		}
	}
	return out
}

// imageBuildOf reads the newest image build of a machine for the layer states
// (CRSP629): a queued or running build is progress; a failed one is the reason
// the layer did not arrive.
func imageBuildOf(q builds.Store) func(ctx context.Context, machineID string) (*poollayers.Build, error) {
	return func(ctx context.Context, machineID string) (*poollayers.Build, error) {
		list, err := q.List(ctx, machineID, 1)
		if err != nil || len(list) == 0 {
			return nil, err
		}
		r := list[0]
		out := &poollayers.Build{}
		out.Step, out.StepsTotal, out.StepName = r.Step, r.StepsTotal, r.StepName
		out.TypicalSeconds, out.StartedAt = r.TypicalSeconds, r.StartedAt
		switch r.State {
		case builds.StateQueued, builds.StateBuilding:
			out.Running = true
		case builds.StateFailed:
			out.Failed = true
			out.Why = strings.TrimSpace(r.FailureWhy)
			if out.Why == "" {
				out.Why = "the image build failed"
			}
		default:
			return nil, nil
		}
		return out, nil
	}
}
