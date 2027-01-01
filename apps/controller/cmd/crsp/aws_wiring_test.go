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
	a, err := newAwsService(context.Background(), sec, "test", nil)
	if err != nil {
		t.Fatal(err)
	}
	c, err := a.Status(context.Background())
	if err != nil || c.State != aws.NotConnected {
		t.Fatalf("%v %v", c.State, err)
	}
	b, err := newAwsService(context.Background(), sec, "test", nil)
	if err != nil || a.ControllerID == "" || a.ControllerID != b.ControllerID {
		t.Fatalf("controller ids %q %q %v", a.ControllerID, b.ControllerID, err)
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
