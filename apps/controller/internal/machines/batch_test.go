package machines_test

import (
	"context"
	"fmt"
	"sync/atomic"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// countRepo counts the settings and change reads that List makes.
type countRepo struct {
	machines.Repository
	oneSettings, oneChange, allSettings, allChanges atomic.Int64
}

func (c *countRepo) GetSettings(ctx context.Context, id string) (machines.Settings, error) {
	c.oneSettings.Add(1)
	return c.Repository.GetSettings(ctx, id)
}

func (c *countRepo) OpenChange(ctx context.Context, id string) (machines.Change, bool, error) {
	c.oneChange.Add(1)
	return c.Repository.OpenChange(ctx, id)
}

func (c *countRepo) ListSettings(ctx context.Context) (map[string]machines.Settings, error) {
	c.allSettings.Add(1)
	return c.Repository.ListSettings(ctx)
}

func (c *countRepo) OpenChanges(ctx context.Context) ([]machines.Change, error) {
	c.allChanges.Add(1)
	return c.Repository.OpenChanges(ctx)
}

// CRSP443: List with 50 machines makes a constant number of reads.
func TestListReadsSettingsAndChangesInTwoBatches(t *testing.T) {
	var cr *countRepo
	e := newEnv(t, func(o *machines.Options) {
		cr = &countRepo{Repository: o.Repo}
		o.Repo = cr
	})
	for i := 0; i < 50; i++ {
		e.joined(fmt.Sprintf("box-%d", i))
	}
	cr.oneSettings.Store(0)
	cr.oneChange.Store(0)
	cr.allSettings.Store(0)
	cr.allChanges.Store(0)
	vs, err := e.Svc.List(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if len(vs) < 50 {
		t.Fatalf("machines = %d", len(vs))
	}
	if cr.oneSettings.Load() != 0 || cr.oneChange.Load() != 0 || cr.allSettings.Load() != 1 || cr.allChanges.Load() != 1 {
		t.Fatalf("per-machine reads %d+%d, batched %d+%d; want 0+0 and 1+1",
			cr.oneSettings.Load(), cr.oneChange.Load(), cr.allSettings.Load(), cr.allChanges.Load())
	}
	for _, v := range vs {
		if v.Settings.JobSlots == 0 {
			t.Fatalf("machine %s has no settings", v.Machine.Name)
		}
	}
	names, err := e.Svc.Names(context.Background(), []string{vs[0].Machine.ID, "nope"})
	if err != nil || len(names) != 1 || names[vs[0].Machine.ID] != vs[0].Machine.Name {
		t.Fatalf("names = %v, %v", names, err)
	}
}
