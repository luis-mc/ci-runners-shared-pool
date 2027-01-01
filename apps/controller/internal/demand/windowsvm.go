package demand

import (
	"context"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cachetrust"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/sizelabel"
)

// WindowsHost is the Windows machine that runs the VMs: its name and what it
// can give jobs.
type WindowsHost struct {
	MachineID string
	Arch      string
	CPUs      float64
	MemoryGiB float64
	// MaxVMs is how many job VMs may run at once on it.
	MaxVMs int
}

// WindowsVMRoute is the seam of the Windows VM feature (runners R5.16,
// CRSP894). Every method answers for one repository, so the feature is on
// per repository and never for all of them.
type WindowsVMRoute interface {
	// Enabled is true only for a repository that turned Windows VM jobs on.
	Enabled(ctx context.Context, repo string) bool
	// Host returns the Windows machine that runs VMs now, or why there is none.
	Host(ctx context.Context) (WindowsHost, string)
	// DefaultBranch returns the default branch of the repository, "" when not known.
	DefaultBranch(ctx context.Context, repo string) string
}

// Default size of a Windows VM job that names no size: the VM takes this much
// and no more (runners R5.63).
const (
	DefaultVMCPUs      = 2
	DefaultVMMemoryGiB = 4
)

// IsWindowsJob is true when a job asks for a Windows runner.
func IsWindowsJob(labels []string) bool {
	for _, l := range labels {
		l = strings.ToLower(l)
		if l == "windows" || strings.HasPrefix(l, "windows-") {
			return true
		}
	}
	return false
}

// tryWindowsVM starts one VM runner for a Windows job of a repository that
// turned the feature on. It never falls back to the shared Windows runners: a
// job that cannot get a VM waits and says why.
func (l *Loop) tryWindowsVM(ctx context.Context, j github.Job, w *waiting, repo Repo) {
	host, why := l.WindowsVM.Host(ctx)
	if why != "" || host.MachineID == "" {
		if why == "" {
			why = "no Windows machine runs VMs"
		}
		l.note(j, w, why)
		return
	}
	spec, err := sizelabel.Parse(j.Labels)
	if err != nil {
		l.note(j, w, err.Error())
		return
	}
	cpus, memGiB := float64(DefaultVMCPUs), float64(DefaultVMMemoryGiB)
	if spec.CPUs > 0 {
		cpus = spec.CPUs
	}
	if spec.MemoryGiB > 0 {
		memGiB = spec.MemoryGiB
	}
	if host.CPUs > 0 && cpus > host.CPUs || host.MemoryGiB > 0 && memGiB > host.MemoryGiB {
		l.note(j, w, fmt.Sprintf("the job asks for %.0f CPUs and %.0f GiB; the Windows machine holds %.0f CPUs and %.0f GiB", cpus, memGiB, host.CPUs, host.MemoryGiB))
		return
	}
	if host.MaxVMs > 0 && l.vmsOn(host.MachineID) >= host.MaxVMs {
		l.note(j, w, "every Windows VM slot of the machine is in use")
		return
	}
	if !l.stillQueued(ctx, j, repo) {
		return
	}
	trust := cachetrust.Of(cachetrust.Facts{Event: j.Event, Branch: j.HeadBranch,
		DefaultBranch: l.WindowsVM.DefaultBranch(ctx, j.Repository), FromFork: j.FromFork, Partial: j.Partial})
	key := fmt.Sprintf("%s%d-", RunnerPrefix, j.ID)
	name := fmt.Sprintf("%s%d", key, l.attemptsOf(j.ID)+1)
	jr := runners.JobRunner{Name: name, MachineID: host.MachineID, OS: "windows", Arch: host.Arch,
		Backend: string(backend.HyperV), JobKey: key, Labels: j.Labels, Scope: repo.Scope,
		WindowsVM: true, JobCPUs: int(cpus), JobMemoryMB: int(memGiB * 1024), CacheTrust: trust.String()}
	if j.ScaleSetID != 0 && l.ScaleJIT != nil {
		jr.JIT = l.ScaleJIT(j, name)
	}
	rec, err := l.Runners.StartJobRunner(ctx, jr, Actor)
	if why, wait := backend.WaitReason(errText(err)); wait {
		l.mu.Lock()
		w.nextTry = l.Now().Add(waitRetry)
		l.mu.Unlock()
		l.note(j, w, why)
		return
	}
	if err != nil {
		l.fail(j, w, err)
		return
	}
	l.mu.Lock()
	delete(l.pending, j.ID)
	l.started[j.ID] = startedRunner{id: rec.ID, name: name, at: l.Now(), machine: host.MachineID, os: "windows", runAttempt: j.RunAttempt, vm: true}
	l.mu.Unlock()
	l.Logger.Info("Windows VM runner started for a queued job", "job", j.ID, "repository", j.Repository, "machine", host.MachineID, "runner", name, "cache", trust.String())
}

// vmsOn counts the VM runners this loop made on a machine that still live.
func (l *Loop) vmsOn(machine string) int {
	l.mu.Lock()
	defer l.mu.Unlock()
	n := 0
	for _, st := range l.started {
		if st.vm && st.machine == machine {
			n++
		}
	}
	return n
}
