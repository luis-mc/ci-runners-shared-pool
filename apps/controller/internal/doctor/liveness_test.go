package doctor

import (
	"context"
	"testing"
	"time"
)

type liveFleet struct {
	Fleet
	ms []Machine
}

func (f liveFleet) Machines(context.Context) ([]Machine, error) { return f.ms, nil }

// CRSP828 c: a stored "offline" and "no heartbeat" finding follows the machine once its agent is back,
// with no new run; a machine that is still silent keeps its finding.
func TestHeartbeatClearsOfflineFinding(t *testing.T) {
	e, st := newEngine(one("machine.online", Fail, "start the agent"), one("machine.health.heartbeat", Fail, "start the agent"))
	now := e.Now()
	e.Env = func(context.Context) (Env, error) {
		return Env{Fleet: liveFleet{ms: []Machine{
			{ID: "m1", Name: "alpha", Online: true, LastSeen: now.Add(-5 * time.Second)},
		}}}, nil
	}
	if _, err := e.Run(context.Background(), Scope{}, TriggerCLI, ""); err != nil {
		t.Fatal(err)
	}
	if fs, _, _ := st.Latest(context.Background(), "", ""); len(fs) == 0 || fs[0].Severity != Fail {
		t.Fatalf("setup: %+v", fs)
	}
	svc := &Service{Engine: e}
	got, err := svc.Findings(context.Background(), "", "")
	if err != nil {
		t.Fatal(err)
	}
	for _, f := range got.Items {
		if string(f.Severity) != "ok" {
			t.Fatalf("a finding of an online machine is still %v: %+v", f.Severity, f)
		}
	}
	// the machine is silent: the findings stay.
	e.Env = func(context.Context) (Env, error) {
		return Env{Fleet: liveFleet{ms: []Machine{{ID: "m1", Name: "alpha", Online: false, LastSeen: now.Add(-time.Hour)}}}}, nil
	}
	got, _ = svc.Findings(context.Background(), "", "")
	for _, f := range got.Items {
		if string(f.Severity) == "ok" {
			t.Fatalf("a silent machine must keep its finding: %+v", f)
		}
	}
}

// CRSP828 a: Run checks again asks the agents to re-probe first, and a silent agent never holds the run.
func TestRunReprobesFirstAndNeverWaitsLong(t *testing.T) {
	e, _ := newEngine(one("machine.online", OK, ""))
	asked := make(chan struct{}, 1)
	svc := &Service{Engine: e, Reprobe: func(ctx context.Context) { asked <- struct{}{} }}
	if _, err := svc.Run(context.Background(), nil, "api", "tester"); err != nil {
		t.Fatal(err)
	}
	select {
	case <-asked:
	default:
		t.Fatal("the run did not ask the agents first")
	}
	old := ReprobeWait
	ReprobeWait = 50 * time.Millisecond
	defer func() { ReprobeWait = old }()
	hang := &Service{Engine: e, Reprobe: func(ctx context.Context) { <-time.After(5 * time.Second) }}
	start := time.Now()
	if _, err := hang.Run(context.Background(), nil, "api", "tester"); err != nil {
		t.Fatal(err)
	}
	if time.Since(start) > 2*time.Second {
		t.Fatal("a silent agent held the run")
	}
	panicky := &Service{Engine: e, Reprobe: func(ctx context.Context) { panic("boom") }}
	if _, err := panicky.Run(context.Background(), nil, "api", "tester"); err != nil {
		t.Fatal(err)
	}
}
