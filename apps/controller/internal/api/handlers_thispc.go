package api

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// ThisPCService is the controller's own PC in the pool (CRSP496). The machines
// service has it; a test fake without it answers 501.
type ThisPCService interface {
	ThisPC(ctx context.Context) (machines.ThisPC, error)
	AddThisPC(ctx context.Context, actor string) (machines.ThisPC, error)
}

func (s *server) thisPC() ThisPCService {
	if s.machinesOff() {
		return nil
	}
	t, _ := s.opts.Machines.(ThisPCService)
	return t
}

func thisPCToAPI(t machines.ThisPC) gen.ThisPc {
	out := gen.ThisPc{InPool: t.InPool, CanAdd: t.CanAdd, Adding: t.Adding}
	if t.MachineID != "" {
		out.MachineId = &t.MachineID
	}
	if t.Reason != "" {
		out.Reason = &t.Reason
	}
	return out
}

// GetThisPc implements GET /api/v1/this-pc (CRSP496).
func (s *server) GetThisPc(ctx context.Context, _ gen.GetThisPcRequestObject) (gen.GetThisPcResponseObject, error) {
	t := s.thisPC()
	if t == nil {
		return machinesUnavailable[gen.GetThisPcdefaultJSONResponse](), nil
	}
	st, err := t.ThisPC(ctx)
	if err != nil {
		return fail[gen.GetThisPcdefaultJSONResponse](s, err), nil
	}
	return gen.GetThisPc200JSONResponse(thisPCToAPI(st)), nil
}

// AddThisPc implements POST /api/v1/this-pc (CRSP496): the built-in agent joins
// on its next try. It never installs, downloads or asks for a code.
func (s *server) AddThisPc(ctx context.Context, _ gen.AddThisPcRequestObject) (gen.AddThisPcResponseObject, error) {
	t := s.thisPC()
	if t == nil {
		return machinesUnavailable[gen.AddThisPcdefaultJSONResponse](), nil
	}
	st, err := t.AddThisPC(ctx, s.actor(ctx))
	if err != nil {
		return fail[gen.AddThisPcdefaultJSONResponse](s, err), nil
	}
	return gen.AddThisPc202JSONResponse(thisPCToAPI(st)), nil
}
