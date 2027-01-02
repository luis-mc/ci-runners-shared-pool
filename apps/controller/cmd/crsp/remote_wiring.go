package main

import (
	"context"
	"errors"
	"log/slog"
	"os"
	"path/filepath"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/registry"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// remoteAgent is the runners.Agent for machines other than the controller's
// own. A nil link gives a nil agent (not an interface holding a nil pointer).
func remoteAgent(l *agentlink.Link) runners.Agent {
	if l == nil {
		return nil
	}
	return &agentlink.Agent{L: l}
}

// agentRunners lets a remote agent carry out the controller's runner commands
// with the backends of its own OS (runners R5.1, R5.25).
//
// dataDir is the agent's data folder: the runner package is kept under it per version (CRSP655); "" keeps none.
func agentRunners(dataDir string) runners.Agent {
	d := realDeps(func(string, string) {}, secretRedactor.Redact, secretRedactor.Add)
	if dataDir != "" {
		d.RunnerCacheDir = filepath.Join(dataDir, "runner-cache")
	}
	reg := registry.Platform(d)
	la := runners.NewLocalAgent(reg)
	// Windows VM jobs: only when the owner set them up by hand on this machine.
	if vm := agentWindowsVM(slog.Default(), hostOwnerID()); vm != nil {
		la.VM = vm
	}
	return la
}

// hostOwnerID names this agent in the notes of the VMs it makes, so a sweep
// never touches the VMs of another agent.
func hostOwnerID() string {
	h, err := os.Hostname()
	if err != nil || h == "" {
		return "crsp-agent"
	}
	return "crsp-" + h
}

// agentPreparePool lets dependency setup make the runner image and the
// persistent pool container (DEP9) through the container backend; a machine
// without that backend returns nil and the image is made at the first runner.
func agentPreparePool() func(context.Context, string, bool) error {
	reg := registry.Platform(realDeps(func(string, string) {}, secretRedactor.Redact, secretRedactor.Add))
	return func(ctx context.Context, arch string, persistent bool) error {
		b, ok := reg.Get(backend.Docker)
		if !ok {
			return errors.New("this machine has no container backend to prepare")
		}
		p, ok := b.(interface {
			PreparePool(context.Context, string, bool) (backend.ImageRef, error)
		})
		if !ok {
			return errors.New("this machine has no container backend to prepare")
		}
		_, err := p.PreparePool(ctx, arch, persistent)
		return err
	}
}

// agentImageSource lists the job images of the container backend for the
// machine report; a machine without that backend reports the list as unknown.
func agentImageSource() agent.ImageSource {
	reg := registry.Platform(realDeps(func(string, string) {}, secretRedactor.Redact, secretRedactor.Add))
	return func(ctx context.Context) ([]runners.Image, bool, error) {
		b, ok := reg.Get(backend.Docker)
		if !ok {
			return nil, false, nil
		}
		l, ok := b.(interface {
			ListImages(context.Context) ([]runners.Image, error)
		})
		if !ok {
			return nil, false, nil
		}
		imgs, err := l.ListImages(ctx)
		return imgs, err == nil, err
	}
}

// reportSources feeds the doctor from the machine reports the agents sent over
// the link, instead of local facts (doctor R5.32, R5.36). A machine that is
// offline or has not reported is left out: its checks have nothing to say.
type reportSources struct {
	fleet doctor.Fleet
	link  *agentlink.Link
}

var (
	_ doctor.KVMSource          = reportSources{}
	_ doctor.EngineSource       = reportSources{}
	_ doctor.ContainerDNSSource = reportSources{}
	_ doctor.RunnerLimitSource  = reportSources{}
	_ doctor.PoolHealthSource   = reportSources{}
	_ doctor.GitHubTimingSource = reportSources{}
	_ doctor.GitRunnerSource    = reportSources{}
	_ doctor.VMStartSource      = reportSources{}
)

func (r reportSources) reported(ctx context.Context) ([]doctor.Machine, map[string]agentlink.Report, error) {
	if r.link == nil {
		return nil, nil, doctor.ErrUnreachable
	}
	reps := r.link.Reports()
	if len(reps) == 0 {
		return nil, nil, doctor.ErrUnreachable
	}
	ms, err := r.fleet.Machines(ctx)
	if err != nil {
		return nil, nil, err
	}
	var out []doctor.Machine
	for _, m := range ms {
		if _, ok := reps[m.ID]; ok && m.Online {
			out = append(out, m)
		}
	}
	return out, reps, nil
}

// KVM lists the KVM state each online machine reported.
func (r reportSources) KVM(ctx context.Context) ([]doctor.KVMState, error) {
	ms, reps, err := r.reported(ctx)
	if err != nil {
		return nil, err
	}
	var out []doctor.KVMState
	for _, m := range ms {
		k := reps[m.ID].GetKvm()
		if k == nil {
			continue
		}
		out = append(out, doctor.KVMState{
			Machine: m, HostDevice: k.GetDeviceKnown() && k.GetDevicePresent(),
			NestedKnown: k.GetNestedKnown(), Nested: k.GetNestedVirtualization(),
			ModuleKnown: k.GetModuleKnown(), ModuleLoaded: k.GetModuleLoaded(),
		})
	}
	return out, nil
}

// Engines lists the container engine each online machine reported.
func (r reportSources) Engines(ctx context.Context) ([]doctor.EngineState, error) {
	ms, reps, err := r.reported(ctx)
	if err != nil {
		return nil, err
	}
	var out []doctor.EngineState
	for _, m := range ms {
		e := reps[m.ID].GetEngine()
		if e == nil {
			continue
		}
		out = append(out, doctor.EngineState{Machine: m, Kind: e.GetKind(), Usable: e.GetUsable(), Version: e.GetVersion(), Reason: e.GetReason(),
			WSLSilent: !e.GetUsable() && e.GetReason() == agent.WSLSilentReason})
	}
	return out, nil
}

// ContainerDNS lists what each online machine reported of its pool containers' resolver (CRSP719).
func (r reportSources) ContainerDNS(ctx context.Context) ([]doctor.ContainerDNSState, error) {
	ms, reps, err := r.reported(ctx)
	if err != nil {
		return nil, err
	}
	var out []doctor.ContainerDNSState
	for _, m := range ms {
		rep := reps[m.ID]
		d := rep.GetContainerDns()
		if d == nil || !d.GetKnown() {
			continue
		}
		st := doctor.ContainerDNSState{Machine: m, CanFix: rep.GetContainerDnsFix()}
		for _, p := range d.GetPools() {
			st.Pools = append(st.Pools, doctor.ContainerDNSPool{Pool: p.GetPool(), Persistent: p.GetPersistent(), Failing: p.GetFailing(), Servers: p.GetServers()})
		}
		out = append(out, st)
	}
	return out, nil
}

// PoolHealth lists what each online machine reported of its pool supervisor and kernel log (CRSP965).
func (r reportSources) PoolHealth(ctx context.Context) ([]doctor.PoolHealthState, error) {
	ms, reps, err := r.reported(ctx)
	if err != nil {
		return nil, err
	}
	var out []doctor.PoolHealthState
	for _, m := range ms {
		rep := reps[m.ID]
		s := rep.GetPoolSupervisor()
		if s == nil {
			continue
		}
		out = append(out, doctor.PoolHealthState{Machine: m, BeatAge: time.Duration(s.GetBeatAgeSeconds()) * time.Second,
			LogRead: rep.GetKernelLog() != nil, Lockups: rep.GetKernelLog().GetSoftLockups()})
	}
	return out, nil
}

// RunnerLimits lists what each online machine reported of the Windows jobs of its runner services (CRSP832).
func (r reportSources) RunnerLimits(ctx context.Context) ([]doctor.RunnerLimitState, error) {
	ms, reps, err := r.reported(ctx)
	if err != nil {
		return nil, err
	}
	var out []doctor.RunnerLimitState
	for _, m := range ms {
		rep := reps[m.ID]
		svcs := rep.GetRunnerServices()
		if len(svcs) == 0 {
			continue
		}
		st := doctor.RunnerLimitState{Machine: m, CanFix: rep.GetRunnerRestartFix(), Services: len(svcs)}
		for _, s := range svcs {
			if s.GetStuckInOldLimit() {
				st.Stuck = append(st.Stuck, s.GetServiceName())
				if p := int(s.GetOldLimitCpuPct()); p > 0 && (st.CPUPct == 0 || p < st.CPUPct) {
					st.CPUPct = p
				}
				st.Time = st.Time || s.GetOldLimitTime()
			}
		}
		out = append(out, st)
	}
	return out, nil
}

// GitHubTiming lists what each online machine measured of its time to GitHub (CRSP832).
func (r reportSources) GitHubTiming(ctx context.Context) ([]doctor.GitHubTimingState, error) {
	ms, reps, err := r.reported(ctx)
	if err != nil {
		return nil, err
	}
	var out []doctor.GitHubTimingState
	for _, m := range ms {
		t := reps[m.ID].GetGithubTiming()
		if t == nil || !t.GetKnown() {
			continue
		}
		out = append(out, doctor.GitHubTimingState{Machine: m, DNSMs: t.GetDnsMs(), TLSMs: t.GetTlsMs(), Error: t.GetError()})
	}
	return out, nil
}

// GitRunner lists what each online machine saw when it ran git as the account of a runner service (CRSP869, CRSP870).
func (r reportSources) GitRunner(ctx context.Context) ([]doctor.GitRunnerState, error) {
	ms, reps, err := r.reported(ctx)
	if err != nil {
		return nil, err
	}
	var out []doctor.GitRunnerState
	for _, m := range ms {
		g := reps[m.ID].GetGitRunner()
		if g == nil || !g.GetKnown() {
			continue
		}
		st := doctor.GitRunnerState{Machine: m, Account: g.GetAccount(), LsRemoteMs: g.GetLsRemoteMs(), TimedOut: g.GetLsRemoteTimedOut(),
			LsRemoteError: g.GetLsRemoteError(), RewritesKnown: g.GetRewritesKnown(), RewritesError: g.GetRewritesError()}
		for _, w := range g.GetRewrites() {
			st.Rewrites = append(st.Rewrites, doctor.GitRewrite{Mirror: w.GetMirror(), Upstream: w.GetUpstream()})
		}
		out = append(out, st)
	}
	return out, nil
}

// engineDown says whether the machine reported a container engine that does not
// answer, which is the open finding machine.engine; a machine that reported
// nothing, or an unreadable report, is not down (CRSP664).
func engineDown(src reportSources) func(ctx context.Context, machineID string) (bool, string) {
	return func(ctx context.Context, machineID string) (bool, string) {
		sts, err := src.Engines(ctx)
		if err != nil {
			return false, ""
		}
		for _, s := range sts {
			if s.Machine.ID == machineID && !s.Usable {
				return true, s.Reason
			}
		}
		return false, ""
	}
}

// VMStarts lists the start times of Windows VM jobs each online machine reported (CRSP901). A machine that has
// started no VM job reports none and is left out.
func (r reportSources) VMStarts(ctx context.Context) ([]doctor.VMStartState, error) {
	ms, reps, err := r.reported(ctx)
	if err != nil {
		return nil, err
	}
	var out []doctor.VMStartState
	for _, m := range ms {
		v := reps[m.ID].GetVmStart()
		if v == nil || !v.GetKnown() {
			continue
		}
		st := doctor.VMStartState{Machine: m, Count: int(v.GetCount()), MedianMs: v.GetMedianMs(), TargetMs: v.GetTargetMs(), Slowest: v.GetSlowest()}
		for _, g := range v.GetStages() {
			st.Stages = append(st.Stages, doctor.VMStartStage{Name: g.GetName(), Ms: g.GetMs()})
		}
		out = append(out, st)
	}
	return out, nil
}
