package main

// Doctor fix engine wiring (CRSP608): the backend the engine calls, and the source of waiting jobs
// the capacity hint reads.

import (
	"context"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/assign"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/checks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/fixes"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/leftovers"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// fixBackend is the fixes.Backend over the machines and runners services. The agent-side actions
// (start the engine, clean the disk, reconnect through a peer) are wired to the agent link (CRSP619);
// without a link they answer ErrNotSupported, so the finding offers no button and shows the manual steps first.
type fixBackend struct {
	machines *machines.Service
	runners  *runners.Service
	// agentActions is nil when the pool has no agent link.
	agentActions agentFixActions
	// webhook sends the test delivery of the github.webhook finding; nil when the pool has none.
	webhook webhookTester
}

// agentFixActions are the agent-side actions (CRSP609 on the agent, CRSP619 here).
type agentFixActions interface {
	StartEngine(ctx context.Context, actor, machineID string) error
	CleanDisk(ctx context.Context, actor, machineID string) error
	ReconnectViaPeer(ctx context.Context, actor, machineID string) error
}

var (
	_ fixes.Backend               = fixBackend{}
	_ fixes.WebhookBackend        = fixBackend{}
	_ fixes.ContainerDNSBackend   = fixBackend{}
	_ fixes.RunnerServicesBackend = fixBackend{}
)

func (b fixBackend) Supports(action string) bool {
	switch action {
	case fixes.ResumeMachine, fixes.RestartAgent, fixes.RemoveRunnerLeftovers, fixes.RemoveGitHubRunner, fixes.RemoveRunnerRecord:
		return true
	case fixes.StartEngine, fixes.CleanDisk, fixes.ReconnectViaPeer:
		return b.agentActions != nil
	case fixes.FixContainerDNS:
		_, ok := b.agentActions.(containerDNSFixer)
		return ok
	case fixes.RestartRunnerServices:
		_, ok := b.agentActions.(runnerServicesFixer)
		return ok
	case fixes.SendTestWebhook:
		return b.webhook != nil
	}
	return false // rerun_job waits for the GitHub App's optional actions: write
}

// CanFix is Supports for one finding: the button shows only when this machine can do it. Start Docker shows on
// Windows too (CRSP838): the agent starts Docker Desktop in the signed-in person's session.
func (b fixBackend) CanFix(action string, f doctor.Finding) bool {
	if !b.Supports(action) {
		return false
	}
	if action == fixes.FixContainerDNS {
		d, ok := b.agentActions.(containerDNSFixer)
		return ok && d.CanFixContainerDNS(f.Subject.ID)
	}
	if action == fixes.RestartRunnerServices {
		d, ok := b.agentActions.(runnerServicesFixer)
		return ok && d.CanRestartRunnerServices(f.Subject.ID)
	}
	return true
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

// containerDNSFixer is the optional part of agentFixActions that fixes container DNS (CRSP719).
type containerDNSFixer interface {
	CanFixContainerDNS(machineID string) bool
	FixContainerDNS(ctx context.Context, actor, machineID string) error
}

func (b fixBackend) FixContainerDNS(ctx context.Context, actor, machineID string) error {
	f, ok := b.agentActions.(containerDNSFixer)
	if !ok {
		return fixes.ErrNotSupported
	}
	return f.FixContainerDNS(ctx, actor, machineID)
}

// runnerServicesFixer is the optional part of agentFixActions that starts runner services again (CRSP832).
type runnerServicesFixer interface {
	CanRestartRunnerServices(machineID string) bool
	RestartRunnerServices(ctx context.Context, actor, machineID string) error
}

func (b fixBackend) RestartRunnerServices(ctx context.Context, actor, machineID string) error {
	f, ok := b.agentActions.(runnerServicesFixer)
	if !ok {
		return fixes.ErrNotSupported
	}
	return f.RestartRunnerServices(ctx, actor, machineID)
}

func (b fixBackend) CleanDisk(ctx context.Context, actor, machineID string) error {
	if b.agentActions == nil {
		return fixes.ErrNotSupported
	}
	return b.agentActions.CleanDisk(ctx, actor, machineID)
}

func (b fixBackend) SendTestWebhook(ctx context.Context, _ string) error {
	if b.webhook == nil {
		return fixes.ErrNotSupported
	}
	return b.webhook.TestWebhook(ctx)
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

// dockerJobsSource gives the doctor what each machine's test daemon showed (runners R5.235): the Docker
// backend of every machine whose engine is usable.
type dockerJobsSource struct {
	machines interface {
		List(ctx context.Context) ([]machines.View, error)
	}
}

var _ checks.DockerJobsSource = dockerJobsSource{}

// DockerJobs implements checks.DockerJobsSource.
func (s dockerJobsSource) DockerJobs(ctx context.Context) ([]checks.DockerJobsProbe, error) {
	views, err := s.machines.List(ctx)
	if err != nil {
		return nil, err
	}
	var out []checks.DockerJobsProbe
	for _, v := range views {
		if !v.Machine.RemovedAt.IsZero() {
			continue
		}
		for _, b := range v.Backends {
			if b.Name != "docker" || !b.Usable {
				continue
			}
			out = append(out, checks.DockerJobsProbe{MachineID: v.Machine.ID, MachineName: v.Machine.Name,
				Able: b.DockerJobs, Cause: b.DockerJobsCause, Reason: b.DockerJobsReason})
		}
	}
	return out, nil
}
