package aws_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
)

type busyPool map[string]bool

func (b busyPool) Busy(_ context.Context, name string) bool { return b[name] }

// joined gives a connected service with a join script that holds no secret (the script here is a fixed line).
func joined(t *testing.T) (*env, busyPool) {
	t.Helper()
	e := newEnv(t)
	e.connect(t)
	pool := busyPool{}
	e.svc.Pool = pool
	e.svc.Join = func(_ context.Context, system string) (string, error) { return "#!/bin/sh\necho join " + system, nil }
	return e, pool
}

var linuxX64 = aws.LaunchRequest{Name: "box", Type: "c7a.xlarge", System: "linux-x64"}

func TestLaunchStartsOneTaggedInstanceAndKeepsARecord(t *testing.T) {
	e, _ := joined(t)
	ctx := context.Background()
	m, err := e.svc.LaunchMachine(ctx, linuxX64)
	if err != nil {
		t.Fatal(err)
	}
	if m.State != aws.MachineStarting || m.Instance == "" || m.Arch != "x64" || m.HourlyUSD <= 0 {
		t.Fatalf("machine: %+v", m)
	}
	ins := mustInstances(t, e)
	if len(ins) != 1 || ins[0].Tags[aws.TagKind] != aws.KindCloud || ins[0].Tags[aws.TagMachine] != m.ID {
		t.Fatalf("instances: %+v", ins)
	}
	ms, _, _ := e.svc.Machines(ctx)
	if len(ms) != 1 || ms[0].ID != m.ID {
		t.Fatalf("records: %+v", ms)
	}
}

func TestLaunchRefusesWhatTheOwnerDidNotAllow(t *testing.T) {
	e, _ := joined(t)
	ctx := context.Background()
	for name, req := range map[string]aws.LaunchRequest{
		"windows":       {Type: "c7a.xlarge", System: "windows-x64"},
		"size":          {Type: "c7a.2xlarge", System: "linux-x64"}, // not in the wizard's list
		"wrong arch":    {Type: "c7g.xlarge", System: "linux-x64"},
		"unknown price": {Type: "zz.huge", System: "linux-x64"},
	} {
		if _, err := e.svc.LaunchMachine(ctx, req); !errors.Is(err, aws.ErrBadRequest) {
			t.Errorf("%s: %v", name, err)
		}
	}
	if len(mustInstances(t, e)) != 0 {
		t.Fatal("a refused launch started an instance")
	}
}

func TestLaunchNeedsAConnection(t *testing.T) {
	e := newEnv(t)
	e.svc.Join = func(context.Context, string) (string, error) { return "x", nil }
	if _, err := e.svc.LaunchMachine(context.Background(), linuxX64); !errors.Is(err, aws.ErrNotConnected) {
		t.Fatalf("got %v", err)
	}
}

func TestLaunchStopsAtTheMostMachinesAndAtTheMonthlyLimit(t *testing.T) {
	e, _ := joined(t)
	ctx := context.Background()
	for i := 0; i < 2; i++ { // the default is 2 at once
		if _, err := e.svc.LaunchMachine(ctx, linuxX64); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := e.svc.LaunchMachine(ctx, linuxX64); !errors.Is(err, aws.ErrTooMany) {
		t.Fatalf("third: %v", err)
	}
	// A month that cost nearly all of the 20 USD leaves no room for one more hour.
	ms, _, _ := e.svc.Machines(ctx)
	for _, m := range ms {
		if _, err := e.svc.TerminateMachine(ctx, m.ID); err != nil {
			t.Fatal(err)
		}
	}
	*e.now = e.now.Add(98 * time.Hour) // time passes with none running
	ms, _, _ = e.svc.Machines(ctx)
	ms[0].Spans = []aws.Span{{Start: t0, End: t0.Add(97 * time.Hour), HourlyUSD: 0.2053}} // 19.9 USD
	if err := e.svc.Store.SaveMachines(ctx, ms); err != nil {
		t.Fatal(err)
	}
	if _, err := e.svc.StartMachine(ctx, ms[0].ID); !errors.Is(err, aws.ErrOverLimit) {
		t.Fatalf("over the limit: %v", err)
	}
}

func TestSpentCountsPerSecondInsideTheMonthOnly(t *testing.T) {
	now := time.Date(2027, 2, 10, 12, 0, 0, 0, time.UTC)
	ms := []aws.CloudMachine{{Spans: []aws.Span{
		{Start: time.Date(2027, 1, 31, 22, 0, 0, 0, time.UTC), End: time.Date(2027, 2, 1, 2, 0, 0, 0, time.UTC), HourlyUSD: 1}, // 2 hours of February
		{Start: now.Add(-30 * time.Minute), HourlyUSD: 2},                                                                      // still running: 1 USD
	}}}
	if got := aws.SpentUSD(ms, now); got < 2.999 || got > 3.001 {
		t.Fatalf("spent %v, want 3", got)
	}
}

func TestTerminateEndsTheInstanceAndRefusesWhileAJobRuns(t *testing.T) {
	e, pool := joined(t)
	ctx := context.Background()
	m, _ := e.svc.LaunchMachine(ctx, linuxX64)
	pool["box"] = true
	if _, err := e.svc.TerminateMachine(ctx, m.ID); !errors.Is(err, aws.ErrJobRunning) {
		t.Fatalf("busy: %v", err)
	}
	if e.fake.State(m.Instance) == "terminated" {
		t.Fatal("ended a machine that had a job")
	}
	pool["box"] = false
	got, err := e.svc.TerminateMachine(ctx, m.ID)
	if err != nil {
		t.Fatal(err)
	}
	if got.State != aws.MachineEnded || got.EndedBy != aws.EndedByOwner || got.Instance != "" || e.fake.State(m.Instance) != "terminated" {
		t.Fatalf("after: %+v", got)
	}
	if _, err := e.svc.TerminateMachine(ctx, m.ID); !errors.Is(err, aws.ErrBadRequest) {
		t.Fatalf("twice: %v", err)
	}
	if _, err := e.svc.TerminateMachine(ctx, "cm_nope"); !errors.Is(err, aws.ErrNoSuchMachine) {
		t.Fatalf("unknown: %v", err)
	}
}

func TestStartMakesANewInstanceForAnEndedMachineOnly(t *testing.T) {
	e, _ := joined(t)
	ctx := context.Background()
	m, _ := e.svc.LaunchMachine(ctx, linuxX64)
	if _, err := e.svc.StartMachine(ctx, m.ID); !errors.Is(err, aws.ErrRunningAlready) {
		t.Fatalf("running: %v", err)
	}
	if _, err := e.svc.TerminateMachine(ctx, m.ID); err != nil {
		t.Fatal(err)
	}
	again, err := e.svc.StartMachine(ctx, m.ID)
	if err != nil {
		t.Fatal(err)
	}
	if again.ID != m.ID || again.Name != "box" || again.Instance == "" || again.Instance == m.Instance || len(again.Spans) != 2 {
		t.Fatalf("restarted: %+v", again)
	}
}

func TestTickTurnsStartingIntoRunningAndEndsAnIdleMachine(t *testing.T) {
	e, pool := joined(t)
	ctx := context.Background()
	m, _ := e.svc.LaunchMachine(ctx, linuxX64)
	if _, err := e.svc.Tick(ctx); err != nil {
		t.Fatal(err)
	}
	ms, _, _ := e.svc.Machines(ctx)
	if ms[0].State != aws.MachineRunning {
		t.Fatalf("state %s", ms[0].State)
	}
	*e.now = e.now.Add(7 * time.Hour)
	pool["box"] = true // a job runs: the idle clock starts again
	if ended, _ := e.svc.Tick(ctx); len(ended) != 0 {
		t.Fatalf("ended a busy machine: %v", ended)
	}
	pool["box"] = false
	*e.now = e.now.Add(7*time.Hour + 59*time.Minute)
	if ended, _ := e.svc.Tick(ctx); len(ended) != 0 {
		t.Fatalf("ended before the idle hours: %v", ended)
	}
	*e.now = e.now.Add(2 * time.Minute)
	ended, err := e.svc.Tick(ctx)
	if err != nil || len(ended) != 1 || ended[0] != m.Instance {
		t.Fatalf("ended %v, %v", ended, err)
	}
	ms, _, _ = e.svc.Machines(ctx)
	if ms[0].State != aws.MachineEnded || ms[0].EndedBy != aws.EndedIdle {
		t.Fatalf("record: %+v", ms[0])
	}
}

func TestTickEndsEveryMachineAtTheMonthlyLimitEvenWithAJob(t *testing.T) {
	e, pool := joined(t)
	ctx := context.Background()
	m, _ := e.svc.LaunchMachine(ctx, linuxX64)
	pool["box"] = true
	*e.now = e.now.Add(100 * time.Hour) // 100 h x 0.2053 = 20.5 USD
	ended, err := e.svc.Tick(ctx)
	if err != nil || len(ended) != 1 || ended[0] != m.Instance {
		t.Fatalf("ended %v, %v", ended, err)
	}
	ms, spent, _ := e.svc.Machines(ctx)
	if ms[0].EndedBy != aws.EndedLimit || spent < 20 {
		t.Fatalf("record %+v spent %v", ms[0], spent)
	}
}

func TestTickMarksAnInstanceAWSLostAsEndedAndSweepsStrangers(t *testing.T) {
	e, _ := joined(t)
	ctx := context.Background()
	m, _ := e.svc.LaunchMachine(ctx, linuxX64)
	e.fake.Add(aws.Instance{ID: "i-stranger", State: "running", Tags: aws.Tags("ctl1", "cm_none", aws.KindCloud, e.now.Add(time.Hour))})
	if err := e.fake.Terminate(ctx, aws.Credentials{}, "", []string{m.Instance}, false); err != nil {
		t.Fatal(err)
	}
	ended, err := e.svc.Tick(ctx)
	if err != nil || len(ended) != 1 || ended[0] != "i-stranger" {
		t.Fatalf("swept %v, %v", ended, err)
	}
	ms, _, _ := e.svc.Machines(ctx)
	if ms[0].State != aws.MachineEnded || ms[0].EndedBy != aws.EndedLost {
		t.Fatalf("record %+v", ms[0])
	}
}

func TestDisconnectEndsTheMachinesAndForgetsTheirRecords(t *testing.T) {
	e, _ := joined(t)
	ctx := context.Background()
	m, _ := e.svc.LaunchMachine(ctx, linuxX64)
	if _, err := e.svc.Disconnect(ctx); err != nil {
		t.Fatal(err)
	}
	if e.fake.State(m.Instance) != "terminated" {
		t.Fatal("the instance was left running")
	}
	ms, _ := e.svc.Store.Machines(ctx)
	if len(ms) != 0 {
		t.Fatalf("records left: %+v", ms)
	}
}

func TestLaunchUserDataCarriesTheJoinScriptAndTheHostNameOnlyToEC2(t *testing.T) {
	e, _ := joined(t)
	ctx := context.Background()
	m, err := e.svc.LaunchMachine(ctx, aws.LaunchRequest{Name: "Box-1", Type: "c7a.xlarge", System: "linux-x64"})
	if err != nil {
		t.Fatal(err)
	}
	ud := e.fake.LastLaunch.UserData
	if !strings.HasPrefix(ud, "#!/bin/sh\nhostnamectl set-hostname box-1 ") || !strings.Contains(ud, "echo join linux-x64") {
		t.Fatalf("user data %q", ud)
	}
	if e.fake.LastLaunch.Image != "ami-fake-x64" {
		t.Errorf("image %q", e.fake.LastLaunch.Image)
	}
	ms, _ := e.svc.Store.Machines(ctx)
	if raw := ms[0].Name + ms[0].System + ms[0].Instance + m.ID; strings.Contains(raw, "echo join") {
		t.Fatal("the join script is stored in the record")
	}
}

func TestLaunchRefusesANameAShellCouldRead(t *testing.T) {
	e, _ := joined(t)
	for _, n := range []string{"a;reboot", "box name", "-x", strings.Repeat("a", 41), "$(id)"} {
		if _, err := e.svc.LaunchMachine(context.Background(), aws.LaunchRequest{Name: n, Type: "c7a.xlarge", System: "linux-x64"}); !errors.Is(err, aws.ErrBadRequest) {
			t.Errorf("%q: %v", n, err)
		}
	}
}
