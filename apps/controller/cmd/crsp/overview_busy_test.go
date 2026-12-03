package main

import (
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// OPS100: only busy runners go to the Overview, a pool runner with the repository it serves.
func TestBusyRunnersKeepsBusyOnly(t *testing.T) {
	vs := []runners.View{
		{Record: runners.Record{ID: "r1", Name: "a"}, State: runners.Idle},
		{Record: runners.Record{ID: "r2", Name: "b", CurrentJob: "77"}, State: runners.Busy, Serving: "acme/web", MachineName: "m1"},
		{Record: runners.Record{ID: "r3", Name: "c"}, State: runners.Offline},
	}
	got := busyRunners(vs)
	if len(got) != 1 || got[0].ID != "r2" || got[0].Repository != "acme/web" || got[0].CurrentJob != "77" || got[0].MachineName != "m1" {
		t.Fatalf("busyRunners = %+v", got)
	}
}
