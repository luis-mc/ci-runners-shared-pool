package api

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// GitUpdateService updates Git on a machine (CRSP937). *machines.Service implements it. It is separate from MachinesService so a
// machines service without it is answered 501, not a crash.
type GitUpdateService interface {
	UpdateGit(ctx context.Context, actor, id string) (machines.GitUpdateResult, error)
}

var _ GitUpdateService = (*machines.Service)(nil)

// UpdateMachineGit implements POST /api/v1/machines/{machineId}/git/update. A failed update is a 200 with ok false and the
// real reason, so the console shows it under the button; only an unknown machine is an error.
func (s *server) UpdateMachineGit(ctx context.Context, r gen.UpdateMachineGitRequestObject) (gen.UpdateMachineGitResponseObject, error) {
	if s.machinesOff() {
		return machinesUnavailable[gen.UpdateMachineGitdefaultJSONResponse](), nil
	}
	gs, ok := s.opts.Machines.(GitUpdateService)
	if !ok {
		return machinesUnavailable[gen.UpdateMachineGitdefaultJSONResponse](), nil
	}
	res, err := gs.UpdateGit(ctx, s.actor(ctx), r.MachineId)
	if err != nil {
		return fail[gen.UpdateMachineGitdefaultJSONResponse](s, err), nil
	}
	out := gen.UpdateGitResult{Ok: res.OK, Version: reason(res.Version), Reason: reason(res.Reason)}
	return gen.UpdateMachineGit200JSONResponse(out), nil
}
