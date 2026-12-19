package machines_test

import (
	"context"
	"testing"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// R5.99, D769: HandleAccepting stores the WSL cap report, clears it when the
// agent stops sending one, and tells the console only when it changed.
func TestHandleAcceptingWSLCap(t *testing.T) {
	e, id, _ := setup(t)
	ctx := context.Background()
	notes := func() int { e.Note.mu.Lock(); defer e.Note.mu.Unlock(); return len(e.Note.state) }
	send := func(c *agentv1.WslCapReport) {
		e.Svc.HandleAccepting(ctx, id, &agentv1.AcceptingReport{Accepting: true, WslCap: c})
	}
	pending := &agentv1.WslCapReport{DesiredMemoryGib: 16, DesiredProcessors: 4, AppliedMemoryGib: 8, AppliedProcessors: 2,
		State: machines.WSLCapPendingIdle, RunningLinuxJobs: 2}
	for _, c := range []struct {
		name   string
		report *agentv1.WslCapReport
		want   *machines.WSLCap
		notify bool
	}{
		{"none from the start", nil, nil, true}, // the first report of the machine always notifies
		{"stored", pending, &machines.WSLCap{State: machines.WSLCapPendingIdle, DesiredMemoryGiB: 16, DesiredProcessors: 4, AppliedMemoryGiB: 8, AppliedProcessors: 2, RunningLinuxJobs: 2}, true},
		{"same again", pending, &machines.WSLCap{State: machines.WSLCapPendingIdle, DesiredMemoryGiB: 16, DesiredProcessors: 4, AppliedMemoryGiB: 8, AppliedProcessors: 2, RunningLinuxJobs: 2}, false},
		{"failed with a reason", &agentv1.WslCapReport{DesiredMemoryGib: 16, DesiredProcessors: 4, State: machines.WSLCapFailed, Detail: "disk full"},
			&machines.WSLCap{State: machines.WSLCapFailed, Detail: "disk full", DesiredMemoryGiB: 16, DesiredProcessors: 4}, true},
		{"applied after an idle restart", &agentv1.WslCapReport{DesiredMemoryGib: 16, DesiredProcessors: 4, AppliedMemoryGib: 16, AppliedProcessors: 4, State: machines.WSLCapApplied, RestartedIdle: true},
			&machines.WSLCap{State: machines.WSLCapApplied, DesiredMemoryGiB: 16, DesiredProcessors: 4, AppliedMemoryGiB: 16, AppliedProcessors: 4, RestartedIdle: true}, true},
		{"cleared", nil, nil, true},
	} {
		before := notes()
		send(c.report)
		got := e.Svc.Policy(id).WSLCap
		switch {
		case c.want == nil && got != nil, c.want != nil && (got == nil || *got != *c.want):
			t.Fatalf("%s: stored %+v, want %+v", c.name, got, c.want)
		}
		if changed := notes() > before; changed != c.notify {
			t.Fatalf("%s: notified = %v, want %v", c.name, changed, c.notify)
		}
	}
}
