package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// RunnerAppService updates the runner app of the persistent runners of one machine (CRSP848). *runners.Service implements it. It
// is separate from RunnersService so a runners service without the update is answered 501, not a crash.
type RunnerAppService interface {
	UpdateMachineRunners(ctx context.Context, machineID, actor string) ([]runners.UpdateResult, error)
}

var _ RunnerAppService = (*runners.Service)(nil)

// UpdateMachineRunnerApp implements POST /api/v1/machines/{machineId}/runner-app/update.
func (s *server) UpdateMachineRunnerApp(ctx context.Context, r gen.UpdateMachineRunnerAppRequestObject) (gen.UpdateMachineRunnerAppResponseObject, error) {
	rs, ok := s.opts.Runners.(RunnerAppService)
	if !ok || s.opts.Runners == nil {
		return gen.UpdateMachineRunnerAppdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	res, err := rs.UpdateMachineRunners(ctx, r.MachineId, actorFrom(ctx))
	if err != nil {
		code, body := runnerFail(err)
		return gen.UpdateMachineRunnerAppdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.UpdateMachineRunnerApp200JSONResponse(runnerAppResult(res)), nil
}

// runnerAppResult maps the per-runner results to the wire shape.
func runnerAppResult(list []runners.UpdateResult) gen.UpdateRunnerAppResult {
	out := gen.UpdateRunnerAppResult{Results: []struct {
		From   *string `json:"from,omitempty"`
		Reason *string `json:"reason,omitempty"`

		// Runner The runner name.
		Runner string  `json:"runner"`
		Status string  `json:"status"`
		To     *string `json:"to,omitempty"`
	}{}}
	for _, u := range list {
		out.Results = append(out.Results, struct {
			From   *string `json:"from,omitempty"`
			Reason *string `json:"reason,omitempty"`

			// Runner The runner name.
			Runner string  `json:"runner"`
			Status string  `json:"status"`
			To     *string `json:"to,omitempty"`
		}{From: reason(u.From), Reason: reason(u.Reason), Runner: u.Name, Status: u.Status, To: reason(u.To)})
	}
	return out
}
