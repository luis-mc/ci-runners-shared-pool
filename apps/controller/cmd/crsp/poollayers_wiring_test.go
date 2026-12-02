package main

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poollayers"
)

type adderTaker struct{ got poollayers.Adder }

func (a *adderTaker) SetLayerAdder(x poollayers.Adder) { a.got = x }

// CRSP522: the Adder reaches a service that takes one; another is left alone.
func TestPoolLayersAreWiredToAServiceThatTakesThem(t *testing.T) {
	svc := newPoolLayers(nil, nil, nil)
	taker := &adderTaker{}
	if !wirePoolLayers(taker, svc) || taker.got != svc {
		t.Fatal("not wired")
	}
	if wirePoolLayers(struct{}{}, svc) {
		t.Fatal("wired to a service without the setter")
	}
	if _, err := (linkSteps{}).RunStep(context.Background(), "m1", poollayers.Step{Action: "state"}); err == nil {
		t.Fatal("a step ran without an agent link")
	}
}
