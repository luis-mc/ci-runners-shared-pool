// Console port (LOOK431, port T5): join links, the no-sign-in join page, the join plan (D708, D780, D807),
// and the join_state and needs of a machine on the machines API. The file is T5's alone.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// portJoins is what the machines service offers the join routes (machines/portlinks.go).
type portJoins interface {
	JoinPlanFor(ctx context.Context, osName, arch string) (machines.JoinPlan, error)
	CreateJoinLink(ctx context.Context, actor, name, osName string) (machines.JoinLink, error)
	GetJoinLink(ctx context.Context, id string) (machines.JoinLink, error)
	JoinPage(ctx context.Context, code string) (machines.JoinPage, error)
}

func (s *server) portJoins() (portJoins, bool) {
	if s.machinesOff() {
		return nil, false
	}
	j, ok := s.opts.Machines.(portJoins)
	return j, ok
}

// GetJoinPlan implements GET /api/v1/join-plan.
func (s *server) GetJoinPlan(ctx context.Context, r gen.GetJoinPlanRequestObject) (gen.GetJoinPlanResponseObject, error) {
	j, ok := s.portJoins()
	if !ok {
		return machinesUnavailable[gen.GetJoinPlandefaultJSONResponse](), nil
	}
	osName, arch := "linux", ""
	if r.Params.Os != nil {
		osName = string(*r.Params.Os)
	}
	if r.Params.Arch != nil {
		arch = *r.Params.Arch
	}
	p, err := j.JoinPlanFor(ctx, osName, arch)
	if err != nil {
		return fail[gen.GetJoinPlandefaultJSONResponse](s, err), nil
	}
	out := gen.JoinPlan{Actions: p.Actions, RunnerTypes: p.RunnerTypes,
		Controller: gen.JoinController{Name: p.Controller.Name, Address: p.Controller.Address, Fingerprint: p.Controller.Fingerprint}}
	out.Installer.System, out.Installer.Arch, out.Installer.Version, out.Installer.File = p.System, p.Arch, p.Version, p.File
	return gen.GetJoinPlan200JSONResponse(out), nil
}

func joinLinkToAPI(l machines.JoinLink) gen.JoinLink {
	out := gen.JoinLink{Id: l.ID, Code: l.Code, Url: l.URL, Name: l.Name, Os: gen.OS(l.OS), ExpiresAt: l.ExpiresAt,
		Fingerprint: l.Fingerprint, State: gen.JoinLinkState(l.State), Progress: gen.JoinLinkProgress(l.Progress)}
	if l.MachineID != "" {
		out.MachineId = machinesPtr(l.MachineID)
	}
	return out
}

// CreateJoinLink implements POST /api/v1/join-links.
func (s *server) CreateJoinLink(ctx context.Context, r gen.CreateJoinLinkRequestObject) (gen.CreateJoinLinkResponseObject, error) {
	j, ok := s.portJoins()
	if !ok {
		return machinesUnavailable[gen.CreateJoinLinkdefaultJSONResponse](), nil
	}
	if r.Body == nil {
		return fail[gen.CreateJoinLinkdefaultJSONResponse](s, machines.ErrInvalid), nil
	}
	l, err := j.CreateJoinLink(ctx, s.actor(ctx), r.Body.Name, string(r.Body.Os))
	if err != nil {
		return fail[gen.CreateJoinLinkdefaultJSONResponse](s, err), nil
	}
	return gen.CreateJoinLink201JSONResponse(joinLinkToAPI(l)), nil
}

// GetJoinLink implements GET /api/v1/join-links/{joinLinkId}.
func (s *server) GetJoinLink(ctx context.Context, r gen.GetJoinLinkRequestObject) (gen.GetJoinLinkResponseObject, error) {
	j, ok := s.portJoins()
	if !ok {
		return machinesUnavailable[gen.GetJoinLinkdefaultJSONResponse](), nil
	}
	l, err := j.GetJoinLink(ctx, r.JoinLinkId)
	if err != nil {
		return fail[gen.GetJoinLinkdefaultJSONResponse](s, err), nil
	}
	return gen.GetJoinLink200JSONResponse(joinLinkToAPI(l)), nil
}

// GetJoinPage implements GET /api/v1/join-pages/{code} (public).
func (s *server) GetJoinPage(ctx context.Context, r gen.GetJoinPageRequestObject) (gen.GetJoinPageResponseObject, error) {
	j, ok := s.portJoins()
	if !ok {
		return machinesUnavailable[gen.GetJoinPagedefaultJSONResponse](), nil
	}
	p, err := j.JoinPage(ctx, r.Code)
	if err != nil {
		return fail[gen.GetJoinPagedefaultJSONResponse](s, err), nil
	}
	out := gen.JoinPage{Name: p.Name, Controller: p.Controller, Fingerprint: p.Fingerprint, Expired: p.Expired, Installers: []gen.JoinPageInstaller{}}
	for _, in := range p.Installers {
		out.Installers = append(out.Installers, gen.JoinPageInstaller{Os: gen.OS(in.OS), Arch: gen.Arch(in.Arch), System: in.System, File: in.File, Size: in.Size})
	}
	return gen.GetJoinPage200JSONResponse(out), nil
}

// joinStateToAPI sets join_state and needs of a machine from its View (D807).
func joinStateToAPI(v machines.View, out *gen.Machine) {
	st := v.Join.State
	if st == "" {
		st = machines.JoinReady
	}
	out.JoinState = machinesPtr(gen.MachineJoinState(st))
	needs := make([]gen.MachineNeed, 0, len(v.Join.Needs))
	for _, n := range v.Join.Needs {
		g := gen.MachineNeed{Kind: gen.MachineNeedKind(n.Kind), Action: gen.MachineNeedAction(n.Action), Text: n.Text}
		if n.SetupID != "" {
			g.SetupId = machinesPtr(n.SetupID)
		}
		if n.CheckID != "" {
			g.CheckId = machinesPtr(n.CheckID)
		}
		needs = append(needs, g)
	}
	out.Needs = &needs
}

// joinRefusal maps a join refusal with a reason, such as root_password_refused (LOOK421 N12), to its envelope.
func joinRefusal(err error) (int, gen.ErrorEnvelope, bool) {
	reason, msg, ok := machines.RefusalReason(err)
	if !ok {
		return 0, gen.ErrorEnvelope{}, false
	}
	return http.StatusForbidden, gen.ErrorEnvelope{Error: gen.ErrorBody{Code: reason, Message: msg}}, true
}
