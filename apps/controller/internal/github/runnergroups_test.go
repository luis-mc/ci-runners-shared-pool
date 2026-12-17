package github

import (
	"context"
	"errors"
	"testing"
)

func TestRunnerGroupPublicOnce(t *testing.T) { // D785: crsp changes it, asks once
	e := newEnv(t)
	e.fake.AddInstall(20, "acme", "Organization", 1)
	g := e.fake.AddGroup("acme", "crsp", "selected", 5)
	ctx := context.Background()

	on, err := e.client.RunnerGroupPublic(ctx, 20, "acme", g.ID)
	if err != nil || on {
		t.Fatalf("starts off: %v %v", on, err)
	}
	changed, err := e.client.EnsureRunnerGroupPublic(ctx, 20, "acme", g.ID)
	if err != nil || !changed || !g.AllowsPublic {
		t.Fatalf("first ensure: %v %v %v", changed, err, g.AllowsPublic)
	}
	if g.Visibility != "selected" {
		t.Fatalf("visibility must stay selected, got %q", g.Visibility)
	}
	changed, err = e.client.EnsureRunnerGroupPublic(ctx, 20, "acme", g.ID)
	if err != nil || changed {
		t.Fatalf("second ensure writes nothing: %v %v", changed, err)
	}
	if err := e.client.SetRunnerGroupPublic(ctx, 20, "acme", g.ID, false); err != nil || g.AllowsPublic {
		t.Fatalf("turn off: %v %v", err, g.AllowsPublic)
	}
}

func TestRunnerGroupPublicUnknownGroup(t *testing.T) {
	e := newEnv(t)
	e.fake.AddInstall(20, "acme", "Organization", 1)
	e.fake.AddGroup("acme", "crsp", "selected")
	if err := e.client.SetRunnerGroupPublic(context.Background(), 20, "acme", 9999, true); !errors.Is(err, ErrNotFound) {
		t.Fatalf("unknown group: %v", err)
	}
}
