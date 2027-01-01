package main

import (
	"context"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/demand"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/settings"
)

// windowsVMRoute is the controller end of Windows VM jobs (runners R5.16,
// CRSP894). A repository is routed only when its own setting is on; with no
// setting set no Windows job changes.
type windowsVMRoute struct {
	set      *settings.Service
	machines machineSource
	repos    repos.Store
}

var _ demand.WindowsVMRoute = (*windowsVMRoute)(nil)

// maxWindowsVMs is the most job VMs one Windows machine runs at once until the
// owner sets it; the disk floor and the memory budget on the machine still bind.
const maxWindowsVMs = 2

// Enabled reads the setting of the repository; an error counts as off.
func (r *windowsVMRoute) Enabled(ctx context.Context, repo string) bool {
	return r.set.WindowsVMEnabled(ctx, repo)
}

// Host finds an online, accepting Windows machine whose agent reported the
// Hyper-V job backend as usable.
func (r *windowsVMRoute) Host(ctx context.Context) (demand.WindowsHost, string) {
	vs, err := r.machines.List(ctx)
	if err != nil {
		return demand.WindowsHost{}, "the machines could not be read: " + err.Error()
	}
	why := "no Windows machine is set up for VM jobs"
	for _, v := range vs {
		m := v.Machine
		if m.OS != "windows" || !m.RemovedAt.IsZero() {
			continue
		}
		var usable, found bool
		var reason string
		for _, b := range m.Backends {
			if b.Name == string(backend.HyperV) {
				found, usable, reason = true, b.Usable, b.Reason
			}
		}
		switch {
		case !found:
			continue
		case !m.Online:
			why = "the Windows machine " + m.Name + " is offline"
		case !m.Accepting:
			why = "the Windows machine " + m.Name + " takes no new jobs"
		case !usable:
			why = "Hyper-V is not usable on " + m.Name + ": " + reason
		default:
			return demand.WindowsHost{MachineID: m.ID, Arch: m.Arch, CPUs: float64(m.Facts.Threads),
				MemoryGiB: float64(m.Facts.MemoryBytes) / (1 << 30), MaxVMs: maxWindowsVMs}, ""
		}
	}
	return demand.WindowsHost{}, why
}

// DefaultBranch reads the default branch the repository list holds; empty when
// it is not known, which gives the job no cache write (CRSP897).
func (r *windowsVMRoute) DefaultBranch(ctx context.Context, fullName string) string {
	rs, err := r.repos.ListRepositories(ctx, repos.ListFilter{Query: fullName})
	if err != nil {
		return ""
	}
	for _, x := range rs {
		if strings.EqualFold(x.FullName, fullName) {
			return x.DefaultBranch
		}
	}
	return ""
}
