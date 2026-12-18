// Console port contract (LOOK468; owner D821, D822): the runner proposal of a machine. crsp SUGGESTS the runners per
// machine; the person changes counts and sizes and approves, and nothing is made before. The lines and the suggestion
// math are runners.BuildProposal; this file reads the machine and the runners that exist, and acts on a make.
// Nil Options.TurnOn or machines off answers 501.

package api

import (
	"context"
	"net/http"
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
			out = append(out, runners.ProposalMade{OS: v.OS, Kind: v.Kind, Size: runners.ProposalSizeName(v.SizeClass)})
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
	return runners.BuildProposal(pm, made, st, !set || on), pm, nil
}

func proposalToAPI(p runners.Proposal) gen.RunnerProposal {
	out := gen.RunnerProposal{MachineId: p.MachineID, MachineName: p.MachineName, SharePct: p.SharePct,
		State: gen.RunnerProposalState("pending"), Lines: make([]gen.RunnerProposalLine, 0, len(p.Lines))}
	out.Budget.Cpus, out.Budget.MemoryGb = p.CPUs, p.MemoryGB
	if p.Approved {
		out.State = gen.RunnerProposalState("approved")
	}
	count := func(c runners.LineCount) gen.RunnerProposalCount {
		return gen.RunnerProposalCount{Count: c.Count, Size: gen.RunnerProposalSize(c.Size)}
	}
	for _, l := range p.Lines {
		gl := gen.RunnerProposalLine{Id: gen.RunnerProposalLineId(l.ID), System: gen.OS(l.System), Kind: gen.RunnerProposalLineKind(l.Kind),
			How: l.How, Available: l.Available, Why: l.Why, Max: l.Max, UpTo: l.UpTo, Suggested: count(l.Suggested), Made: count(l.Made)}
		if l.Fix != nil {
			gl.Fix = &gen.RunnerProposalFix{Label: l.Fix.Label, To: l.Fix.To}
		}
		out.Lines = append(out.Lines, gl)
	}
	if p.Difference != nil {
		out.Difference = &gen.RunnerProposalDifference{Text: p.Difference.Text, Ids: p.Difference.IDs}
	}
	return out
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
// the runners the counts ask for; a count below what is made on a runner line is refused, never removed here.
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
		wanted[id] = runners.LineCount{Count: c.Count, Size: string(c.Size)}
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
		st.Sizes[c.ID] = c.Size
		if c.ID == runners.LineLinuxContainer {
			st.Containers = c.Count
			if err := s.opts.TurnOn.SetLinuxContainers(ctx, r.MachineId, c.Count > 0, by); err != nil {
				return fail[gen.MakeMachineRunnerProposaldefaultJSONResponse](s, err), nil
			}
			continue
		}
		if c.Add <= 0 {
			continue
		}
		os, kind, _ := runners.LineSystemKind(c.ID)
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
