package checks

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/fixes"
)

type limitSource struct {
	sts []doctor.RunnerLimitState
	err error
}

func (s limitSource) RunnerLimits(context.Context) ([]doctor.RunnerLimitState, error) {
	return s.sts, s.err
}

type timingSource struct {
	sts []doctor.GitHubTimingState
	err error
}

func (s timingSource) GitHubTiming(context.Context) ([]doctor.GitHubTimingState, error) {
	return s.sts, s.err
}

// CRSP832, CRSP838: a runner service in an old Windows job is a failing finding in plain words; the service names are
// only in the details line.
func TestRunnerOldLimitFailsAndNamesTheServices(t *testing.T) {
	src := limitSource{sts: []doctor.RunnerLimitState{
		{Machine: dnsMachine("pc"), CanFix: true, Services: 3, Stuck: []string{"svc-a", "svc-b"}},
		{Machine: dnsMachine("ok"), Services: 2},
		{Machine: dnsMachine("none")},
	}}
	fs := run(t, doctor.Env{Fleet: &fleet{machines: []doctor.Machine{dnsMachine("pc")}}, RunnerLimits: src}, "machine.runner.oldlimit")
	got := map[string]doctor.Finding{}
	for _, f := range fs {
		got[f.Subject.Name] = f
	}
	if len(got) != 2 {
		t.Fatalf("a machine with no runner service has no finding: %+v", fs)
	}
	w := got["pc"]
	if w.Severity != doctor.Fail || w.Title != "Runners on pc are running slowly after the update" || !strings.Contains(w.Detail, "svc-a, svc-b") || w.Fix.Text == "" {
		t.Fatalf("issue %+v", w)
	}
	for _, plain := range []string{w.Title, w.Saw, w.Fix.Text} {
		if strings.Contains(plain, "svc-") || strings.Contains(strings.ToLower(plain), "job object") || strings.Contains(plain, "old limit\"") {
			t.Fatalf("service names or jargon outside the details: %q", plain)
		}
	}
	if w.Saw != "2 runners on pc still run under the old limit." {
		t.Fatalf("saw %q", w.Saw)
	}
	if got["ok"].Severity != doctor.OK {
		t.Fatalf("ok %+v", got["ok"])
	}
}

// CRSP868: the Doctor shows the CPU percent of the old limit, and the time limit, when the agent read them.
func TestRunnerOldLimitShowsThePercentAndTheTimeLimit(t *testing.T) {
	src := limitSource{sts: []doctor.RunnerLimitState{
		{Machine: dnsMachine("pc"), CanFix: true, Services: 2, Stuck: []string{"svc-a"}, CPUPct: 25},
		{Machine: dnsMachine("t"), CanFix: true, Services: 1, Stuck: []string{"svc-b"}, Time: true},
	}}
	fs := run(t, doctor.Env{Fleet: &fleet{machines: []doctor.Machine{dnsMachine("pc")}}, RunnerLimits: src}, "machine.runner.oldlimit")
	got := map[string]doctor.Finding{}
	for _, f := range fs {
		got[f.Subject.Name] = f
	}
	if w := got["pc"].Saw; w != "1 runner on pc still run under the old limit. They may use 25% of the CPU." {
		t.Fatalf("saw %q", w)
	}
	if w := got["t"].Saw; !strings.Contains(w, "stops a process after a set time") || strings.Contains(w, "%") {
		t.Fatalf("saw %q", w)
	}
}

func TestRunnerOldLimitSkipsWithoutASourceOrWhenUnreachable(t *testing.T) {
	for _, env := range []doctor.Env{{}, {RunnerLimits: limitSource{err: errors.New("x")}}, {RunnerLimits: limitSource{}}} {
		fs := run(t, env, "machine.runner.oldlimit")
		if len(fs) != 1 || fs[0].Severity != doctor.Skip {
			t.Fatalf("%+v", fs)
		}
	}
}

// CRSP832: DNS and TLS to GitHub over 3 s together warn; a failed step warns too; quick is ok.
func TestGitHubTimingWarnsOverThreeSeconds(t *testing.T) {
	src := timingSource{sts: []doctor.GitHubTimingState{
		{Machine: dnsMachine("slow"), DNSMs: 2500, TLSMs: 900},
		{Machine: dnsMachine("quick"), DNSMs: 40, TLSMs: 120},
		{Machine: dnsMachine("edge"), DNSMs: 1500, TLSMs: 1500},
		{Machine: dnsMachine("down"), DNSMs: 5000, Error: "lookup api.github.com: i/o timeout"},
	}}
	fs := run(t, doctor.Env{Fleet: &fleet{machines: []doctor.Machine{dnsMachine("slow")}}, GitHubTiming: src}, "machine.github.timing")
	got := map[string]doctor.Finding{}
	for _, f := range fs {
		got[f.Subject.Name] = f
	}
	if got["slow"].Severity != doctor.Warn || !strings.Contains(got["slow"].Saw, "3.4 s") {
		t.Fatalf("slow %+v", got["slow"])
	}
	if got["quick"].Severity != doctor.OK || got["edge"].Severity != doctor.OK {
		t.Fatalf("quick/edge %+v %+v", got["quick"], got["edge"])
	}
	if got["down"].Severity != doctor.Warn || !strings.Contains(got["down"].Saw, "i/o timeout") {
		t.Fatalf("down %+v", got["down"])
	}
}

func TestGitHubTimingSkipsWithoutASource(t *testing.T) {
	fs := run(t, doctor.Env{}, "machine.github.timing")
	if len(fs) != 1 || fs[0].Severity != doctor.Skip {
		t.Fatalf("%+v", fs)
	}
}

// CRSP908: on the PC that runs the controller, starting the runners again changes nothing, so the finding offers the
// page to open (Settings, Updates) and no fix button.
func TestRunnerOldLimitOnTheControllerOpensUpdates(t *testing.T) {
	m := dnsMachine("GameRoomPC")
	m.IsController = true
	src := limitSource{sts: []doctor.RunnerLimitState{{Machine: m, CanFix: true, Services: 2, Stuck: []string{"svc-a"}}}}
	fs := run(t, doctor.Env{Fleet: &fleet{machines: []doctor.Machine{m}}, RunnerLimits: src}, "machine.runner.oldlimit")
	if len(fs) != 1 || fs[0].Fix.Link != "/settings/updates" || fs[0].Fix.Button != "Open Updates" {
		t.Fatalf("%+v", fs)
	}
	if got := fixes.DecoratorFor(func(string, doctor.Finding) bool { return true })(fs[0]); got.Action != nil {
		t.Fatalf("no fix button on the controller PC: %+v", got.Action)
	}
}
