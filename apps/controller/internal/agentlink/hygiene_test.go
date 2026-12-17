package agentlink

import (
	"context"
	"testing"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

type fakeHygiene struct {
	cleanNow bool
	reported map[string]string
	keep     bool
	pending  bool
}

func (f *fakeHygiene) ReportClean(_ context.Context, _, name string, _ int64, why string) error {
	f.reported[name] = why
	return nil
}
func (f *fakeHygiene) KeepDependencies(context.Context, string, string) bool { return f.keep }
func (f *fakeHygiene) ClearCachePending(string, string) bool                 { return f.pending }
func (f *fakeHygiene) CleanNowPending(string, string) bool                   { return f.cleanNow }

// R5.90, R5.91: the report of the agent reaches the controller and the answer
// carries the keep setting and a waiting Clear now. A report taken while a
// Clear now waits does not end it.
func TestRunnerCleanReportIsAnsweredWithTheSettings(t *testing.T) {
	var sent []*agentv1.RunnerHygiene
	l := New(sendFn(func(_ string, m *agentv1.SessionResponse) error {
		sent = append(sent, m.GetRunnerHygiene())
		return nil
	}))
	h := &fakeHygiene{reported: map[string]string{}, keep: false}
	l.Hygiene = h
	msg := &agentv1.SessionRequest{Message: &agentv1.SessionRequest_RunnerClean{RunnerClean: &agentv1.RunnerClean{
		Runners: []*agentv1.RunnerCleanStatus{{RunnerName: "r1", UncleanReason: "left /tmp/x"}},
	}}}
	if !l.OnMessage("m1", msg) {
		t.Fatal("not handled")
	}
	if h.reported["r1"] != "left /tmp/x" || len(sent) != 1 || sent[0].GetKeepDependencies() || sent[0].GetClearCache() {
		t.Fatalf("reported %v sent %v", h.reported, sent)
	}
	h.pending, h.keep = true, true
	delete(h.reported, "r1")
	l.OnMessage("m1", msg)
	if _, ok := h.reported["r1"]; ok {
		t.Fatal("a report ended a Clear now that was not carried out")
	}
	if len(sent) != 2 || !sent[1].GetClearCache() || !sent[1].GetKeepDependencies() {
		t.Fatalf("sent %v", sent)
	}
}

// CRSP717: while a Clean up now waits, a plain report does not end it and the
// answer carries clean_now; the report that follows the clean-up does.
func TestRunnerCleanNowIsSentAndEndedByItsReport(t *testing.T) {
	var sent []*agentv1.RunnerHygiene
	l := New(sendFn(func(_ string, m *agentv1.SessionResponse) error {
		sent = append(sent, m.GetRunnerHygiene())
		return nil
	}))
	h := &fakeHygiene{reported: map[string]string{}, cleanNow: true}
	l.Hygiene = h
	plain := &agentv1.SessionRequest{Message: &agentv1.SessionRequest_RunnerClean{RunnerClean: &agentv1.RunnerClean{
		Runners: []*agentv1.RunnerCleanStatus{{RunnerName: "r1", UncleanReason: "old"}},
	}}}
	l.OnMessage("m1", plain)
	if _, ok := h.reported["r1"]; ok || len(sent) != 1 || !sent[0].GetCleanNow() {
		t.Fatalf("reported %v sent %v", h.reported, sent)
	}
	done := &agentv1.SessionRequest{Message: &agentv1.SessionRequest_RunnerClean{RunnerClean: &agentv1.RunnerClean{
		Runners: []*agentv1.RunnerCleanStatus{{RunnerName: "r1", CleanedNow: true}},
	}}}
	l.OnMessage("m1", done)
	if why, ok := h.reported["r1"]; !ok || why != "" {
		t.Fatalf("the report after the clean-up must arrive: %v", h.reported)
	}
}

// OPS126: a Clean up now is pushed to the agent without a report, with the
// runner's keep setting.
func TestPushCleanNowReachesTheAgentWithoutAReport(t *testing.T) {
	var sent []*agentv1.RunnerHygiene
	l := New(sendFn(func(_ string, m *agentv1.SessionResponse) error {
		sent = append(sent, m.GetRunnerHygiene())
		return nil
	}))
	l.Hygiene = &fakeHygiene{reported: map[string]string{}, keep: true}
	l.PushCleanNow("m1", "pool-2")
	if len(sent) != 1 || !sent[0].GetCleanNow() || sent[0].GetRunnerName() != "pool-2" || !sent[0].GetKeepDependencies() {
		t.Fatalf("sent %v", sent)
	}
}
