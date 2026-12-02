package main

import (
	"context"
	"testing"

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
