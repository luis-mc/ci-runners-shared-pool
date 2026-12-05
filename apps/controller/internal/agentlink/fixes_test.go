package agentlink

import (
	"context"
	"errors"
	"testing"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// answering links a Sender that answers every fix message with res.
func answering(l **Link, res *agentv1.FixResult, seen *[]*agentv1.SessionResponse) sendFn {
	return func(machine string, m *agentv1.SessionResponse) error {
		*seen = append(*seen, m)
		var id string
		switch x := m.GetMessage().(type) {
		case *agentv1.SessionResponse_StartEngine:
			id = x.StartEngine.GetCommandId()
		case *agentv1.SessionResponse_CleanDisk:
			id = x.CleanDisk.GetCommandId()
		case *agentv1.SessionResponse_PeerReconnect:
			id = x.PeerReconnect.GetCommandId()
		default:
			return nil
		}
		r := res
		r.CommandId = id
		go (*l).OnMessage(machine, &agentv1.SessionRequest{Message: &agentv1.SessionRequest_FixResult{FixResult: r}})
		return nil
	}
}

func withReport(l *Link, id string, mutate func(*agentv1.MachineReport)) {
	rep := &agentv1.MachineReport{}
	mutate(rep)
	l.OnMessage(id, &agentv1.SessionRequest{Message: &agentv1.SessionRequest_MachineReport{MachineReport: rep}})
}

func TestFixActionsRoundTrip(t *testing.T) {
	var l *Link
	var seen []*agentv1.SessionResponse
	res := &agentv1.FixResult{Outcome: "done", BytesFreed: 42}
	l = New(answering(&l, res, &seen))
	withReport(l, "m1", func(r *agentv1.MachineReport) {
		r.EngineActions, r.PeerActions = true, true
		r.PeerRestartTargets = []string{"m2"}
	})

	out, err := l.StartEngine(context.Background(), "m1")
	if err != nil || !out.Done {
		t.Fatalf("start %v %v", out, err)
	}
	out, err = l.CleanDisk(context.Background(), "m1", agentv1.CleanTarget_CLEAN_TARGET_IMAGES)
	if err != nil || out.BytesFreed != 42 {
		t.Fatalf("clean %v %v", out, err)
	}
	cd := seen[1].GetCleanDisk()
	if len(cd.GetTargets()) != 1 || cd.GetTargets()[0] != agentv1.CleanTarget_CLEAN_TARGET_IMAGES {
		t.Fatalf("targets %v", cd)
	}
	res.WakeSent, res.HostAnswered = true, true
	out, err = l.PeerReconnect(context.Background(), "m1", "m2", "aa:bb:cc:dd:ee:ff", "192.168.1.9")
	if err != nil || !out.WakeSent || !out.HostAnswered || out.AgentRestarted {
		t.Fatalf("peer %v %v", out, err)
	}
	pr := seen[2].GetPeerReconnect()
	if pr.GetTargetMachineId() != "m2" || pr.GetMac() != "aa:bb:cc:dd:ee:ff" || pr.GetIp() != "192.168.1.9" {
		t.Fatalf("peer msg %v", pr)
	}
	if !l.PeerCanRestart("m1", "m2") || l.PeerCanRestart("m1", "m3") || l.PeerCanRestart("zz", "m2") {
		t.Fatal("peer restart targets")
	}
	if len(l.pendingFix) != 0 {
		t.Fatal("a fix stayed pending")
	}
}

func TestFixNotSupportedReason(t *testing.T) {
	var l *Link
	var seen []*agentv1.SessionResponse
	l = New(answering(&l, &agentv1.FixResult{Outcome: "not_supported", Reason: "Docker Desktop cannot be started from a service"}, &seen))
	withReport(l, "w1", func(r *agentv1.MachineReport) { r.EngineActions = true })
	out, err := l.StartEngine(context.Background(), "w1")
	if err != nil || out.Done || !out.NotSupported || out.Reason == "" {
		t.Fatalf("%v %v", out, err)
	}
}

func TestFixOldAgentGetsNothing(t *testing.T) {
	sent := 0
	l := New(sendFn(func(string, *agentv1.SessionResponse) error { sent++; return nil }))
	withReport(l, "old", func(*agentv1.MachineReport) {})
	if _, err := l.StartEngine(context.Background(), "old"); !errors.Is(err, ErrAgentCannotFixEngine) {
		t.Fatal(err)
	}
	if _, err := l.CleanDisk(context.Background(), "old"); !errors.Is(err, ErrAgentCannotFixEngine) {
		t.Fatal(err)
	}
	if _, err := l.PeerReconnect(context.Background(), "old", "m2", "aa:bb:cc:dd:ee:ff", "10.0.0.2"); !errors.Is(err, ErrAgentCannotBePeer) {
		t.Fatal(err)
	}
	if _, err := l.StartEngine(context.Background(), "never-reported"); !errors.Is(err, ErrAgentCannotFixEngine) {
		t.Fatal(err)
	}
	if sent != 0 {
		t.Fatalf("%d messages sent to old agents", sent)
	}
}

func TestFixOfflineAndNoAnswer(t *testing.T) {
	l := New(sendFn(func(string, *agentv1.SessionResponse) error { return errors.New("offline") }))
	withReport(l, "m1", func(r *agentv1.MachineReport) { r.EngineActions = true })
	if _, err := l.StartEngine(context.Background(), "m1"); err == nil {
		t.Fatal("offline must fail")
	}
	l2 := New(sendFn(func(string, *agentv1.SessionResponse) error { return nil }))
	withReport(l2, "m1", func(r *agentv1.MachineReport) { r.EngineActions = true })
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Millisecond)
	defer cancel()
	if _, err := l2.StartEngine(ctx, "m1"); !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("%v", err)
	}
}

func TestSameNetwork(t *testing.T) {
	for _, c := range []struct {
		a, b string
		want bool
	}{{"192.168.1.5", "192.168.1.200", true}, {"192.168.1.5", "192.168.2.5", false}, {"10.0.0.1", "bad", false}} {
		if SameNetwork(c.a, c.b) != c.want {
			t.Errorf("%v", c)
		}
	}
}

// Guard 5: an answer from another machine never completes the fix asked of this one.
func TestFixAnswerFromAnotherMachineIsIgnored(t *testing.T) {
	var l *Link
	l = New(sendFn(func(machine string, m *agentv1.SessionResponse) error {
		id := m.GetStartEngine().GetCommandId()
		// machine "evil" answers the command that was sent to "m1".
		go l.OnMessage("evil", &agentv1.SessionRequest{Message: &agentv1.SessionRequest_FixResult{FixResult: &agentv1.FixResult{CommandId: id, Outcome: "done"}}})
		return nil
	}))
	withReport(l, "m1", func(r *agentv1.MachineReport) { r.EngineActions = true })
	ctx, cancel := context.WithTimeout(context.Background(), 100*time.Millisecond)
	defer cancel()
	if out, err := l.StartEngine(ctx, "m1"); !errors.Is(err, context.DeadlineExceeded) || out.Done {
		t.Fatalf("a foreign answer was taken: %v %v", out, err)
	}
}
