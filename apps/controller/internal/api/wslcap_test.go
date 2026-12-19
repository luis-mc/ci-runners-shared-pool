package api

import (
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// R5.99: machineToAPI maps the WSL cap; none is absent, applied values of 0 are
// absent, and a reason is shown only when there is one.
func TestMachineToAPIWSLCap(t *testing.T) {
	now := time.Now()
	view := func(w *machines.WSLCap) machines.View {
		return machines.View{Policy: machines.Policy{WSLCap: w}}
	}
	if got := machineToAPI(view(nil), now).Policy.WslCap; got != nil {
		t.Fatalf("no cap: %+v", got)
	}
	for _, c := range []struct {
		name         string
		in           machines.WSLCap
		mem, procs   *int
		detail       *string
		jobs         int
		restartedIdl bool
	}{
		{name: "nothing applied yet", in: machines.WSLCap{State: machines.WSLCapPendingIdle, DesiredMemoryGiB: 16, DesiredProcessors: 4, RunningLinuxJobs: 2}, jobs: 2},
		{name: "applied", in: machines.WSLCap{State: machines.WSLCapApplied, DesiredMemoryGiB: 16, DesiredProcessors: 4, AppliedMemoryGiB: 16, AppliedProcessors: 4, RestartedIdle: true},
			mem: new(16), procs: new(4), restartedIdl: true},
		{name: "failed", in: machines.WSLCap{State: machines.WSLCapFailed, Detail: "disk full", DesiredMemoryGiB: 16, DesiredProcessors: 4, AppliedMemoryGiB: 8},
			mem: new(8), detail: new("disk full")},
	} {
		w := machineToAPI(view(&c.in), now).Policy.WslCap
		if w == nil || string(w.State) != c.in.State || w.DesiredMemoryGib != 16 || w.DesiredProcessors != 4 ||
			w.RunningLinuxJobs != c.jobs || w.RestartedIdle != c.restartedIdl {
			t.Fatalf("%s: %+v", c.name, w)
		}
		same := func(a, b *int) bool { return (a == nil) == (b == nil) && (a == nil || *a == *b) }
		if !same(w.AppliedMemoryGib, c.mem) || !same(w.AppliedProcessors, c.procs) || (w.Detail == nil) != (c.detail == nil) || (c.detail != nil && *w.Detail != *c.detail) {
			t.Fatalf("%s: optional fields %+v", c.name, w)
		}
	}
}
