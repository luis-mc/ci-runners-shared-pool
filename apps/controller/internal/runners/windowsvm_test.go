package runners

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

func vmJob() JobRunner {
	return JobRunner{Name: "crsp-job-9", MachineID: "m1", Arch: "x64", OS: "windows", Backend: "docker", WindowsVM: true,
		JobCPUs: 4, JobMemoryMB: 8192, CacheTrust: "trusted",
		Labels: []string{"self-hosted", "windows", "x64"}, Scope: Scope{Kind: "repository", RepositoryID: 7}}
}

// CRSP893, CRSP894: the VM job carries its own size, never the pool's, and is recorded as a VM.
func TestVMJobCarriesItsOwnSizeNotThePool(t *testing.T) {
	m := machine("windows", "x64", true)
	m.PoolCPUs, m.PoolMemoryGiB = 16, 64
	r := newRig(m)
	rec, err := r.svc.StartJobRunner(context.Background(), vmJob(), "luis-mc")
	if err != nil {
		t.Fatal(err)
	}
	if len(r.ag.added) != 1 {
		t.Fatalf("added %d", len(r.ag.added))
	}
	s := r.ag.added[0]
	if !s.WindowsVM || s.JobCPUs != 4 || s.JobMemoryMB != 8192 || s.CacheTrust != "trusted" {
		t.Fatalf("spec %+v", s)
	}
	if s.PoolCPUs != 0 || s.PoolMemoryMB != 0 {
		t.Fatalf("the VM must not get the pool size: %+v", s)
	}
	if rec.Isolation != string(backend.IsolationVM) || rec.Backend != string(backend.HyperV) || rec.Kind != "ephemeral" {
		t.Fatalf("record %+v", rec)
	}
}

// R5.63: a VM job with no size is refused before any record or GitHub call.
func TestVMJobWithoutSizeIsRefused(t *testing.T) {
	r := newRig(machine("windows", "x64", true))
	j := vmJob()
	j.JobMemoryMB = 0
	if _, err := r.svc.StartJobRunner(context.Background(), j, "u"); !errors.Is(err, ErrVMNeedsSize) {
		t.Fatalf("err = %v", err)
	}
	if len(r.gh.jitCalls) != 0 || len(r.ag.added) != 0 {
		t.Fatal("something started")
	}
	if stored, _ := r.store.ListRunners(context.Background(), Filter{}); len(stored) != 0 {
		t.Fatalf("a record was made: %+v", stored)
	}
	j = vmJob()
	j.OS = "linux"
	if _, err := r.svc.StartJobRunner(context.Background(), j, "u"); err == nil {
		t.Fatal("a VM job on linux must be refused")
	}
}

// Nothing changes for a Windows job that does not ask for a VM.
func TestWindowsJobWithoutVMIsUnchanged(t *testing.T) {
	r := newRig(machine("windows", "x64", true))
	j := vmJob()
	j.WindowsVM, j.JobCPUs, j.JobMemoryMB, j.CacheTrust, j.Backend = false, 0, 0, "", "docker"
	rec, err := r.svc.StartJobRunner(context.Background(), j, "u")
	if err != nil {
		t.Fatal(err)
	}
	s := r.ag.added[0]
	if s.WindowsVM || s.JobCPUs != 0 || rec.Isolation != string(backend.IsolationPersistent) || rec.Backend != "docker" {
		t.Fatalf("%+v %+v", s, rec)
	}
}

func TestStartupAllowanceForVM(t *testing.T) {
	if StartupAllowanceFor("windows", true) <= StartupAllowance("windows") || StartupAllowanceFor("windows", true) < 2*90*1e9 {
		t.Fatal("the VM allowance must pass twice the 90 s target")
	}
	if StartupAllowance("windows").Seconds() != 30 || StartupAllowance("linux").Seconds() != 20 {
		t.Fatal("today's allowances changed")
	}
}

// A VM handle goes to the VM backend; with none set up, the start fails with a plain
// reason and never falls back to the kept runner or a container.
func TestLocalAgentRoutesAVMStartAndRefusesWithoutBackend(t *testing.T) {
	ps, ds, vm := &stubBackend{}, &dockerStub{}, &stubBackend{}
	a := NewLocalAgent(twoReg{ps, ds})
	a.VM = vm
	ctx := context.Background()
	if _, err := a.AddRunner(ctx, "m", backend.RunnerSpec{Name: "crsp-job-1", OS: "windows", WindowsVM: true}, backend.StartConfig{JITConfig: "J"}); err != nil {
		t.Fatal(err)
	}
	if err := a.CleanUp(ctx, "m", backend.VMRefPrefix+"crsp-job-1"); err != nil {
		t.Fatal(err)
	}
	if got := strings.Join(vm.calls, ","); got != "start crsp-job-1,cleanup hyperv:crsp-job-1" {
		t.Fatalf("VM backend calls: %s", got)
	}
	if len(ps.calls)+len(ds.calls) != 0 {
		t.Fatalf("another backend was called: %v %v", ps.calls, ds.calls)
	}
	b := NewLocalAgent(twoReg{ps, ds})
	_, err := b.AddRunner(ctx, "m", backend.RunnerSpec{Name: "x", OS: "windows", WindowsVM: true}, backend.StartConfig{JITConfig: "J"})
	if err == nil || !strings.Contains(err.Error(), "not set up") || len(ps.calls)+len(ds.calls) != 0 {
		t.Fatalf("%v %v %v", err, ps.calls, ds.calls)
	}
}
