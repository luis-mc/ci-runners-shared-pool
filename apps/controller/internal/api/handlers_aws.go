package api

// The AWS machine series contract step (CRSP880): the connection routes and the
// cloud machine routes answer 501 until CRSP881 (backend) and CRSP883 (cloud
// machine) replace each handler here.

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// GetAwsConnection implements GET /api/v1/aws/connection; not built yet.
func (s *server) GetAwsConnection(_ context.Context, _ gen.GetAwsConnectionRequestObject) (gen.GetAwsConnectionResponseObject, error) {
	return gen.GetAwsConnectiondefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// ConnectAws implements POST /api/v1/aws/connection; not built yet.
func (s *server) ConnectAws(_ context.Context, _ gen.ConnectAwsRequestObject) (gen.ConnectAwsResponseObject, error) {
	return gen.ConnectAwsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// DisconnectAws implements DELETE /api/v1/aws/connection; not built yet.
func (s *server) DisconnectAws(_ context.Context, _ gen.DisconnectAwsRequestObject) (gen.DisconnectAwsResponseObject, error) {
	return gen.DisconnectAwsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// StartCloudMachine implements POST /api/v1/machines/{machineId}/start; not built yet.
func (s *server) StartCloudMachine(_ context.Context, _ gen.StartCloudMachineRequestObject) (gen.StartCloudMachineResponseObject, error) {
	return gen.StartCloudMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// TerminateCloudMachine implements POST /api/v1/machines/{machineId}/terminate; not built yet.
func (s *server) TerminateCloudMachine(_ context.Context, _ gen.TerminateCloudMachineRequestObject) (gen.TerminateCloudMachineResponseObject, error) {
	return gen.TerminateCloudMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
