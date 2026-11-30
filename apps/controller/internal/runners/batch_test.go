package runners

import (
	"context"
	"fmt"
	"testing"
)

// countingMachines is a Machines with the batched name read; it counts calls.
type countingMachines struct {
	single, batch int
}

func (c *countingMachines) GetMachine(_ context.Context, id string) (Machine, error) {
	c.single++
	return Machine{ID: id, Name: "name-" + id}, nil
}

func (c *countingMachines) MachineNames(_ context.Context, ids []string) (map[string]string, error) {
	c.batch++
	out := map[string]string{}
	for _, id := range ids {
		out[id] = "name-" + id
	}
	return out, nil
}

// CRSP443: a list of runners on 50 machines reads machine names once.
func TestViewsReadMachineNamesInOneBatch(t *testing.T) {
	cm := &countingMachines{}
	s := &Service{Machines: cm}
	var recs []Record
	for i := 0; i < 50; i++ {
		recs = append(recs, Record{ID: fmt.Sprintf("r%d", i), Name: fmt.Sprintf("r%d", i), MachineID: fmt.Sprintf("m%d", i%25)})
	}
	out := s.views(context.Background(), recs, false)
	if len(out) != 50 {
		t.Fatalf("views = %d", len(out))
	}
	if cm.single != 0 || cm.batch != 1 {
		t.Fatalf("single lookups = %d, batched reads = %d; want 0 and 1", cm.single, cm.batch)
	}
	for _, v := range out {
		if v.MachineName != "name-"+v.MachineID {
			t.Fatalf("machine name of %s = %q", v.ID, v.MachineName)
		}
	}
}

// A Machines without the batched read still works, one lookup per distinct machine.
func TestViewsFallBackToSingleLookups(t *testing.T) {
	s := &Service{Machines: fakeMachines{"m1": {ID: "m1", Name: "box"}}}
	out := s.views(context.Background(), []Record{{ID: "a", Name: "a", MachineID: "m1"}, {ID: "b", Name: "b", MachineID: "gone"}}, false)
	if out[0].MachineName != "box" || out[1].MachineName != "gone" {
		t.Fatalf("names = %q %q", out[0].MachineName, out[1].MachineName)
	}
}
