package container

import (
	"context"
	"testing"
)

// CRSP965: a pool that is not there has no beat, and no exec is tried.
func TestSupervisorBeatAgeWithNoPool(t *testing.T) {
	r := newRig(t)
	if _, known, err := r.b.SupervisorBeatAge(context.Background()); known || err != nil {
		t.Fatalf("known %v err %v", known, err)
	}
	if r.f.count("exec") != 0 {
		t.Fatalf("%s", r.f.text())
	}
}
