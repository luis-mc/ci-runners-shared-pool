package main

import (
	"context"
	"log/slog"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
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

// envWindowsVMRepos names the repositories that run Windows VM jobs, as a comma
// list of owner/name. It is read at start and written into the setting with an
// audit event for each change, so turning a repository on or off is always
// explicit and on record. Unset leaves the setting as it is; set (even empty)
// makes the setting match the list.
const envWindowsVMRepos = "CRSP_WINDOWS_VM_REPOS"

// vmRepoSetting is the part of settings.Service the start-up apply uses.
type vmRepoSetting interface {
	WindowsVMRepos(ctx context.Context) ([]string, error)
	SetWindowsVM(ctx context.Context, actor audit.Actor, repo string, on bool) ([]string, error)
}

// applyWindowsVMRepos makes the setting match the environment list. A name that
// is not owner/name (or is a wildcard) is refused and logged; the rest still apply.
func applyWindowsVMRepos(ctx context.Context, logger *slog.Logger, set vmRepoSetting, lookup func(string) (string, bool)) {
	raw, ok := lookup(envWindowsVMRepos)
	if !ok {
		return
	}
	want := map[string]bool{}
	for _, p := range strings.Split(raw, ",") {
		if p = strings.ToLower(strings.TrimSpace(p)); p != "" {
			want[p] = true
		}
	}
	cur, err := set.WindowsVMRepos(ctx)
	if err != nil {
		logger.Warn("read the repositories that run Windows VM jobs", "err", err)
		return
	}
	have := map[string]bool{}
	for _, r := range cur {
		have[r] = true
	}
	actor := audit.Actor{Login: "system", Source: audit.SourceSystem}
	for r := range want {
		if have[r] {
			continue
		}
		if _, err := set.SetWindowsVM(ctx, actor, r, true); err != nil {
			logger.Warn("turn Windows VM jobs on", "repository", r, "err", err)
		}
	}
	for r := range have {
		if !want[r] {
			if _, err := set.SetWindowsVM(ctx, actor, r, false); err != nil {
				logger.Warn("turn Windows VM jobs off", "repository", r, "err", err)
			}
		}
	}
}
