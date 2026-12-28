package agent

import (
	"context"
	"strings"
	"testing"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
)

func silentRule(prefix string) *fixRule {
	return &fixRule{prefix: prefix, res: load.Result{TimedOut: true}, ok: false}
}

// CRSP829: docker is on the machine but the engine is silent: "installed but does not answer", never "not installed".
func TestSilentDockerIsInstalledButDoesNotAnswer(t *testing.T) {
	for _, goos := range []string{"linux", "windows"} {
		sys := &fixSys{goos: goos, rules: []*fixRule{silentRule("docker "), silentRule("wsl docker ")}}
		e := DetectEngine(sys)
		if e.Usable || !e.Silent || !e.Installed || strings.Contains(e.Reason, "not installed") {
			t.Fatalf("%s: %+v", goos, e)
		}
		if goos == "windows" && e.Reason != EngineSilentReason {
			t.Fatalf("reason = %q", e.Reason)
		}
		b := detectDocker(sys)
		if !b.Present || b.Usable || strings.Contains(b.Reason, "not installed") || !strings.Contains(b.Reason, "did not answer in 10 s") {
			t.Fatalf("%s backend: %+v", goos, b)
		}
	}
	// the engine of the machine report says the same
	rep := buildMachineReportWith(context.Background(), &fixSys{goos: "windows", rules: []*fixRule{silentRule("docker "), silentRule("wsl ")}}, &agentv1.Facts{Os: "windows"}, nil, nil, nil, time.Now())
	if rep.GetEngine().GetReason() != EngineSilentReason {
		t.Fatalf("report reason = %q", rep.GetEngine().GetReason())
	}
	// a program that is truly absent still says so
	if b := detectDocker(&fixSys{goos: "linux"}); b.Present || b.Reason != "docker is not installed" {
		t.Fatalf("absent: %+v", b)
	}
	// the dependency item is stopped, not missing
	it := linuxEngineItem(&fixSys{goos: "linux", rules: []*fixRule{silentRule("docker ")}})
	if it.GetState() == "missing" || !strings.Contains(it.GetDetail(), "does not answer") {
		t.Fatalf("item = %+v", it)
	}
}

// CRSP829: wsl.exe exists but is silent: not "not installed".
func TestWSLThatExistsButIsSilent(t *testing.T) {
	sys := &fixSys{goos: "windows", rules: []*fixRule{silentRule("wsl ")}}
	b := detectWSL2(sys)
	if !b.Present || b.Usable || b.Reason != WSLSilentReason || strings.Contains(b.Reason, "not installed") {
		t.Fatalf("%+v", b)
	}
	items := windowsItems(sys)
	if items[0].GetState() == "missing" {
		t.Fatalf("a silent wsl must not be Missing: %+v", items[0])
	}
	if b := detectWSL2(&fixSys{goos: "windows"}); b.Present || b.Reason != "wsl.exe is not installed" {
		t.Fatalf("absent wsl: %+v", b)
	}
}

// CRSP829: a fix whose engine is silent ends with the reason, never stays "Fixing".
func TestFixThatHangsEndsWithAReason(t *testing.T) {
	sys := &fixSys{goos: "windows", rules: []*fixRule{silentRule("sc ")}}
	l, s := newFixLink(sys, Config{})
	l.fixWithin("c1", 50*time.Millisecond, "Docker did not answer in 60 s: restart Docker Desktop", func() { <-time.After(2 * time.Second) })
	r := s.fix(t)
	if r.GetOutcome() != FixFailed || r.GetReason() != "Docker did not answer in 60 s: restart Docker Desktop" {
		t.Fatalf("fix = %+v", r)
	}
	// a second answer of the late fix is dropped
	l.answerFix(&agentv1.FixResult{CommandId: "c1", Outcome: FixDone})
	n := 0
	s.mu.Lock()
	for _, m := range s.msgs {
		if m.GetFixResult() != nil {
			n++
		}
	}
	s.mu.Unlock()
	if n != 1 {
		t.Fatalf("answers = %d", n)
	}
}

func TestStartEngineSilentCommandSaysWhy(t *testing.T) {
	sys := &fixSys{goos: "linux", rules: []*fixRule{silentRule("docker version"), okRule("systemctl cat docker.service", "x"), silentRule("systemctl start docker")}}
	l, s := newFixLink(sys, Config{})
	l.startEngine(context.Background(), &agentv1.StartEngine{CommandId: "c2"})
	r := s.fix(t)
	if r.GetOutcome() != FixFailed || !strings.Contains(r.GetReason(), "did not answer in 60 s") {
		t.Fatalf("fix = %+v", r)
	}
}

func TestCleanDiskSilentEngineSaysWhy(t *testing.T) {
	sys := &fixSys{goos: "linux", rules: []*fixRule{silentRule("docker ")}}
	l, s := newFixLink(sys, Config{})
	l.cleanDisk(context.Background(), &agentv1.CleanDisk{CommandId: "c3", Targets: []agentv1.CleanTarget{agentv1.CleanTarget_CLEAN_TARGET_IMAGES}})
	r := s.fix(t)
	if r.GetOutcome() != FixFailed || r.GetReason() != EngineSilentLinux {
		t.Fatalf("fix = %+v", r)
	}
}
