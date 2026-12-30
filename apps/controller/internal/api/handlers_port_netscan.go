// Console port (LOOK432, port T6): the network scan of Add a machine (D701 to D704, D709, D801, D802, D810).
// The scan itself is internal/netscan; this file turns it into the contract's routes. Nothing here opens a socket.
// Unwired (no SetNetScan), every route answers 501 like the areas of Options that are nil.

package api

import (
	"context"
	"errors"
	"net/http"
	"sync"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/netscan"
)

var (
	netScanMu  sync.Mutex
	netScanSvc *netscan.Service
)

// SetNetScan sets the scan service the routes use. The controller's wiring passes DefaultNetScan or a service with its
// durable store and its pool (so a joined machine is told by its agent's guest checks); a test passes one over a fake
// network. Until it is set the routes answer 501, like every area that is not wired in Options.
func SetNetScan(s *netscan.Service) {
	netScanMu.Lock()
	netScanSvc = s
	netScanMu.Unlock()
}

// DefaultNetScan is the service for a controller on a real network: the permission is kept in memory, the controller's
// own network cards are the scan's vantage, and it asks TCP ports. It opens no socket until a scan is started.
func DefaultNetScan() *netscan.Service {
	return netscan.New(netscan.Config{
		Store: netscan.NewMemoryStore(),
		Vantage: netscan.LocalVantage{
			Prefixes: netscan.InterfacePrefixes,
			Net:      &netscan.TCP{HostKey: netscan.SSHHostKey},
		},
	})
}

func netScan() *netscan.Service {
	netScanMu.Lock()
	defer netScanMu.Unlock()
	return netScanSvc
}

// scanOff is the answer while no scan service is set.
func scanOff() gen.ErrorEnvelope { return notImplemented() }

func scanSetting(svc *netscan.Service) gen.NetworkScanSetting {
	out := gen.NetworkScanSetting{Enabled: svc.Enabled()}
	if svc.FirewallBlocked() {
		blocked := true
		out.FirewallBlocked = &blocked
	}
	return out
}

// GetNetworkScanSetting implements GET /api/v1/settings/network-scan.
func (s *server) GetNetworkScanSetting(_ context.Context, _ gen.GetNetworkScanSettingRequestObject) (gen.GetNetworkScanSettingResponseObject, error) {
	svc := netScan()
	if svc == nil {
		return gen.GetNetworkScanSettingdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: scanOff()}, nil
	}
	return gen.GetNetworkScanSetting200JSONResponse(scanSetting(svc)), nil
}

// PutNetworkScanSetting implements PUT /api/v1/settings/network-scan.
func (s *server) PutNetworkScanSetting(ctx context.Context, req gen.PutNetworkScanSettingRequestObject) (gen.PutNetworkScanSettingResponseObject, error) {
	svc := netScan()
	if svc == nil {
		return gen.PutNetworkScanSettingdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: scanOff()}, nil
	}
	if req.Body == nil {
		return gen.PutNetworkScanSettingdefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, "say whether scanning is allowed")}, nil
	}
	was := svc.Enabled()
	svc.SetEnabled(req.Body.Enabled)
	if was != req.Body.Enabled && s.opts.Audit != nil {
		word := "off"
		if req.Body.Enabled {
			word = "on"
		}
		_ = s.opts.Audit.Record(ctx, audit.ActorFrom(ctx), "network_scan.set", audit.Target{Type: "setting", ID: "network-scan"}, map[string]any{"summary": word})
	}
	return gen.PutNetworkScanSetting200JSONResponse(scanSetting(svc)), nil
}

// scanFail maps a netscan error to its status and code: 403 forbidden, 409 firewall, 422 bad_range or bad_address,
// 404 not_found or no_answer.
func scanFail(err error) (int, gen.ErrorEnvelope) {
	var re *netscan.RangeError
	switch {
	case errors.Is(err, netscan.ErrNotAllowed):
		return http.StatusForbidden, errBody(CodeForbidden, "Scanning the network is not allowed yet.")
	case errors.Is(err, netscan.ErrBlocked):
		return http.StatusConflict, errBody("firewall", "The Windows firewall blocked the scan.")
	case errors.As(err, &re):
		return http.StatusUnprocessableEntity, errBody(rangeCode(re), re.Message)
	case errors.Is(err, netscan.ErrNoAnswer):
		return http.StatusNotFound, errBody("no_answer", err.Error())
	case errors.Is(err, netscan.ErrNotFound):
		return http.StatusNotFound, errBody(CodeNotFound, "No such scan")
	}
	return http.StatusInternalServerError, errBody(CodeInternal, "the scan failed")
}

// rangeCode is bad_address for a typed address and bad_range for a typed range.
func rangeCode(re *netscan.RangeError) string {
	if re.Address {
		return "bad_address"
	}
	return "bad_range"
}

func toFound(f netscan.Found) gen.FoundMachine {
	out := gen.FoundMachine{
		Id: f.ID, Name: f.Name, Address: f.Address, Os: gen.OS(f.OS), Arch: gen.Arch(f.Arch), Join: gen.FoundJoin(f.Join),
		RemoteLogin: f.RemoteLogin,
	}
	if f.MachineID != "" {
		out.MachineId = &f.MachineID
	}
	if f.SSHPrint != "" {
		out.SshPrint = &f.SSHPrint
	}
	if f.Proxmox != netscan.ProxmoxNone {
		k := gen.ProxmoxKind(f.Proxmox) // host, container and vm are the contract's spellings
		out.Proxmox = &k
	}
	if f.ProxmoxHint != "" {
		out.ProxmoxSetting = &f.ProxmoxHint
	}
	if f.Ruling != nil {
		sig := make([]gen.FoundRulingSignals, 0, len(f.Ruling.Signals))
		for _, x := range f.Ruling.Signals {
			sig = append(sig, gen.FoundRulingSignals(x))
		}
		out.RuledOut = &gen.FoundRuling{Class: gen.FoundRulingClass(f.Ruling.Class), Signals: sig}
	}
	return out
}

// fromFound reads the machine a page sends back to ignore it. Only what the ignore list keeps is read.
func fromFound(m gen.FoundMachine) netscan.Found {
	return netscan.Found{ID: m.Id, Name: m.Name, Address: m.Address, OS: string(m.Os), Arch: string(m.Arch), Join: netscan.Join(m.Join)}
}

func toScan(sc netscan.Scan) gen.NetworkScan {
	found := make([]gen.FoundMachine, 0, len(sc.Found))
	for _, f := range sc.Found {
		found = append(found, toFound(f))
	}
	out := gen.NetworkScan{
		Id: sc.ID, State: gen.NetworkScanState(sc.State), Network: sc.Network, Scanned: sc.Scanned, Total: sc.Total,
		Found: found, Skipped: sc.Skipped, Source: gen.NetworkScanSource{Kind: gen.NetworkScanSourceKind(sc.Source.Kind)},
	}
	if sc.Source.Name != "" {
		name := sc.Source.Name
		out.Source.Name = &name
	}
	return out
}

func foundList(list []netscan.Found) gen.FoundMachineList {
	items := make([]gen.FoundMachine, 0, len(list))
	for _, f := range list {
		items = append(items, toFound(f))
	}
	return gen.FoundMachineList{Items: items}
}

// StartNetworkScan implements POST /api/v1/network-scan.
func (s *server) StartNetworkScan(_ context.Context, req gen.StartNetworkScanRequestObject) (gen.StartNetworkScanResponseObject, error) {
	svc := netScan()
	if svc == nil {
		return gen.StartNetworkScandefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: scanOff()}, nil
	}
	var in netscan.StartRequest
	if req.Body != nil {
		if req.Body.Range != nil {
			in.Range = *req.Body.Range
		}
		in.Rescan = req.Body.Rescan != nil && *req.Body.Rescan
	}
	sc, err := svc.Start(in)
	if err != nil {
		status, body := scanFail(err)
		return gen.StartNetworkScandefaultJSONResponse{StatusCode: status, Body: body}, nil
	}
	return gen.StartNetworkScan202JSONResponse(toScan(sc)), nil
}

// GetNetworkScan implements GET /api/v1/network-scan/{scanId}.
func (s *server) GetNetworkScan(_ context.Context, req gen.GetNetworkScanRequestObject) (gen.GetNetworkScanResponseObject, error) {
	svc := netScan()
	if svc == nil {
		return gen.GetNetworkScandefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: scanOff()}, nil
	}
	sc, err := svc.Get(req.ScanId)
	if err != nil {
		status, body := scanFail(err)
		return gen.GetNetworkScandefaultJSONResponse{StatusCode: status, Body: body}, nil
	}
	return gen.GetNetworkScan200JSONResponse(toScan(sc)), nil
}

// StopNetworkScan implements DELETE /api/v1/network-scan/{scanId}.
func (s *server) StopNetworkScan(_ context.Context, req gen.StopNetworkScanRequestObject) (gen.StopNetworkScanResponseObject, error) {
	svc := netScan()
	if svc == nil {
		return gen.StopNetworkScandefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: scanOff()}, nil
	}
	if err := svc.Stop(req.ScanId); err != nil {
		status, body := scanFail(err)
		return gen.StopNetworkScandefaultJSONResponse{StatusCode: status, Body: body}, nil
	}
	return gen.StopNetworkScan204Response{}, nil
}

// ProbeNetworkAddress implements POST /api/v1/network-scan/probe.
func (s *server) ProbeNetworkAddress(ctx context.Context, req gen.ProbeNetworkAddressRequestObject) (gen.ProbeNetworkAddressResponseObject, error) {
	svc := netScan()
	if svc == nil {
		return gen.ProbeNetworkAddressdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: scanOff()}, nil
	}
	if req.Body == nil {
		return gen.ProbeNetworkAddressdefaultJSONResponse{StatusCode: http.StatusUnprocessableEntity, Body: errBody("bad_address", "Write the address like 192.168.1.40: four numbers with dots.")}, nil
	}
	f, err := svc.Probe(ctx, req.Body.Address)
	if err != nil {
		status, body := scanFail(err)
		return gen.ProbeNetworkAddressdefaultJSONResponse{StatusCode: status, Body: body}, nil
	}
	return gen.ProbeNetworkAddress200JSONResponse(toFound(f)), nil
}

// ListIgnoredFoundMachines implements GET /api/v1/network-scan/ignored.
func (s *server) ListIgnoredFoundMachines(_ context.Context, _ gen.ListIgnoredFoundMachinesRequestObject) (gen.ListIgnoredFoundMachinesResponseObject, error) {
	svc := netScan()
	if svc == nil {
		return gen.ListIgnoredFoundMachinesdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: scanOff()}, nil
	}
	return gen.ListIgnoredFoundMachines200JSONResponse(foundList(svc.Ignored())), nil
}

// IgnoreFoundMachine implements POST /api/v1/network-scan/ignored.
func (s *server) IgnoreFoundMachine(_ context.Context, req gen.IgnoreFoundMachineRequestObject) (gen.IgnoreFoundMachineResponseObject, error) {
	svc := netScan()
	if svc == nil {
		return gen.IgnoreFoundMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: scanOff()}, nil
	}
	if req.Body == nil || req.Body.Id == "" {
		return gen.IgnoreFoundMachinedefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, "say which found machine to ignore")}, nil
	}
	return gen.IgnoreFoundMachine200JSONResponse(foundList(svc.Ignore(fromFound(*req.Body)))), nil
}

// UnignoreFoundMachine implements DELETE /api/v1/network-scan/ignored/{foundId}.
func (s *server) UnignoreFoundMachine(_ context.Context, req gen.UnignoreFoundMachineRequestObject) (gen.UnignoreFoundMachineResponseObject, error) {
	svc := netScan()
	if svc == nil {
		return gen.UnignoreFoundMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: scanOff()}, nil
	}
	return gen.UnignoreFoundMachine200JSONResponse(foundList(svc.Unignore(req.FoundId))), nil
}
