package agent

import (
	"context"
	"errors"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

type fakeRepairer struct {
	calls int
	err   error
}

func (f *fakeRepairer) RepairListRights(context.Context) (int, error) {
	f.calls++
	return 1, f.err
}

// OPS120: the list right of the runner accounts is repaired before the agent
// takes work, from the controller's own healer or from the runner backend.
func TestRepairListRightsAtStartRunsTheBackendStep(t *testing.T) {
	f := &fakeRepairer{}
	repairListRightsAtStart(context.Background(), Config{Runners: nil, Healer: healerWith{f}})
	if f.calls != 1 {
		t.Fatalf("calls = %d", f.calls)
	}
}

func TestRepairListRightsAtStartFailureIsNotFatal(t *testing.T) {
	f := &fakeRepairer{err: errors.New("icacls exited 5")}
	repairListRightsAtStart(context.Background(), Config{Healer: healerWith{f}})
	if f.calls != 1 {
		t.Fatalf("calls = %d", f.calls)
	}
}

func TestRepairListRightsAtStartWithoutAStepDoesNothing(t *testing.T) {
	repairListRightsAtStart(context.Background(), Config{})
}

// healerWith is a ServiceHealer that also has the repair step.
type healerWith struct{ *fakeRepairer }

func (healerWith) HealServices(context.Context) ([]backend.ServiceHealth, error) { return nil, nil }
