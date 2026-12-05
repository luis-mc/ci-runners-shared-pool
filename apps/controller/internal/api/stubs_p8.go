// Port round 1 (LOOK146 plan), task P8: machine list fields and machine actions.
// P8 replaces this file.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// ExtendMachineDrain is not built yet. P8 replaces this file.
func (s *server) ExtendMachineDrain(_ context.Context, _ gen.ExtendMachineDrainRequestObject) (gen.ExtendMachineDrainResponseObject, error) {
	return gen.ExtendMachineDraindefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// ReachMachine is not built yet. P8 replaces this file.
func (s *server) ReachMachine(_ context.Context, _ gen.ReachMachineRequestObject) (gen.ReachMachineResponseObject, error) {
	return gen.ReachMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
