package checks

import (
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// machines R5.68, OPS61: the finding when the configured pool or the WSL cap
// is above total RAM less the host p95, with a link to the machine page.
func TestPoolMemoryFinding(t *testing.T) {
	mk := func(id string, p doctor.PoolMemory) doctor.Machine {
		m := healthyMachine()
		m.ID, m.Name, m.PoolMemory = id, id, p
		return m
	}
	const total = 32 * gib
	fl := &fleet{machines: []doctor.Machine{
		mk("pool-over", doctor.PoolMemory{TotalBytes: total, PoolGiB: 24, HostP95Bytes: 10 * gib, HostReady: true}),
		mk("cap-over", doctor.PoolMemory{TotalBytes: total, PoolGiB: 8, WSLCapBytes: 26 * gib, HostP95Bytes: 10 * gib, HostReady: true}),
		mk("both-over", doctor.PoolMemory{TotalBytes: total, PoolGiB: 24, WSLCapBytes: 28 * gib, HostP95Bytes: 10 * gib, HostReady: true}),
		mk("fits", doctor.PoolMemory{TotalBytes: total, PoolGiB: 16, WSLCapBytes: 20 * gib, HostP95Bytes: 10 * gib, HostReady: true}),
		mk("measuring", doctor.PoolMemory{TotalBytes: total, PoolGiB: 30, HostP95Bytes: 10 * gib}),
		mk("nothing-set", doctor.PoolMemory{TotalBytes: total, HostP95Bytes: 10 * gib, HostReady: true}),
		mk("no-facts", doctor.PoolMemory{PoolGiB: 30, HostP95Bytes: 10 * gib, HostReady: true}),
	}}
	got := map[string]doctor.Finding{}
	for _, f := range run(t, doctor.Env{Fleet: fl}, "machine.pool.memory") {
		got[f.Subject.Name] = f
	}
	if len(got) != 4 {
		t.Fatalf("only machines with something to say get a finding: %+v", got)
	}
	for _, f := range got {
		wantSaw(t, f)
	}
	for name, want := range map[string]string{"pool-over": "the pool is 24.0 GiB", "cap-over": "cap in .wslconfig is 26.0 GiB", "both-over": "the pool is 24.0 GiB and the WSL memory cap"} {
		f := got[name]
		if f.Severity != doctor.Warn || !strings.Contains(f.Detail, want) || !strings.Contains(f.Detail, "up to 10.0 GiB (p95, 7 days)") ||
			!strings.Contains(f.Detail, "22.0 GiB") || f.Fix.Link != "/pool/machines/"+name || !strings.Contains(f.Detail, "WSL restarts") {
			t.Fatalf("%s: %+v", name, f)
		}
	}
	if got["fits"].Severity != doctor.OK {
		t.Fatalf("fits: %+v", got["fits"])
	}
	// CRSP975: a cap above the room is changed by hand until the console can do it.
	for _, name := range []string{"cap-over", "both-over"} {
		if fix := got[name].Fix.Text; !strings.Contains(fix, "by hand") || !strings.Contains(fix, "memory=22GB") || !strings.Contains(fix, "console cannot do this yet") {
			t.Fatalf("%s fix: %q", name, fix)
		}
	}
}

// CRSP975: the controller's pool verdict does not hide a WSL cap above the room.
func TestPoolMemoryCapWarnsBesideTheVerdict(t *testing.T) {
	m := healthyMachine()
	m.PoolMemory = doctor.PoolMemory{TotalBytes: 32 * gib, PoolGiB: 24, WSLCapBytes: 27 * gib, HostP95Bytes: 20 * gib, HostReady: true,
		Verdict: &doctor.PoolVerdict{Known: true, OK: true, RoomGiB: 25}}
	fs := run(t, doctor.Env{Fleet: &fleet{machines: []doctor.Machine{m}}}, "machine.pool.memory")
	if len(fs) != 1 || fs[0].Severity != doctor.Warn || !strings.Contains(fs[0].Detail, "cap in .wslconfig is 27.0 GiB") ||
		strings.Contains(fs[0].Detail, "the pool is") || !strings.Contains(fs[0].Fix.Text, "by hand") {
		t.Fatalf("%+v", fs)
	}
}

func TestPoolMemoryOfflineMachineIsSkipped(t *testing.T) {
	m := healthyMachine()
	m.Online = false
	m.PoolMemory = doctor.PoolMemory{TotalBytes: 32 * gib, PoolGiB: 30, HostP95Bytes: 10 * gib, HostReady: true}
	fs := run(t, doctor.Env{Fleet: &fleet{machines: []doctor.Machine{m}}}, "machine.pool.memory")
	if len(fs) != 1 || fs[0].Severity != doctor.Skip {
		t.Fatalf("%+v", fs)
	}
}

// LOOK496: with the controller's own verdict, Doctor says what the Runners tab says, and the row opens the settings.
func TestPoolMemoryUsesControllerVerdict(t *testing.T) {
	mk := func(id string, v *doctor.PoolVerdict) doctor.Machine {
		m := healthyMachine()
		m.ID, m.Name = id, id
		m.PoolMemory = doctor.PoolMemory{TotalBytes: 27 * gib, PoolGiB: 16, HostP95Bytes: 20 * gib, HostReady: true, Verdict: v}
		return m
	}
	fl := &fleet{machines: []doctor.Machine{
		mk("fits", &doctor.PoolVerdict{Known: true, OK: true, RoomGiB: 18}),
		mk("over", &doctor.PoolVerdict{Known: true, OK: false, Reason: "the pool needs more memory than the PC can spare", RoomGiB: 6}),
		mk("unknown", &doctor.PoolVerdict{}),
	}}
	got := map[string]doctor.Finding{}
	for _, f := range run(t, doctor.Env{Fleet: fl}, "machine.pool.memory") {
		got[f.Subject.Name] = f
	}
	if len(got) != 2 || got["fits"].Severity != doctor.OK {
		t.Fatalf("fits says OK, unknown says nothing: %+v", got)
	}
	o := got["over"]
	if o.Severity != doctor.Warn || o.Fix.Link != "/pool/machines/over?tab=settings" || o.Fix.Button != "Open over settings" {
		t.Fatalf("over: %+v", o)
	}
}
