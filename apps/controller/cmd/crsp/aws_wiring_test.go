package main

import (
	"context"
	"errors"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

// CRSP881: the AWS connection starts not connected, makes no AWS call at start, and writes no secret at start (an
// upgraded install must not gain a file just by starting, lifecycle LC-11). The controller id is made on first need and kept.
func TestNewAwsServiceStartsNotConnectedAndWritesNothing(t *testing.T) {
	sec := secrets.NewMemory()
	a, err := newAwsService(context.Background(), sec, "test", nil)
	if err != nil {
		t.Fatal(err)
	}
	c, err := a.Status(context.Background())
	if err != nil || c.State != aws.NotConnected {
		t.Fatalf("%v %v", c.State, err)
	}
	if _, err := sec.Get(context.Background(), "crsp/aws/controller-id"); !errors.Is(err, secrets.ErrNotFound) {
		t.Fatalf("start wrote the controller id: %v", err)
	}
	id, err := a.Store.ControllerID(context.Background())
	if err != nil || id == "" {
		t.Fatalf("first need: %q %v", id, err)
	}
	b, err := newAwsService(context.Background(), sec, "test", nil)
	if err != nil {
		t.Fatal(err)
	}
	if again, err := b.Store.ControllerID(context.Background()); err != nil || again != id {
		t.Fatalf("controller ids %q %q %v", id, again, err)
	}
}

// CRSP883: the doctor gets the three AWS rows only when the AWS service exists, and the rows give nothing while AWS is not connected.
func TestAwsDoctorChecksAreAddedOnlyWithTheService(t *testing.T) {
	if got := awsDoctorChecks(nil, nil, nil); len(got) != 0 {
		t.Fatalf("with no service: %d checks", len(got))
	}
	a, err := newAwsService(context.Background(), secrets.NewMemory(), "test", nil)
	if err != nil {
		t.Fatal(err)
	}
	cs := awsDoctorChecks(nil, a, nil)
	if len(cs) != 3 {
		t.Fatalf("%d checks", len(cs))
	}
	src := awsCloudSource{svc: a}
	if st, err := src.CloudStatus(context.Background()); err != nil || st.Connected {
		t.Fatalf("not connected reads %+v %v", st, err)
	}
}
