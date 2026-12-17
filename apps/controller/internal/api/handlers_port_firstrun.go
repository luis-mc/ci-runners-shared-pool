// Console port (LOOK431, port T5): the first run consents and the end of Add machines (D802, D804, D807).
// The file is T5's alone.

package api

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// portFirstRun is what the machines service offers the first run (machines/portconsent.go).
type portFirstRun interface {
	SetupConsents(ctx context.Context) (machines.Consents, error)
	PutSetupConsents(ctx context.Context, actor string, useThisPC, scanNetwork *bool) (machines.Consents, error)
	FinishSetupMachines(ctx context.Context, actor string) error
}

func (s *server) portFirstRun() (portFirstRun, bool) {
	if s.machinesOff() {
		return nil, false
	}
	p, ok := s.opts.Machines.(portFirstRun)
	return p, ok
}

func consentsToAPI(c machines.Consents) gen.SetupConsents {
	return gen.SetupConsents{UseThisPc: c.UseThisPC, ScanNetwork: c.ScanNetwork, ThisPcJoined: c.ThisPCJoined}
}

// GetSetupConsents implements GET /api/v1/setup/consents.
func (s *server) GetSetupConsents(ctx context.Context, _ gen.GetSetupConsentsRequestObject) (gen.GetSetupConsentsResponseObject, error) {
	p, ok := s.portFirstRun()
	if !ok {
		return machinesUnavailable[gen.GetSetupConsentsdefaultJSONResponse](), nil
	}
	c, err := p.SetupConsents(ctx)
	if err != nil {
		return fail[gen.GetSetupConsentsdefaultJSONResponse](s, err), nil
	}
	return gen.GetSetupConsents200JSONResponse(consentsToAPI(c)), nil
}

// PutSetupConsents implements PUT /api/v1/setup/consents.
func (s *server) PutSetupConsents(ctx context.Context, r gen.PutSetupConsentsRequestObject) (gen.PutSetupConsentsResponseObject, error) {
	p, ok := s.portFirstRun()
	if !ok {
		return machinesUnavailable[gen.PutSetupConsentsdefaultJSONResponse](), nil
	}
	if r.Body == nil {
		return fail[gen.PutSetupConsentsdefaultJSONResponse](s, machines.ErrInvalid), nil
	}
	c, err := p.PutSetupConsents(ctx, s.actor(ctx), r.Body.UseThisPc, r.Body.ScanNetwork)
	if err != nil {
		return fail[gen.PutSetupConsentsdefaultJSONResponse](s, err), nil
	}
	return gen.PutSetupConsents200JSONResponse(consentsToAPI(c)), nil
}

// FinishSetupMachines implements POST /api/v1/setup/machines-done.
func (s *server) FinishSetupMachines(ctx context.Context, _ gen.FinishSetupMachinesRequestObject) (gen.FinishSetupMachinesResponseObject, error) {
	p, ok := s.portFirstRun()
	if !ok {
		return machinesUnavailable[gen.FinishSetupMachinesdefaultJSONResponse](), nil
	}
	if err := p.FinishSetupMachines(ctx, s.actor(ctx)); err != nil {
		return fail[gen.FinishSetupMachinesdefaultJSONResponse](s, err), nil
	}
	return gen.FinishSetupMachines204Response{}, nil
}
