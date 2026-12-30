package agent

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// jobHealer heals no service itself: it answers a fixed list and restarts what it is told.
type jobHealer struct {
	svcs      []backend.ServiceHealth
	mu        sync.Mutex
	restarted []string
	results   []backend.ServiceRestart
	err       error
}

func (h *jobHealer) HealServices(context.Context) ([]backend.ServiceHealth, error) {
	return h.svcs, nil
}
func (h *jobHealer) RestartServices(_ context.Context, names []string) ([]backend.ServiceRestart, error) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.restarted = append(h.restarted, names...)
	if h.results != nil || h.err != nil {
		return h.results, h.err
	}
	var out []backend.ServiceRestart
	for _, n := range names {
		out = append(out, backend.ServiceRestart{Service: n, Restarted: true})
	}
	return out, nil
}

type jobSys struct {
	inJob map[string]bool // service -> in a foreign job
}

func (j jobSys) ServicePID(s string) (uint32, error) { return uint32(len(s)), nil }
func (j jobSys) InJobs(pid uint32, _ string) (bool, bool, error) {
	for s, in := range j.inJob {
		if uint32(len(s)) == pid && in {
			return true, false, nil
		}
	}
	return false, false, nil
}
func (j jobSys) Assign(string, uint32) error { return errors.New("access denied") }

func init() { jobRecheckDelay = 0 }

func jobLink(h *jobHealer, sys jobSys) (*link, *sent) {
	return newFixLink(&fixSys{goos: "windows"}, Config{Healer: h, JobSys: sys})
}

func TestMachineReportMarksServicesInAnOldLimit(t *testing.T) {
	h := &jobHealer{svcs: []backend.ServiceHealth{{Runner: "a", Service: "svc-stuck", Running: true}, {Runner: "b", Service: "svc-fine", Running: true}, {Runner: "c", Service: "svc-off"}}}
	l, s := jobLink(h, jobSys{inJob: map[string]bool{"svc-stuck": true}})
	l.reportMachine(t.Context(), "")
	l.bg.Wait()
	s.mu.Lock()
	defer s.mu.Unlock()
	rep := s.msgs[0].GetMachineReport()
	if !rep.GetRunnerRestartFix() {
		t.Fatal("an agent whose backend restarts services must say so")
	}
	got := map[string]bool{}
	for _, r := range rep.GetRunnerServices() {
		got[r.GetServiceName()] = r.GetStuckInOldLimit()
	}
	if !got["svc-stuck"] || got["svc-fine"] || got["svc-off"] {
		t.Fatalf("stuck flags %v", got)
	}
}

func TestRestartRunnerServicesRestartsOnlyTheStuckOnes(t *testing.T) {
	h := &jobHealer{svcs: []backend.ServiceHealth{{Service: "svc-stuck", Running: true}, {Service: "svc-fine", Running: true}}}
	l, s := jobLink(h, jobSys{inJob: map[string]bool{"svc-stuck": true}})
	l.reportMachine(t.Context(), "")
	l.restartRunnerServices(t.Context(), &agentv1.RestartRunnerServices{CommandId: "c1"})
	l.bg.Wait()
	if len(h.restarted) != 1 || h.restarted[0] != "svc-stuck" {
		t.Fatalf("restarted %v", h.restarted)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	var res *string
	for _, m := range s.msgs {
		if r := m.GetFixResult(); r != nil {
			o := r.GetOutcome()
			res = &o
		}
	}
	if res == nil || *res != FixDone {
		t.Fatalf("outcome %v", res)
	}
}

func TestRestartRunnerServicesSaysWhyAServiceWasLeftAlone(t *testing.T) {
	h := &jobHealer{svcs: []backend.ServiceHealth{{Service: "svc-stuck", Running: true}},
		results: []backend.ServiceRestart{{Service: "svc-stuck", Skipped: "a job is running on it"}}}
	l, s := jobLink(h, jobSys{inJob: map[string]bool{"svc-stuck": true}})
	l.reportMachine(t.Context(), "")
	l.restartRunnerServices(t.Context(), &agentv1.RestartRunnerServices{CommandId: "c1"})
	l.bg.Wait()
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, m := range s.msgs {
		if r := m.GetFixResult(); r != nil {
			if r.GetOutcome() != FixFailed || !strings.Contains(r.GetReason(), "a job is running on it") {
				t.Fatalf("%v", r)
			}
			return
		}
	}
	t.Fatal("no answer")
}

func TestRestartRunnerServicesWithNothingStuckTouchesNothing(t *testing.T) {
	h := &jobHealer{svcs: []backend.ServiceHealth{{Service: "svc-fine", Running: true}}}
	l, _ := jobLink(h, jobSys{})
	l.reportMachine(t.Context(), "")
	l.restartRunnerServices(t.Context(), &agentv1.RestartRunnerServices{CommandId: "c1"})
	l.bg.Wait()
	if len(h.restarted) != 0 {
		t.Fatalf("restarted %v", h.restarted)
	}
}

func TestMachineReportCarriesGitHubTiming(t *testing.T) {
	probe := func(context.Context, string) (time.Duration, time.Duration, error) {
		return 2 * time.Second, 1500 * time.Millisecond, nil
	}
	l, s := newFixLink(&fixSys{goos: "linux"}, Config{TimingProbe: probe})
	l.reportMachine(t.Context(), "")
	l.bg.Wait()
	s.mu.Lock()
	defer s.mu.Unlock()
	last := s.msgs[len(s.msgs)-1].GetMachineReport().GetGithubTiming()
	if !last.GetKnown() || last.GetDnsMs() != 2000 || last.GetTlsMs() != 1500 {
		t.Fatalf("%v", last)
	}
}

func TestNoTimingProbeMeansNoTimingReport(t *testing.T) {
	l, s := newFixLink(&fixSys{goos: "linux"}, Config{})
	l.reportMachine(t.Context(), "")
	l.bg.Wait()
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.msgs[0].GetMachineReport().GetGithubTiming() != nil {
		t.Fatal("no probe, no report")
	}
}

// CRSP838: the fresh report goes out before the answer, so the controller's check after the fix reads the new state.
func TestRestartRunnerServicesSendsTheNewReportBeforeTheAnswer(t *testing.T) {
	h := &jobHealer{svcs: []backend.ServiceHealth{{Service: "svc-stuck", Running: true}}}
	l, s := jobLink(h, jobSys{inJob: map[string]bool{"svc-stuck": true}})
	l.reportMachine(t.Context(), "")
	l.restartRunnerServices(t.Context(), &agentv1.RestartRunnerServices{CommandId: "c1"})
	s.mu.Lock()
	defer s.mu.Unlock()
	answer, lastReport := -1, -1
	for i, m := range s.msgs {
		if m.GetFixResult() != nil {
			answer = i
		}
		if m.GetMachineReport() != nil {
			lastReport = i
		}
	}
	if answer < 0 || lastReport > answer || len(s.msgs) < 3 {
		t.Fatalf("answer at %d, last report at %d of %d messages", answer, lastReport, len(s.msgs))
	}
}
