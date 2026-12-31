// Console port contract (LOOK468; owner D821, D822): the runner proposal of a machine. crsp SUGGESTS the runners per
// machine; the person changes counts and sizes and approves, and nothing is made before. The lines and the suggestion
// math are runners.BuildProposal; this file reads the machine and the runners that exist, and acts on a make.
// Nil Options.TurnOn or machines off answers 501.

package api

import (
	"context"
	"net/http"
	"sort"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

func proposalMachine(m gen.Machine) runners.ProposalMachine {
	out := runners.ProposalMachine{ID: m.Id, Name: m.Name, OS: string(m.Os), Arch: string(m.Arch),
		SharePct: m.Settings.BudgetCpuPct, MemoryPct: m.Settings.BudgetMemoryPct, Slots: m.Settings.JobSlots,
		KVM:            m.Kvm != nil && *m.Kvm,
		ContainerLinux: m.ContainerOs != nil && *m.ContainerOs == gen.OSLinux,
		Backends:       map[string]runners.ProposalBackend{}}
	if m.Facts != nil {
		if m.Facts.Cores != nil {
			out.Cores = *m.Facts.Cores
		}
		if m.Facts.MemoryBytes != nil {
			out.MemoryGB = float64(*m.Facts.MemoryBytes) / (1 << 30)
		}
	}
	for _, b := range m.Backends {
		out.KVM = out.KVM || (b.Name == gen.BackendNameKvm && b.Usable) // machineToAPI leaves kvm unset: the kvm backend answers too
		pb := runners.ProposalBackend{Usable: b.Usable, Present: b.Present, Allowed: b.Allowed}
		if b.Reason != nil {
			pb.Reason = *b.Reason
		}
		out.Backends[string(b.Name)] = pb
	}
	return out
}

// proposalMade is the runners that exist on the machine (a hidden registration is not a runner of its own).
func (s *server) proposalMade(ctx context.Context, machineID string) ([]runners.ProposalMade, error) {
	if s.opts.Runners == nil {
		return nil, nil
	}
	vs, err := s.opts.Runners.ListView(ctx, runners.Filter{})
	if err != nil {
		return nil, err
	}
	var out []runners.ProposalMade
	for _, v := range vs {
		if v.MachineID == machineID && v.PoolRunnerID == "" {
			out = append(out, runners.ProposalMade{ID: v.ID, OS: v.OS, Kind: v.Kind, Size: runners.ProposalSizeName(v.SizeClass), Created: v.CreatedAt})
		}
	}
	return out, nil
}

// runnerProposal reads the machine, what is made and what the person decided, and builds the proposal.
func (s *server) runnerProposal(ctx context.Context, machineID string) (runners.Proposal, runners.ProposalMachine, error) {
	v, err := s.opts.Machines.Get(ctx, machineID)
	if err != nil {
		return runners.Proposal{}, runners.ProposalMachine{}, err
	}
	pm := proposalMachine(machineToAPI(v, time.Now()))
	made, err := s.proposalMade(ctx, machineID)
	if err != nil {
		return runners.Proposal{}, pm, err
	}
	st, err := s.opts.TurnOn.RunnerProposal(ctx, machineID)
	if err != nil {
		return runners.Proposal{}, pm, err
	}
	containers, err := s.opts.TurnOn.LinuxContainers(ctx)
	if err != nil {
		return runners.Proposal{}, pm, err
	}
	on, set := containers[machineID]
	p := runners.BuildProposal(pm, made, st, !set || on)
	if s.opts.RunnerWaiting != nil && (!set || on) {
		for i := range p.Lines {
			if p.Lines[i].ID == runners.LineLinuxContainer && p.Lines[i].Available {
				p.Lines[i].Waiting = s.opts.RunnerWaiting(machineID)
			}
		}
	}
	return p, pm, nil
}

func proposalToAPI(p runners.Proposal) gen.RunnerProposal {
	out := gen.RunnerProposal{MachineId: p.MachineID, MachineName: p.MachineName, SharePct: p.SharePct,
		State: gen.RunnerProposalState("pending"), Lines: make([]gen.RunnerProposalLine, 0, len(p.Lines))}
	out.Budget.Cpus, out.Budget.MemoryGb = p.CPUs, p.MemoryGB
	if p.Approved {
		out.State = gen.RunnerProposalState("approved")
	}
	count := func(c runners.LineCount) gen.RunnerProposalCount {
		cp := gen.RunnerProposalCountCap(c.Cap)
		return gen.RunnerProposalCount{Count: c.Count, Size: gen.RunnerProposalSize(c.Size), Cap: &cp, Enabled: c.Enabled, MaxAtOnce: c.MaxAtOnce}
	}
	for _, l := range p.Lines {
		gl := gen.RunnerProposalLine{Id: gen.RunnerProposalLineId(l.ID), System: gen.OS(l.System), Kind: gen.RunnerProposalLineKind(l.Kind),
			How: l.How, Available: l.Available, Why: l.Why, Max: l.Max, UpTo: l.UpTo, Suggested: count(l.Suggested), Made: count(l.Made)}
		if l.ID == runners.LineLinuxContainer && l.Available {
			n := l.AtOnce
			gl.AtOnce = &n
		}
		if l.Waiting != "" {
			w := l.Waiting
			gl.Waiting = &w
		}
		if l.Fix != nil {
			gl.Fix = &gen.RunnerProposalFix{Label: l.Fix.Label, To: l.Fix.To}
		}
		out.Lines = append(out.Lines, gl)
	}
	learned := gen.RunnerProposalLearned{Classes: make([]gen.RunnerProposalLearnedClass, 0, len(p.Learned.Classes))}
	for _, c := range p.Learned.Classes {
		learned.Classes = append(learned.Classes, gen.RunnerProposalLearnedClass{Id: gen.RunnerProposalLearnedClassId(c.ID), Cpus: float32(c.CPUs), Gb: float32(c.GB)})
	}
	job := func(system string) *gen.RunnerProposalLearnedJob {
		if j, ok := p.Learned.Typical[system]; ok {
			return &gen.RunnerProposalLearnedJob{Cpus: float32(j.CPUs), Gb: float32(j.GB)}
		}
		return nil
	}
	learned.Typical.Linux, learned.Typical.Windows, learned.Typical.Macos = job("linux"), job("windows"), job("macos")
	out.Learned = &learned
	if p.Difference != nil {
		out.Difference = &gen.RunnerProposalDifference{Text: p.Difference.Text, Ids: p.Difference.IDs}
	}
	return out
}

// removeRunners removes n runners of one system and kind from the machine, the newest first, by the safe removal of
// runners R5.62 (the drain waits for an idle runner and never touches a busy one). D823: a count below what is made
// removes the difference.
func (s *server) removeRunners(ctx context.Context, machineID, os, kind string, n int, by string) error {
	made, err := s.proposalMade(ctx, machineID)
	if err != nil {
		return err
	}
	var of []runners.ProposalMade
	for _, r := range made {
		if r.OS == os && r.Kind == kind {
			of = append(of, r)
		}
	}
	sort.SliceStable(of, func(i, j int) bool { return of[i].Created.After(of[j].Created) })
	for i := 0; i < n && i < len(of); i++ {
		_, finish, err := s.opts.Runners.BeginRemove(ctx, of[i].ID, true, by)
		if err != nil {
			return err
		}
		s.opts.Runners.StartRemove(ctx, finish)
	}
	return nil
}

func (s *server) proposalOff() bool { return s.opts.TurnOn == nil || s.machinesOff() }

// GetMachineRunnerProposal implements GET /api/v1/machines/{machineId}/runner-proposal (D821, D822).
func (s *server) GetMachineRunnerProposal(ctx context.Context, r gen.GetMachineRunnerProposalRequestObject) (gen.GetMachineRunnerProposalResponseObject, error) {
	if s.proposalOff() {
		return gen.GetMachineRunnerProposaldefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	p, _, err := s.runnerProposal(ctx, r.MachineId)
	if err != nil {
		return fail[gen.GetMachineRunnerProposaldefaultJSONResponse](s, err), nil
	}
	return gen.GetMachineRunnerProposal200JSONResponse(proposalToAPI(p)), nil
}

// KeepMachineRunnerProposal implements POST /api/v1/machines/{machineId}/runner-proposal/keep (D821): "Keep as is"
// remembers the share the person answered at, so the difference is not shown again until the share moves.
func (s *server) KeepMachineRunnerProposal(ctx context.Context, r gen.KeepMachineRunnerProposalRequestObject) (gen.KeepMachineRunnerProposalResponseObject, error) {
	if s.proposalOff() {
		return gen.KeepMachineRunnerProposaldefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	p, _, err := s.runnerProposal(ctx, r.MachineId)
	if err != nil {
		return fail[gen.KeepMachineRunnerProposaldefaultJSONResponse](s, err), nil
	}
	by := s.principal(ctx).Login
	st, err := s.opts.TurnOn.RunnerProposal(ctx, r.MachineId)
	if err == nil {
		share := p.SharePct
		st.Kept = &share
		err = s.opts.TurnOn.SetRunnerProposal(ctx, r.MachineId, by, st)
	}
	if err == nil {
		p, _, err = s.runnerProposal(ctx, r.MachineId)
	}
	if err != nil {
		return fail[gen.KeepMachineRunnerProposaldefaultJSONResponse](s, err), nil
	}
	return gen.KeepMachineRunnerProposal200JSONResponse(proposalToAPI(p)), nil
}

// MakeMachineRunnerProposal implements POST /api/v1/machines/{machineId}/runner-proposal/make (D821, D822). It adds
// the runners the counts ask for and removes the ones above a count (D823); a per-job line is a count of runners like any other (LOOK508).
func (s *server) MakeMachineRunnerProposal(ctx context.Context, r gen.MakeMachineRunnerProposalRequestObject) (gen.MakeMachineRunnerProposalResponseObject, error) {
	if s.proposalOff() || s.opts.Runners == nil {
		return gen.MakeMachineRunnerProposaldefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	bad := func(msg string) (gen.MakeMachineRunnerProposalResponseObject, error) {
		return gen.MakeMachineRunnerProposaldefaultJSONResponse{StatusCode: http.StatusBadRequest,
			Body: gen.ErrorEnvelope{Error: gen.ErrorBody{Code: CodeBadRequest, Message: msg}}}, nil
	}
	if r.Body == nil {
		return bad("the request is not valid")
	}
	p, _, err := s.runnerProposal(ctx, r.MachineId)
	if err != nil {
		return fail[gen.MakeMachineRunnerProposaldefaultJSONResponse](s, err), nil
	}
	wanted := make(map[string]runners.LineCount, len(r.Body.Lines))
	for id, c := range r.Body.Lines {
		lc := runners.LineCount{Count: c.Count, Size: string(c.Size)}
		if c.Cap != nil {
			lc.Cap = string(*c.Cap)
		}
		lc.Enabled, lc.MaxAtOnce = c.Enabled, c.MaxAtOnce
		wanted[id] = lc
	}
	changes, err := runners.ProposalChanges(p, wanted)
	if pe, ok := runners.IsProposalError(err); ok {
		return bad(pe.Msg)
	}
	if err != nil {
		return fail[gen.MakeMachineRunnerProposaldefaultJSONResponse](s, err), nil
	}
	by := s.principal(ctx).Login
	st, err := s.opts.TurnOn.RunnerProposal(ctx, r.MachineId)
	if err != nil {
		return fail[gen.MakeMachineRunnerProposaldefaultJSONResponse](s, err), nil
	}
	if st.Sizes == nil {
		st.Sizes = map[string]string{}
	}
	for _, c := range changes {
		if l, ok := runners.LineKind(c.ID); ok && l == "persistent" {
			st.Sizes[c.ID] = c.Size
		}
		if c.Cap != "" {
			if st.Caps == nil {
				st.Caps = map[string]string{}
			}
			st.Caps[c.ID] = c.Cap
		} else {
			delete(st.Caps, c.ID)
		}
		if c.ID == runners.LineLinuxContainer {
			// LOOK511: the rule is On or Off and the most jobs at once (nil is Automatic); the old number is not written again.
			st.Linux, st.Containers = c.Linux, 0
			if err := s.opts.TurnOn.SetLinuxContainers(ctx, r.MachineId, c.Linux != nil && c.Linux.Enabled, by); err != nil {
				return fail[gen.MakeMachineRunnerProposaldefaultJSONResponse](s, err), nil
			}
			continue
		}
		os, kind, _ := runners.LineSystemKind(c.ID)
		if c.Remove > 0 {
			if err := s.removeRunners(ctx, r.MachineId, os, kind, c.Remove, by); err != nil {
				return fail[gen.MakeMachineRunnerProposaldefaultJSONResponse](s, err), nil
			}
		}
		if c.Add <= 0 {
			continue
		}
		plan, err := s.opts.Runners.PlanAdd(ctx, runners.AddRequest{OS: os, Kind: kind, MachineID: r.MachineId, Count: c.Add, Size: c.Size}, by)
		if err == nil {
			ids := make([]string, 0, len(plan.Steps))
			for _, step := range plan.Steps {
				ids = append(ids, step.ID)
			}
			_, err = s.opts.Runners.StartApply(ctx, plan.ID, ids, by)
		}
		if err != nil {
			return fail[gen.MakeMachineRunnerProposaldefaultJSONResponse](s, err), nil
		}
	}
	share := p.SharePct
	st.Approved, st.Kept = &share, nil
	if err := s.opts.TurnOn.SetRunnerProposal(ctx, r.MachineId, by, st); err != nil {
		return fail[gen.MakeMachineRunnerProposaldefaultJSONResponse](s, err), nil
	}
	out, _, err := s.runnerProposal(ctx, r.MachineId)
	if err != nil {
		return fail[gen.MakeMachineRunnerProposaldefaultJSONResponse](s, err), nil
	}
	return gen.MakeMachineRunnerProposal200JSONResponse(proposalToAPI(out)), nil
}
