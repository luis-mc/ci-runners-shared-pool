package checks

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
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

// CRSP832: a runner service in an old Windows job is a failing finding that names the services.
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
	if w.Severity != doctor.Fail || !strings.Contains(w.Title, "stuck in an old limit") || !strings.Contains(w.Saw, "svc-a, svc-b") || w.Fix.Text == "" {
		t.Fatalf("issue %+v", w)
	}
	if got["ok"].Severity != doctor.OK {
		t.Fatalf("ok %+v", got["ok"])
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
