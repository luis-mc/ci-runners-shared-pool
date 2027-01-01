package agentlink

import (
	"context"
	"errors"
	"testing"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// CRSP893, CRSP894: a Windows VM job carries the hyperv backend, its admitted size
// and its cache trust; any other start is sent exactly as before.
func TestAddRunnerSendsTheWindowsVMSizeAndBackend(t *testing.T) {
	var got *agentv1.RunnerSpec
	l := New(sendFn(func(_ string, m *agentv1.SessionResponse) error {
		got = m.GetAddRunner().GetRunner()
		return errors.New("offline")
	}))
	a := &Agent{L: l}
	_, _ = a.AddRunner(context.Background(), "m", backend.RunnerSpec{Name: "n", OS: "windows", WindowsVM: true,
		JobCPUs: 4, JobMemoryMB: 8192, CacheTrust: "trusted"}, backend.StartConfig{JITConfig: "x"})
	if got.GetBackend() != string(backend.HyperV) || !got.GetWindowsVm() || got.GetJobCpus() != 4 || got.GetJobMemoryMb() != 8192 || got.GetCacheTrust() != "trusted" {
		t.Fatalf("spec %+v", got)
	}
	got = nil
	_, _ = a.AddRunner(context.Background(), "m", backend.RunnerSpec{Name: "n", OS: "windows"}, backend.StartConfig{JITConfig: "x"})
	if got.GetBackend() != string(backend.Docker) || got.GetWindowsVm() || got.GetJobCpus() != 0 {
		t.Fatalf("today's Windows start changed: %+v", got)
	}
}
