package main

import (
	"context"
	"slices"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poollayers"
)

// CRSP522: the pool layers service steps only over the agent link.
func TestPoolLayersStepOnlyOverTheAgentLink(t *testing.T) {
	if svc := newPoolLayers(nil, nil, nil); svc == nil {
		t.Fatal("no service")
	}
	if _, err := (linkSteps{}).RunStep(context.Background(), "m1", poollayers.Step{Action: "state"}); err == nil {
		t.Fatal("a step ran without an agent link")
	}
}

// IMG10: only live Linux machines are repaired.
func TestLinuxMachineIDsSkipsRemovedAndOffline(t *testing.T) {
	views := []machines.View{
		{Machine: machines.Machine{ID: "up", OS: "linux", Online: true}},
		{Machine: machines.Machine{ID: "off", OS: "linux"}},
		{Machine: machines.Machine{ID: "gone", OS: "linux", Online: true, State: "removed", RemovedAt: time.Now()}},
		{Machine: machines.Machine{ID: "win", OS: "windows", Online: true}},
	}
	if got := linuxMachineIDs(views); !slices.Equal(got, []string{"up"}) {
		t.Fatalf("%v", got)
	}
}
