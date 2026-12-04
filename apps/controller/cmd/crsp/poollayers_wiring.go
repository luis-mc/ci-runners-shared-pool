package main

import (
	"context"
	"errors"
	"log/slog"
	"slices"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poollayers"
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

// newPoolLayers is the Adder of layers to running pools: the files route over
// the agent link, the image route over the Images tab choice. No rebuild path
// is wired yet: an image layer is turned on and built in at the next image
// build (poollayers.Rebuilder).
func newPoolLayers(link *agentlink.Link, images poollayers.ImageLayers, logger *slog.Logger) *poollayers.Service {
	return &poollayers.Service{Steps: linkSteps{link: link}, Images: images,
		Log: func(msg string, kv ...any) { logger.Info(msg, kv...) }}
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
			logger.Debug("pool layer repair", "err", err)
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
