package main

import (
	"testing"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machinehealth"
)

// The Doctor reads the health through doctorHealth: unknown stays unknown, and a
// machine that never reported gives no values.
func TestDoctorHealthMapping(t *testing.T) {
	if h := doctorHealth(machinehealth.View{MachineID: "m"}); h.Reported || len(h.Disks) != 0 {
		t.Fatalf("%+v", h)
	}
	days := 1.5
	v := machinehealth.View{MachineID: "m", Reported: true, AgentOutOfDate: true, RestartMayHitJobs: true, OOMRecent: true,
		Disks: []machinehealth.Disk{{OtherRoles: []string{"docker"}, Role: "system", Path: "/", Known: true, FreePct: 8, DaysUntilFull: &days}},
		Report: &agentv1.HealthReport{
			Updates:      &agentv1.UpdateHealth{Known: true, RestartPending: true},
			Power:        &agentv1.PowerHealth{SourceKnown: true, OnBattery: true},
			Connectivity: &agentv1.ConnectivityHealth{SkewKnown: true, ClockSkewSeconds: -40},
			Thermal:      &agentv1.ThermalHealth{UnknownReason: "needs admin"},
		}}
	h := doctorHealth(v)
	if !h.Reported || !h.RestartPending || !h.RestartMayHitJobs || !h.BatteryKnown || !h.OnBattery || h.SkewSeconds != -40 || !h.AgentOutOfDate || !h.OOMRecent {
		t.Fatalf("%+v", h)
	}
	if h.ThrottleKnown || h.SleepKnown || len(h.Disks) != 1 || len(h.Disks[0].OtherRoles) != 1 || *h.Disks[0].DaysUntilFull != 1.5 {
		t.Fatalf("unknown values must stay unknown: %+v", h)
	}
}

// OPS104: the Doctor sees the pool containers that spin and the ones crsp gave up on.
func TestDoctorHealthReadsPoolUse(t *testing.T) {
	v := machinehealth.View{MachineID: "m", Reported: true, Report: &agentv1.HealthReport{PoolUse: &agentv1.PoolUseHealth{Known: true, Containers: []*agentv1.PoolContainerUse{
		{Name: "a", Running: true, CpuPct: 120, SpinSeconds: 700, Spinning: true}, {Name: "b", Running: true, CpuPct: 90, SpinSeconds: 60}, {Name: "c", GaveUp: true}}}}}
	h := doctorHealth(v)
	if !h.PoolKnown || len(h.PoolSpins) != 1 || h.PoolSpins[0].Name != "a" || h.PoolSpins[0].Seconds != 700 || len(h.PoolGaveUp) != 1 || h.PoolGaveUp[0] != "c" {
		t.Fatalf("%+v", h)
	}
	v.Report.PoolUse = &agentv1.PoolUseHealth{UnknownReason: "not read"}
	if h := doctorHealth(v); h.PoolKnown || len(h.PoolSpins) != 0 {
		t.Fatalf("an unread pool is unknown, not quiet: %+v", h)
	}
}

// OPS104: the audit detail of a try says what happened in plain words.
func TestAutoStartDetailsAreInPlainWords(t *testing.T) {
	d := autoStartDetails(machinehealth.AutoStartEvent{Container: "crsp-persistent-pool", Attempt: 2, Outcome: "started", ExitCode: 255})
	if d["summary"] != "crsp-persistent-pool exited (code 255); crsp started it again (try 2)" || d["attempt"] != 2 || d["outcome"] != "started" {
		t.Errorf("%v", d)
	}
	d = autoStartDetails(machinehealth.AutoStartEvent{Container: "p", Attempt: 5, Outcome: "failed", ExitCode: 1, Error: "no space left"})
	if d["summary"] != "p exited (code 1); crsp could not start it again (try 5): no space left" {
		t.Errorf("%v", d)
	}
}
