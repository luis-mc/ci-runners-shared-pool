// Console port (LOOK431, port T5): Get ready and Check of a joined machine (D706, D707, D801).
// The file is T5's alone.

package api

import (
	"context"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/depsetup"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/vmcheck"
)

// portSetups is Get ready (depsetup/getready.go).
type portSetups interface {
	CreateSetup(ctx context.Context, in depsetup.SetupCreate) (depsetup.MachineSetup, error)
	GetSetup(ctx context.Context, id string) (depsetup.MachineSetup, error)
	ActOnSetup(ctx context.Context, actor, id, action string) (depsetup.MachineSetup, error)
}

// portChecks is the Check of a machine (machines/portjoin.go).
type portChecks interface {
	StartJoinCheck(ctx context.Context, machineID string) (vmcheck.MachineCheck, error)
	JoinCheck(id string) (vmcheck.MachineCheck, error)
	RetryJoinCheck(id string) (vmcheck.MachineCheck, error)
}

func (s *server) portSetups() (portSetups, bool) {
	if s.opts.Deps == nil {
		return nil, false
	}
	p, ok := s.opts.Deps.(portSetups)
	return p, ok
}

func (s *server) portChecks() (portChecks, bool) {
	if s.machinesOff() {
		return nil, false
	}
	p, ok := s.opts.Machines.(portChecks)
	return p, ok
}

func setupToAPI(m depsetup.MachineSetup) gen.MachineSetup {
	out := gen.MachineSetup{Id: m.ID, MachineName: m.MachineName, Phase: gen.MachineSetupPhase(m.Phase), Items: []gen.MachineSetupItem{},
		ElapsedS: machinesPtr(m.ElapsedS)}
	if m.MachineID != "" {
		out.MachineId = machinesPtr(m.MachineID)
	}
	if len(m.Output) > 0 {
		out.Output = machinesPtr(append([]string{}, m.Output...))
	}
	if m.BytesTotal > 0 {
		out.Bytes = &struct {
			Done  int64 `json:"done"`
			Total int64 `json:"total"`
		}{Done: m.BytesDone, Total: m.BytesTotal}
	}
	for _, it := range m.Items {
		g := gen.MachineSetupItem{Id: it.ID, Name: it.Name, State: gen.MachineSetupItemState(it.State)}
		if it.From != "" {
			g.From = machinesPtr(it.From)
		}
		if it.Version != "" {
			g.Version = machinesPtr(it.Version)
		}
		if len(it.Steps) > 0 {
			steps := make([]gen.MachineSetupStep, 0, len(it.Steps))
			for _, st := range it.Steps {
				x := gen.MachineSetupStep{Name: st.Name, State: gen.SetupStepState(st.State)}
				if st.Seconds > 0 {
					x.Seconds = machinesPtr(st.Seconds)
				}
				if st.Detail != "" {
					x.Detail = machinesPtr(st.Detail)
				}
				steps = append(steps, x)
			}
			g.Steps = &steps
		}
		if f := it.Failure; f != nil {
			g.Failure = &gen.MachineSetupFailure{Step: f.Step, Reason: f.Reason}
			if f.Setting {
				g.Failure.Setting = machinesPtr(true)
			}
		}
		out.Items = append(out.Items, g)
	}
	return out
}

// CreateMachineSetup implements POST /api/v1/machine-setups.
func (s *server) CreateMachineSetup(ctx context.Context, r gen.CreateMachineSetupRequestObject) (gen.CreateMachineSetupResponseObject, error) {
	p, ok := s.portSetups()
	if !ok {
		return machinesUnavailable[gen.CreateMachineSetupdefaultJSONResponse](), nil
	}
	if r.Body == nil {
		return fail[gen.CreateMachineSetupdefaultJSONResponse](s, machines.ErrInvalid), nil
	}
	b := r.Body
	in := depsetup.SetupCreate{Name: b.Name, OS: string(b.Os), Containers: b.Containers, InstallDocker: b.InstallDocker}
	if b.MachineId != nil {
		in.MachineID = *b.MachineId
	}
	if b.Proxmox != nil {
		in.Proxmox = string(*b.Proxmox)
	}
	m, err := p.CreateSetup(ctx, in)
	if err != nil {
		return fail[gen.CreateMachineSetupdefaultJSONResponse](s, err), nil
	}
	return gen.CreateMachineSetup201JSONResponse(setupToAPI(m)), nil
}

// GetMachineSetup implements GET /api/v1/machine-setups/{setupId}.
func (s *server) GetMachineSetup(ctx context.Context, r gen.GetMachineSetupRequestObject) (gen.GetMachineSetupResponseObject, error) {
	p, ok := s.portSetups()
	if !ok {
		return machinesUnavailable[gen.GetMachineSetupdefaultJSONResponse](), nil
	}
	m, err := p.GetSetup(ctx, r.SetupId)
	if err != nil {
		return fail[gen.GetMachineSetupdefaultJSONResponse](s, err), nil
	}
	return gen.GetMachineSetup200JSONResponse(setupToAPI(m)), nil
}

// ActOnMachineSetup implements POST /api/v1/machine-setups/{setupId}/{setupAction}.
func (s *server) ActOnMachineSetup(ctx context.Context, r gen.ActOnMachineSetupRequestObject) (gen.ActOnMachineSetupResponseObject, error) {
	p, ok := s.portSetups()
	if !ok {
		return machinesUnavailable[gen.ActOnMachineSetupdefaultJSONResponse](), nil
	}
	if !r.SetupAction.Valid() {
		return fail[gen.ActOnMachineSetupdefaultJSONResponse](s, fmt.Errorf("%w: the action must be install, restart_now, later, skip or retry", machines.ErrInvalid)), nil
	}
	m, err := p.ActOnSetup(ctx, s.actor(ctx), r.SetupId, string(r.SetupAction))
	if err != nil {
		return fail[gen.ActOnMachineSetupdefaultJSONResponse](s, err), nil
	}
	return gen.ActOnMachineSetup200JSONResponse(setupToAPI(m)), nil
}

func machineCheckToAPI(c vmcheck.MachineCheck) gen.MachineCheck {
	out := gen.MachineCheck{Id: c.ID, State: gen.MachineCheckState(c.State), Rows: []gen.MachineCheckRow{}}
	out.Job.Repo, out.Job.Workflow, out.Job.To = c.Job.Repo, c.Job.Workflow, c.Job.To
	if c.MachineID != "" {
		out.MachineId = machinesPtr(c.MachineID)
	}
	if c.Problem != "" {
		out.Problem = machinesPtr(c.Problem)
	}
	for _, row := range c.Rows {
		g := gen.MachineCheckRow{Name: row.Name, Status: gen.MachineCheckRowStatus(row.Status)}
		if row.Detail != "" {
			g.Detail = machinesPtr(row.Detail)
		}
		out.Rows = append(out.Rows, g)
	}
	return out
}

// CreateMachineCheck implements POST /api/v1/machine-checks.
func (s *server) CreateMachineCheck(ctx context.Context, r gen.CreateMachineCheckRequestObject) (gen.CreateMachineCheckResponseObject, error) {
	p, ok := s.portChecks()
	if !ok {
		return machinesUnavailable[gen.CreateMachineCheckdefaultJSONResponse](), nil
	}
	if r.Body == nil {
		return fail[gen.CreateMachineCheckdefaultJSONResponse](s, machines.ErrInvalid), nil
	}
	id := ""
	if r.Body.MachineId != nil {
		id = *r.Body.MachineId
	} else {
		vs, err := s.opts.Machines.List(ctx)
		if err != nil {
			return fail[gen.CreateMachineCheckdefaultJSONResponse](s, err), nil
		}
		for _, v := range vs {
			if strings.EqualFold(v.Machine.Name, strings.TrimSpace(r.Body.Name)) {
				id = v.Machine.ID
				break
			}
		}
		if id == "" {
			return fail[gen.CreateMachineCheckdefaultJSONResponse](s, fmt.Errorf("%w: %s has not joined the pool yet", machines.ErrNotFound, r.Body.Name)), nil
		}
	}
	c, err := p.StartJoinCheck(ctx, id)
	if err != nil {
		return fail[gen.CreateMachineCheckdefaultJSONResponse](s, err), nil
	}
	return gen.CreateMachineCheck201JSONResponse(machineCheckToAPI(c)), nil
}

// GetMachineCheck implements GET /api/v1/machine-checks/{checkId}.
func (s *server) GetMachineCheck(_ context.Context, r gen.GetMachineCheckRequestObject) (gen.GetMachineCheckResponseObject, error) {
	p, ok := s.portChecks()
	if !ok {
		return machinesUnavailable[gen.GetMachineCheckdefaultJSONResponse](), nil
	}
	c, err := p.JoinCheck(r.CheckId)
	if err != nil {
		return fail[gen.GetMachineCheckdefaultJSONResponse](s, err), nil
	}
	return gen.GetMachineCheck200JSONResponse(machineCheckToAPI(c)), nil
}

// RetryMachineCheck implements POST /api/v1/machine-checks/{checkId}/retry.
func (s *server) RetryMachineCheck(_ context.Context, r gen.RetryMachineCheckRequestObject) (gen.RetryMachineCheckResponseObject, error) {
	p, ok := s.portChecks()
	if !ok {
		return machinesUnavailable[gen.RetryMachineCheckdefaultJSONResponse](), nil
	}
	c, err := p.RetryJoinCheck(r.CheckId)
	if err != nil {
		return fail[gen.RetryMachineCheckdefaultJSONResponse](s, err), nil
	}
	return gen.RetryMachineCheck200JSONResponse(machineCheckToAPI(c)), nil
}
