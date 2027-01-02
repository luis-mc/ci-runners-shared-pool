package main

import (
	"context"
	"log/slog"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/demand"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/checks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poolname"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/toolmap"
)

// demandPollEvery is the base interval of the REST demand poller
// (github-integration R5.37). It backs off to five minutes while nothing changes.
const demandPollEvery = 15 * time.Second

// machineSource is the machines service as the demand loop reads it.
type machineSource interface {
	List(ctx context.Context) ([]machines.View, error)
}

// demandEnv tells the demand loop which repositories have the pool on and which
// machines may start container runners.
type demandEnv struct {
	repos    repos.Store
	machines machineSource
	// appGone is true while the App or its key is gone: GitHub work stops
	// (github-integration R5.6). Nil means never.
	appGone func() bool
	// rule reads the Linux containers rule of each machine (machine id -> on).
	// A machine with no entry is on (D91). Nil means no rule: only the allow
	// list of the machine offers the container backend.
	rule func(ctx context.Context) (map[string]bool, error)
	// linuxAtOnce reads the most jobs at once the person chose for the machine's Linux containers (nil is Automatic) and the
	// state's old number; nil means no limit is read (LOOK511, CRSP859).
	linuxLimit func(ctx context.Context, machineID string) (runners.ProposalState, error)
	// blocked keeps why a machine the rule is on for was not offered; shared
	// between copies of the env. Nil keeps nothing.
	blocked *blockedHosts
	// tools gives the packages the last scan found the repository's jobs call
	// (CRSP860); they join the owner's extra packages in the pool image's one
	// cached layer. Nil means none.
	tools func(ctx context.Context, repoID int64) []string
}

// blockedHosts is the latest reason for each machine the rule is on for and
// that no runner can start on.
type blockedHosts struct {
	mu sync.Mutex
	m  map[string]string
}

func (b *blockedHosts) set(m map[string]string) {
	b.mu.Lock()
	b.m = m
	b.mu.Unlock()
}

// Blocked implements demand.Blocker.
func (e demandEnv) Blocked() map[string]string {
	if e.blocked == nil {
		return nil
	}
	e.blocked.mu.Lock()
	defer e.blocked.mu.Unlock()
	out := make(map[string]string, len(e.blocked.m))
	for k, v := range e.blocked.m {
		out[k] = v
	}
	return out
}

var _ demand.Env = demandEnv{}
var _ demand.Blocker = demandEnv{}

// extraPackages are the owner's extra packages and the tool packages the scan
// found (CRSP860): one sorted list, so one image layer per package set.
func (e demandEnv) extraPackages(ctx context.Context, repoID int64, owner []string) []string {
	if e.tools == nil {
		return owner
	}
	if found := e.tools(ctx, repoID); len(found) > 0 {
		return toolmap.Merge(owner, found)
	}
	return owner
}

// Repo returns the repository when its pool is on.
func (e demandEnv) Repo(ctx context.Context, fullName string) (demand.Repo, bool, error) {
	on := true
	rs, err := e.repos.ListRepositories(ctx, repos.ListFilter{Pool: &on, Query: fullName})
	if err != nil {
		return demand.Repo{}, false, err
	}
	for _, r := range rs {
		if !strings.EqualFold(r.FullName, fullName) {
			continue
		}
		// A public repository is served when its pool is on. Turning a pool on
		// is refused for a public repository while the setting Public
		// repositories is off, and turning the setting off switches those pools
		// off (github-integration R5.55); one that stayed on is kept working (R5.41).
		pol, err := e.repos.GetPolicy(ctx, r.ID)
		if err != nil {
			return demand.Repo{}, false, err
		}
		return demand.Repo{InstallationID: r.InstallationID, Scope: runners.Scope{Kind: "repository", RepositoryID: r.ID}, AllowFork: pol.AllowForkPRs, ExtraPackages: e.extraPackages(ctx, r.ID, pol.ExtraPackages)}, true, nil
	}
	return demand.Repo{}, false, nil
}

// Hosts lists the machines that may start container runners (runners R5.9,
// R5.27): the controller's own machine, or another machine whose agent is
// connected over the agent link (CRSP63); online, active, Linux (or Windows
// whose engine runs Linux containers, R5.47); the container backend present,
// usable and in the machine's allow list, which is off by default; and a job
// slot budget above zero (the pool size of CRSP50).
func (e demandEnv) Hosts(ctx context.Context) ([]demand.Host, error) {
	views, err := e.machines.List(ctx)
	if err != nil {
		return nil, err
	}
	var rule map[string]bool
	if e.rule != nil {
		if rule, err = e.rule(ctx); err != nil {
			return nil, err
		}
	}
	var out []demand.Host
	blocked := map[string]string{}
	for _, v := range views {
		m := v.Machine
		if !m.RemovedAt.IsZero() || !runsLinuxContainers(v) {
			continue
		}
		on, set := rule[m.ID]
		ruleOn := e.rule != nil && (!set || on)
		if e.rule != nil && set && !on {
			blocked[m.ID] = "Linux containers are off for this machine."
			continue
		}
		state := v.Settings.State
		if state == "" {
			state = m.State
		}
		if why := hostBlock(v, state); why != "" {
			if ruleOn {
				blocked[m.ID] = why
			}
			continue
		}
		var dock *machines.BackendView
		for i, b := range v.Backends {
			if b.Name == string(backend.Docker) {
				dock = &v.Backends[i]
			}
		}
		switch {
		case dock == nil || !dock.Present:
			if ruleOn {
				blocked[m.ID] = "Docker is not installed on this machine, so there are no Linux containers."
			}
			continue
		case !dock.Usable:
			if ruleOn {
				why := "Docker is installed but crsp cannot use it."
				if dock.Reason != "" {
					why += " " + dock.Reason
				}
				blocked[m.ID] = why
			}
			continue
		case !dock.Allowed && !ruleOn:
			continue
		}
		// The room of the pool: its pool size, else what the machine reported.
		cpus, mem := float64(v.Settings.PoolCPUs), v.Settings.PoolMemoryGiB
		if cpus <= 0 {
			cpus = float64(m.Facts.Threads)
		}
		if mem <= 0 {
			mem = float64(m.Facts.MemoryBytes) / (1 << 30)
		}
		h := demand.Host{MachineID: m.ID, Name: m.Name, Arch: m.Arch, Slots: v.Settings.JobSlots, CPUs: cpus, MemoryGiB: mem, Rule: ruleOn,
			DockerJobs: dock.DockerJobs, DockerJobsWhy: dock.DockerJobsReason}
		if ruleOn && e.linuxLimit != nil {
			st, err := e.linuxLimit(ctx, m.ID)
			if err != nil {
				return nil, err
			}
			h.AtOnce = linuxAtOnceLimit(v, st)
		}
		out = append(out, h)
	}
	if e.blocked != nil {
		e.blocked.set(blocked)
	}
	return out, nil
}

// linuxAtOnceLimit is the most container runners the rule lets run at once on the machine, or nil when the person chose no limit
// (Automatic): the least of the chosen most jobs at once and what the share holds, which the Runners pane shows as at_once.
func linuxAtOnceLimit(v machines.View, st runners.ProposalState) *int {
	pm := runners.ProposalMachine{ID: v.Machine.ID, Cores: v.Machine.Facts.Cores, MemoryGB: float64(v.Machine.Facts.MemoryBytes) / (1 << 30),
		SharePct: v.Settings.BudgetCPUPct, MemoryPct: v.Settings.BudgetMemoryPct}
	auto := runners.LinuxAtOnce(pm, pm.SharePct)
	rule := st.LinuxRuleOf(auto)
	if rule.MaxAtOnce == nil {
		return nil
	}
	n := rule.LinuxSlots(auto)
	return &n
}

// hostBlock is why a machine cannot take a container runner now, or empty. The
// reason is shown on the machine page while the Linux containers rule is on.
func hostBlock(v machines.View, state string) string {
	m := v.Machine
	switch {
	case !m.Online:
		return "The machine is offline."
	case state != "" && state != machines.StateActive:
		return "The machine is not taking jobs (it is " + state + ")."
	case v.Settings.JobSlots < 1:
		return "The machine has no job slots. Set its job slots above 0."
	case m.Arch != "x64" && m.Arch != "arm64":
		return "The machine's processor (" + m.Arch + ") is not one crsp runs containers on."
	}
	return ""
}

// demandRunner runs the poller and the demand loop, and can restart both once
// (the quiet-demand watchdog, github-integration R5.37). The loop keeps its
// state across a restart, so no second runner starts for a job it already
// served.
type demandRunner struct {
	logger *slog.Logger
	gh     *github.REST
	env    demandEnv
	loop   *demand.Loop
	// pool is the pool name in force; the scale set is named after it.
	pool *poolname.Name

	// scaleSet turns on the scale-set source with polling as the fallback
	// (github-integration R5.40).
	scaleSet bool

	mu     sync.Mutex
	ctx    context.Context
	poller *github.Poller
	scale  *github.ScaleSetDemand
	// onQueued feeds webhook health (RES14); nil does nothing.
	onQueued func(string, int64)
	// onJob sees every job the source delivers, queued, running and completed,
	// for the Jobs section; it must not block. Nil does nothing.
	onJob  func(github.Job)
	cancel context.CancelFunc
	done   chan struct{}
}

// targets lists the repositories to poll: every repository with the pool on,
// whether or not a machine can start a runner right now. The Jobs section and
// the Overview learn jobs from this poll (CRSP663), so it must not stop when
// the machines are offline or asleep; the demand loop itself starts runners
// only for the hosts that can take them.
func (d *demandRunner) targets(ctx context.Context) ([]github.PollTarget, error) {
	if d.gh.AppID() == 0 || (d.env.appGone != nil && d.env.appGone()) {
		return nil, nil
	}
	on := true
	rs, err := d.env.repos.ListRepositories(ctx, repos.ListFilter{Pool: &on})
	if err != nil {
		return nil, err
	}
	out := make([]github.PollTarget, 0, len(rs))
	for _, r := range rs {
		out = append(out, github.PollTarget{InstallationID: r.InstallationID, Owner: r.Owner, Repo: r.Name})
	}
	return out, nil
}

// start makes a new poller and runs it with the loop.
func (d *demandRunner) start() {
	ctx, cancel := context.WithCancel(d.ctx)
	poller := &github.Poller{
		Client:   d.gh,
		Interval: demandPollEvery,
		Targets:  d.targets,
		OnQueued: d.onQueued,
		OnError: func(err error) {
			if ctx.Err() == nil {
				d.logger.Warn("poll queued jobs", "err", err)
			}
		},
	}
	var src github.Demand = poller
	d.scale = nil
	if d.scaleSet {
		scale := &github.ScaleSetDemand{Tokens: d.gh, Name: d.pool.Get(), APIBase: d.gh.APIBase(), WebBase: d.gh.WebBase(),
			Targets: func(ctx context.Context) ([]github.ScaleSetTarget, error) {
				// A scale set is registered only while a machine can start a runner.
				if hosts, err := d.env.Hosts(ctx); err != nil || len(hosts) == 0 {
					return nil, err
				}
				ts, err := d.targets(ctx)
				out := make([]github.ScaleSetTarget, 0, len(ts))
				for _, t := range ts {
					out = append(out, github.ScaleSetTarget(t))
				}
				return out, err
			}}
		d.scale = scale
		d.loop.ScaleJIT = func(j github.Job, name string) func(context.Context) (github.JITConfig, error) {
			return func(ctx context.Context) (github.JITConfig, error) { return scale.JIT(ctx, j, name) }
		}
		failover := &demand.Failover{Primary: scale, Fallback: poller, Logger: d.logger, Why: scale.Err,
			OnState: func(source, why string) { d.logger.Info("demand source", "source", source, "why", why) }}
		// The poller alone never waits longer than 5 minutes; the scale set
		// has no such bound, so REST reconciles its job view (R5.38).
		src = &github.Reconciled{Source: failover, Client: d.gh, Targets: d.targets,
			OnFound: func(j github.Job) {
				d.logger.Info("reconcile found a job the demand source had not shown", "repository", j.Repository, "job", j.ID, "status", j.Status)
			},
			OnError: func(err error) {
				if ctx.Err() == nil {
					d.logger.Warn("reconcile jobs", "err", err)
				}
			}}
		d.logger.Info("scale-set demand is on; polling is the fallback", "scale_set", d.pool.Get())
	}
	jobs, err := src.Jobs(ctx)
	if err != nil {
		d.logger.Error("start the demand source", "err", err)
		cancel()
		return
	}
	if d.onJob != nil {
		jobs = teeJobs(ctx, jobs, d.onJob)
	}
	done := make(chan struct{})
	go func() {
		defer close(done)
		d.loop.Run(ctx, jobs)
	}()
	d.poller, d.cancel, d.done = poller, cancel, done
}

func (d *demandRunner) stopCurrent() {
	if d.cancel != nil {
		d.cancel()
		<-d.done
		d.cancel, d.done = nil, nil
	}
}

// Restart stops the poller and the loop and starts them again.
func (d *demandRunner) Restart() {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.ctx.Err() != nil {
		return
	}
	d.stopCurrent()
	d.start()
}

// Reason is why the Linux containers rule makes no runner on a machine now, or
// empty: the machine itself cannot take one, or a queued job cannot start there.
func (d *demandRunner) Reason(machineID string) string {
	if why := d.env.Blocked()[machineID]; why != "" {
		return why
	}
	return d.loop.Reason(machineID)
}

// ScaleSetOn says whether scale-set demand is switched on (the pool rename
// starts the scale set again under the new name).
func (d *demandRunner) ScaleSetOn() bool { return d.scaleSet }

// PollHealth is the current poller's record of its rounds.
func (d *demandRunner) PollHealth() github.PollHealth {
	d.mu.Lock()
	p := d.poller
	d.mu.Unlock()
	if p == nil {
		return github.PollHealth{}
	}
	return p.Health()
}

// LastDemand implements demand.DemandSeen over the current poller.
func (d *demandRunner) LastDemand(fullName string) time.Time {
	d.mu.Lock()
	p, sc := d.poller, d.scale
	d.mu.Unlock()
	var t time.Time
	if p != nil {
		t = p.LastDemand(fullName)
	}
	if sc != nil {
		if s := sc.LastDemand(fullName); s.After(t) {
			t = s
		}
	}
	return t
}

// Stop ends the poller and the loop.
func (d *demandRunner) Stop() {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.stopCurrent()
}

// startDemand runs the poller, the demand loop and the quiet-demand watchdog
// until the returned stop is called. The watchdog's state is what the doctor
// check `demand.quiet` reads.
func startDemand(ctx context.Context, logger *slog.Logger, gh *github.REST, env demandEnv, svc *runners.Service, pool *poolname.Name, quiet time.Duration, scaleSet bool, onQueued func(string, int64), onJob func(github.Job), classes func() runners.ClassSizes, audit runners.Auditor, vm demand.WindowsVMRoute) (stop func(), wd *demand.Watchdog, dr *demandRunner) {
	ctx, cancel := context.WithCancel(ctx)
	dr = &demandRunner{logger: logger, gh: gh, env: env, pool: pool, ctx: ctx, scaleSet: scaleSet, onQueued: onQueued, onJob: onJob,
		loop: &demand.Loop{Env: env, Runners: svc, PoolName: pool.Get(), Pools: pool.Accepted, Classes: classes, Audit: audit, Logger: logger, ReadJob: gh.GetJob, Need: newNeedResolver(gh, env).NeedOf, WindowsVM: vm}}
	dr.mu.Lock()
	dr.start()
	dr.mu.Unlock()
	wd = &demand.Watchdog{Lister: gh, Targets: dr.targets, Source: dr, Restart: dr.Restart,
		PoolName: pool.Get(), Pools: pool.Accepted, Quiet: quiet, Logger: logger}
	wdDone := make(chan struct{})
	go func() {
		defer close(wdDone)
		wd.Run(ctx, time.Minute)
	}()
	return func() { cancel(); <-wdDone; dr.Stop() }, wd, dr
}

// blockedSource gives the doctor the jobs the demand loop stopped making runners for (CRSP847).
type blockedSource struct{ dr *demandRunner }

// BlockedJobs implements checks.BlockedSource.
func (b blockedSource) BlockedJobs(context.Context) ([]checks.BlockedJob, error) {
	var out []checks.BlockedJob
	for _, j := range b.dr.loop.Blocked() {
		out = append(out, checks.BlockedJob{JobID: j.JobID, Repository: j.Repository, JobName: j.JobName, Reason: j.Reason, Since: j.Since})
	}
	return out, nil
}

// quietSource gives the doctor what the quiet-demand watchdog found.
type quietSource struct {
	wd *demand.Watchdog
	dr *demandRunner
}

var _ doctor.DemandSource = quietSource{}
var _ doctor.IngestSource = quietSource{}

// IngestHealth implements doctor.IngestSource: the poller's last round.
func (q quietSource) IngestHealth(context.Context) (doctor.IngestHealth, error) {
	if q.dr == nil {
		return doctor.IngestHealth{}, nil
	}
	h := q.dr.PollHealth()
	return doctor.IngestHealth{Started: h.Started, LastRound: h.LastRound, LastSuccess: h.LastSuccess,
		LastError: h.LastError, LastErrorAt: h.LastErrorAt, Repositories: h.Repositories, WaitUntil: h.WaitUntil}, nil
}

// QuietDemand implements doctor.DemandSource.
func (q quietSource) QuietDemand(context.Context) ([]doctor.QuietDemand, error) {
	var out []doctor.QuietDemand
	for _, r := range q.wd.QuietRepos() {
		out = append(out, doctor.QuietDemand{Repository: r.Repository, Queued: r.Queued, Since: r.Since,
			Restarted: r.Restarted, RestartedAt: r.RestartedAt})
	}
	return out, nil
}

// runsLinuxContainers is true for a Linux machine and for a Windows machine whose
// container engine runs Linux containers (Docker Desktop on WSL2, runners R5.47).
func runsLinuxContainers(v machines.View) bool {
	return v.Machine.OS == "linux" || (v.Machine.OS == "windows" && v.Engine.RunsLinuxContainers())
}
