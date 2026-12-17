package depsetup

import (
	"context"
	"errors"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

func setPhase(t *testing.T, r *rig, jobID, state string, restartSent bool) {
	t.Helper()
	j, ok, err := r.repo.Get(context.Background(), "m1", jobID)
	if err != nil || !ok {
		t.Fatalf("job %s: %v %v", jobID, ok, err)
	}
	j.State, j.RestartSent = state, restartSent
	if state == JobFailed {
		j.Error = "apt is locked"
	}
	if err := r.repo.Put(context.Background(), j); err != nil {
		t.Fatal(err)
	}
}

// TestGetReadyWindowsInstallRestartReady walks Get ready on Windows: asking lists
// what is missing, Install starts the recommended choice, the job's restart pause is
// needs_restart (needs_you on the machine), Restart now restarts the machine (D706),
// and the finished job is ready.
func TestGetReadyWindowsInstallRestartReady(t *testing.T) {
	r := newRig(t, rep("windows", true))
	ctx := context.Background()
	ms, err := r.svc.CreateSetup(ctx, SetupCreate{MachineID: "m1", Name: "pc-1", OS: "windows"})
	if err != nil {
		t.Fatal(err)
	}
	if ms.Phase != machines.SetupAsking || len(ms.Items) != 2 || ms.Items[0].ID != ItemWSL2 || ms.Items[0].State != ItemMissing || len(r.link.installs) != 0 {
		t.Fatalf("asking %+v installs %d", ms, len(r.link.installs))
	}
	if _, err := r.svc.ActOnSetup(ctx, "luis", ms.ID, "bogus"); !errors.Is(err, machines.ErrInvalid) {
		t.Fatalf("bad action: %v", err)
	}
	if _, err := r.svc.ActOnSetup(ctx, "luis", ms.ID, ActRestartNow); !errors.Is(err, machines.ErrConflict) {
		t.Fatalf("restart before install: %v", err)
	}
	ms, err = r.svc.ActOnSetup(ctx, "luis", ms.ID, ActInstall)
	if err != nil || ms.Phase != machines.SetupInstalling || len(r.link.installs) != 1 || r.link.installs[0].GetRunnerOs() != RunnerLinux {
		t.Fatalf("install %+v %v", ms, err)
	}
	rec, _ := r.svc.setupByID(ms.ID)
	setPhase(t, r, rec.jobID, JobPausedRestart, false)
	if st, ok := r.svc.NewestSetup(ctx, "m1"); !ok || st.Phase != machines.SetupNeedsRestart || st.ID != ms.ID {
		t.Fatalf("newest %+v", st)
	}
	ms, err = r.svc.ActOnSetup(ctx, "luis", ms.ID, ActRestartNow)
	if err != nil || ms.Phase != machines.SetupRestarting || r.link.restarts != 1 || ms.Items[0].State != ItemNeedsRestart {
		t.Fatalf("restart %+v %v", ms, err)
	}
	setPhase(t, r, rec.jobID, JobDone, true)
	if ms, _ = r.svc.GetSetup(ctx, ms.ID); ms.Phase != machines.SetupReady || ms.Items[0].State != ItemReady {
		t.Fatalf("done %+v", ms)
	}
}

// TestGetReadyFailedThenRetry: a failed job is failed with its step and reason; Try
// again starts a new job.
func TestGetReadyFailedThenRetry(t *testing.T) {
	r := newRig(t, rep("windows", true))
	ctx := context.Background()
	st, err := r.svc.StartJoinSetup(ctx, "m1")
	if err != nil || st.Phase != machines.SetupInstalling {
		t.Fatalf("join start %+v %v", st, err)
	}
	rec, _ := r.svc.setupByID(st.ID)
	setPhase(t, r, rec.jobID, JobFailed, false)
	ns, _ := r.svc.NewestSetup(ctx, "m1")
	if ns.Phase != machines.SetupFailed || ns.Setting || ns.Problem != "apt is locked" {
		t.Fatalf("failed %+v", ns)
	}
	ms, err := r.svc.ActOnSetup(ctx, "luis", st.ID, ActRetry)
	if err != nil || ms.Phase != machines.SetupInstalling || len(r.link.installs) != 2 {
		t.Fatalf("retry %+v %v installs %d", ms, err, len(r.link.installs))
	}
}

// TestGetReadyProxmoxVMSetting: a Proxmox VM with virtualization off fails on a
// setting outside crsp, named, with Check again (D801).
func TestGetReadyProxmoxVMSetting(t *testing.T) {
	rp := rep("windows", true)
	rp.VirtualizationOff = true
	r := newRig(t, rp)
	ms, err := r.svc.CreateSetup(context.Background(), SetupCreate{MachineID: "m1", Proxmox: "vm"})
	if err != nil || ms.Phase != machines.SetupFailed {
		t.Fatalf("%+v %v", ms, err)
	}
	f := ms.Items[len(ms.Items)-1].Failure
	if f == nil || !f.Setting || f.Step != proxmoxVMStep {
		t.Fatalf("failure %+v", f)
	}
	if _, err := r.svc.CreateSetup(context.Background(), SetupCreate{MachineID: "m1", Proxmox: "lxd"}); !errors.Is(err, machines.ErrInvalid) {
		t.Fatalf("bad proxmox: %v", err)
	}
}

// TestGetReadyNothingToInstall: macOS and a machine without Docker are ready at once;
// an unknown setup is not found.
func TestGetReadyNothingToInstall(t *testing.T) {
	r := newRig(t, rep("windows", true))
	no := false
	ms, err := r.svc.CreateSetup(context.Background(), SetupCreate{MachineID: "m1", InstallDocker: &no})
	if err != nil || ms.Phase != machines.SetupReady || len(r.link.installs) != 0 {
		t.Fatalf("%+v %v", ms, err)
	}
	if _, err := r.svc.GetSetup(context.Background(), "su_nope"); !errors.Is(err, machines.ErrNotFound) {
		t.Fatalf("unknown: %v", err)
	}
	if _, err := r.svc.CreateSetup(context.Background(), SetupCreate{Name: "ghost"}); !errors.Is(err, machines.ErrNotFound) {
		t.Fatalf("unjoined: %v", err)
	}
}
