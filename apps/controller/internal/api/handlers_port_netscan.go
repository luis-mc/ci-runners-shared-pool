// Console port contract (LOOK438, port T6): the network scan of Add a machine (D701 to D704, D709, D801).
// Each operation answers 501 until port task T6 builds it in this file; the file is T6's alone.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// GetNetworkScanSetting implements GET /api/v1/settings/network-scan. Not built yet (T6).
func (s *server) GetNetworkScanSetting(_ context.Context, _ gen.GetNetworkScanSettingRequestObject) (gen.GetNetworkScanSettingResponseObject, error) {
	return gen.GetNetworkScanSettingdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// PutNetworkScanSetting implements PUT /api/v1/settings/network-scan. Not built yet (T6).
func (s *server) PutNetworkScanSetting(_ context.Context, _ gen.PutNetworkScanSettingRequestObject) (gen.PutNetworkScanSettingResponseObject, error) {
	return gen.PutNetworkScanSettingdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// StartNetworkScan implements POST /api/v1/network-scan. Not built yet (T6).
func (s *server) StartNetworkScan(_ context.Context, _ gen.StartNetworkScanRequestObject) (gen.StartNetworkScanResponseObject, error) {
	return gen.StartNetworkScandefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// GetNetworkScan implements GET /api/v1/network-scan/{scanId}. Not built yet (T6).
func (s *server) GetNetworkScan(_ context.Context, _ gen.GetNetworkScanRequestObject) (gen.GetNetworkScanResponseObject, error) {
	return gen.GetNetworkScandefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// StopNetworkScan implements DELETE /api/v1/network-scan/{scanId}. Not built yet (T6).
func (s *server) StopNetworkScan(_ context.Context, _ gen.StopNetworkScanRequestObject) (gen.StopNetworkScanResponseObject, error) {
	return gen.StopNetworkScandefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// ProbeNetworkAddress implements POST /api/v1/network-scan/probe. Not built yet (T6).
func (s *server) ProbeNetworkAddress(_ context.Context, _ gen.ProbeNetworkAddressRequestObject) (gen.ProbeNetworkAddressResponseObject, error) {
	return gen.ProbeNetworkAddressdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// ListIgnoredFoundMachines implements GET /api/v1/network-scan/ignored. Not built yet (T6).
func (s *server) ListIgnoredFoundMachines(_ context.Context, _ gen.ListIgnoredFoundMachinesRequestObject) (gen.ListIgnoredFoundMachinesResponseObject, error) {
	return gen.ListIgnoredFoundMachinesdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// IgnoreFoundMachine implements POST /api/v1/network-scan/ignored. Not built yet (T6).
func (s *server) IgnoreFoundMachine(_ context.Context, _ gen.IgnoreFoundMachineRequestObject) (gen.IgnoreFoundMachineResponseObject, error) {
	return gen.IgnoreFoundMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// UnignoreFoundMachine implements DELETE /api/v1/network-scan/ignored/{foundId}. Not built yet (T6).
func (s *server) UnignoreFoundMachine(_ context.Context, _ gen.UnignoreFoundMachineRequestObject) (gen.UnignoreFoundMachineResponseObject, error) {
	return gen.UnignoreFoundMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
