package main

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

// CRSP881: the AWS connection starts not connected, makes no AWS call at start, and keeps one controller id.
func TestNewAwsServiceStartsNotConnectedWithAStableControllerID(t *testing.T) {
	sec := secrets.NewMemory()
	a, err := newAwsService(context.Background(), sec, "test")
	if err != nil {
		t.Fatal(err)
	}
	c, err := a.Status(context.Background())
	if err != nil || c.State != aws.NotConnected {
		t.Fatalf("%v %v", c.State, err)
	}
	b, err := newAwsService(context.Background(), sec, "test")
	if err != nil || a.ControllerID == "" || a.ControllerID != b.ControllerID {
		t.Fatalf("controller ids %q %q %v", a.ControllerID, b.ControllerID, err)
	}
}
