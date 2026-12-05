package main

// Doctor fix engine wiring (CRSP608): the backend the engine calls, and the source of waiting jobs
// the capacity hint reads.

import (
	"context"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/assign"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/fixes"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/leftovers"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// fixBackend is the fixes.Backend over the machines and runners services. The agent-side actions
// (start the engine, clean the disk, reconnect through a peer) come from CRSP609; until the agent link
// has them they answer ErrNotSupported, so the finding offers no button and shows the manual steps first.
type fixBackend struct {
	machines *machines.Service
	runners  *runners.Service
	// agentActions is set when CRSP609 lands.
	agentActions agentFixActions
}

// agentFixActions are the agent-side actions of CRSP609. nil means the agent link does not have them yet.
type agentFixActions interface {
	StartEngine(ctx context.Context, actor, machineID string) error
	CleanDisk(ctx context.Context, actor, machineID string) error
	ReconnectViaPeer(ctx context.Context, actor, machineID string) error
}

var _ fixes.Backend = fixBackend{}

func (b fixBackend) Supports(action string) bool {
	switch action {
	case fixes.ResumeMachine, fixes.RestartAgent, fixes.RemoveRunnerLeftovers, fixes.RemoveGitHubRunner, fixes.RemoveRunnerRecord:
		return true
	case fixes.StartEngine, fixes.CleanDisk, fixes.ReconnectViaPeer:
		return b.agentActions != nil
	}
	return false // rerun_job waits for the GitHub App's optional actions: write
}

func (b fixBackend) Resume(ctx context.Context, actor, machineID string) error {
	_, err := b.machines.Resume(ctx, actor, machineID, true)
	return err
}

func (b fixBackend) RestartAgent(ctx context.Context, actor, machineID string) error {
	_, err := b.machines.RestartService(ctx, actor, machineID, true)
	return err
}

func (b fixBackend) ReconnectViaPeer(ctx context.Context, actor, machineID string) error {
	if b.agentActions == nil {
		return fixes.ErrNotSupported
	}
	return b.agentActions.ReconnectViaPeer(ctx, actor, machineID)
}

func (b fixBackend) StartEngine(ctx context.Context, actor, machineID string) error {
	if b.agentActions == nil {
		return fixes.ErrNotSupported
	}
	return b.agentActions.StartEngine(ctx, actor, machineID)
}

func (b fixBackend) CleanDisk(ctx context.Context, actor, machineID string) error {
	if b.agentActions == nil {
		return fixes.ErrNotSupported
	}
	return b.agentActions.CleanDisk(ctx, actor, machineID)
}

func (b fixBackend) RerunJob(context.Context, string, string) error { return fixes.ErrNotSupported }

func (b fixBackend) RemoveLeftovers(ctx context.Context, actor, machineID string, refs []leftovers.Ref) ([]leftovers.Result, error) {
	return b.machines.RemoveRunnerLeftovers(ctx, actor, machineID, refs)
}

func (b fixBackend) RemoveGitHubRunner(ctx context.Context, actor string, a doctor.ActionArgs) error {
	in := runners.StrayRegistration{Name: a.Name, InstallationID: a.InstallationID, GitHubID: a.GitHubRunnerID,
		Scope: github.RunnerScope{Owner: a.Owner, Repo: a.Repo, Organization: a.Organization}}
	return b.runners.RemoveStrayRegistration(ctx, in, doctor.DefaultRunnerPrefix, true, actor)
}

func (b fixBackend) RemoveRunnerRecord(ctx context.Context, actor, runnerID string) error {
	_, err := b.runners.RemoveRecordWithoutRegistration(ctx, runnerID, true, actor)
	return err
}

// waitSource counts the queued jobs by the system their labels ask for.
type waitSource struct{ src *poolOverviewSource }

func (w waitSource) WaitingBySystem(ctx context.Context) (map[string]int, error) {
	jobs, err := w.src.QueuedJobs(ctx)
	if err != nil {
		return nil, err
	}
	out := map[string]int{}
	for _, j := range jobs {
		if os := assign.OSOf(j.Labels); os != "" {
			out[strings.ToLower(os)]++
		}
	}
	return out, nil
}
