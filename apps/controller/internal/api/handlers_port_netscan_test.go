package api

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/netscan"
)

// scanNet is a fake network: it answers from a table and opens no socket. A test of the scan routes never scans.
type scanNet struct {
	mu        sync.Mutex
	hosts     map[string]netscan.Host
	preflight error
}

func (n *scanNet) Preflight(context.Context) error { return n.preflight }
func (n *scanNet) Probe(_ context.Context, a netip.Addr) (netscan.Host, bool) {
	n.mu.Lock()
	defer n.mu.Unlock()
	h, ok := n.hosts[a.String()]
	return h, ok
}

type scanVantage struct{ net *scanNet }

func (v scanVantage) Default() (netscan.Range, bool) {
	return netscan.Range{Prefix: netip.MustParsePrefix("192.168.1.0/24")}, true
}
func (v scanVantage) Pick(r netscan.Range) (netscan.Source, netscan.Network) {
	if netip.MustParsePrefix("192.168.1.0/24").Overlaps(r.Prefix) {
		return netscan.Source{Kind: "controller"}, v.net
	}
	return netscan.Source{Kind: "none"}, nil
}

func scanWorld() *scanNet {
	return &scanNet{hosts: map[string]netscan.Host{
		"192.168.1.5":  {Name: "pve", Open: map[int]bool{22: true, 8006: true}, OS: "linux", HostKey: "SHA256:pve"},
		"192.168.1.60": {Name: "docker-lxc", MAC: "BC:24:11:AA:BB:CC", Open: map[int]bool{22: true}, OS: "linux"},
		"192.168.1.33": {Name: "Mac mini (new)", Open: map[int]bool{5900: true}, OS: "macos"},
		"192.168.1.99": {Name: "printer", Answered: true, Open: map[int]bool{}},
	}}
}

// useScanWorld installs a service over the fake network for one test and puts the default back after it.
func useScanWorld(t *testing.T, n *scanNet) *netscan.Service {
	t.Helper()
	svc := netscan.New(netscan.Config{Store: netscan.NewMemoryStore(), Vantage: scanVantage{n}, Workers: 8})
	SetNetScan(svc)
	t.Cleanup(func() { SetNetScan(nil) })
	return svc
}

func scanCall(t *testing.T, method, path string, body any) *httptest.ResponseRecorder {
	t.Helper()
	var rd *bytes.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		rd = bytes.NewReader(b)
	} else {
		rd = bytes.NewReader(nil)
	}
	req := httptest.NewRequestWithContext(context.Background(), method, path, rd)
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	newMux(fakeDB{}).ServeHTTP(rec, req)
	return rec
}

func decodeScan[T any](t *testing.T, rec *httptest.ResponseRecorder, want int) T {
	t.Helper()
	var v T
	if rec.Code != want {
		t.Fatalf("status %d, want %d: %s", rec.Code, want, rec.Body.String())
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &v); err != nil {
		t.Fatalf("body %q: %v", rec.Body.String(), err)
	}
	return v
}

func wantScanError(t *testing.T, rec *httptest.ResponseRecorder, status int, code, words string) {
	t.Helper()
	env := decodeScan[ErrorEnvelope](t, rec, status)
	if env.Error.Code != code || !strings.Contains(env.Error.Message, words) {
		t.Fatalf("error %+v, want %s containing %q", env.Error, code, words)
	}
}

// TestPortNetscanContract keeps the T0 check: every route is in the contract with its method, path and role, and
// authz.go gives it the same role. (T0's test also asked for 501; T6 answers for real, so that part is gone.)
func TestPortNetscanContract(t *testing.T) {
	byID := map[string]contractOp{}
	for _, op := range loadContractOps(t) {
		byID[op.ID] = op
	}
	for _, want := range []portStub{
		{"getNetworkScanSetting", "GET", "/api/v1/settings/network-scan", "user"},
		{"putNetworkScanSetting", "PUT", "/api/v1/settings/network-scan", "admin"},
		{"startNetworkScan", "POST", "/api/v1/network-scan", "admin"},
		{"getNetworkScan", "GET", "/api/v1/network-scan/{scanId}", "user"},
		{"stopNetworkScan", "DELETE", "/api/v1/network-scan/{scanId}", "admin"},
		{"probeNetworkAddress", "POST", "/api/v1/network-scan/probe", "admin"},
		{"listIgnoredFoundMachines", "GET", "/api/v1/network-scan/ignored", "user"},
		{"ignoreFoundMachine", "POST", "/api/v1/network-scan/ignored", "admin"},
		{"unignoreFoundMachine", "DELETE", "/api/v1/network-scan/ignored/{foundId}", "admin"},
	} {
		op, ok := byID[want.ID]
		if !ok {
			t.Errorf("%s: not in the contract", want.ID)
			continue
		}
		if op.Method != want.Method || op.Path != want.Path || op.Auth != want.Role {
			t.Errorf("%s: contract has %s %s as %s, want %s %s as %s", want.ID, op.Method, op.Path, op.Auth, want.Method, want.Path, want.Role)
		}
		if got, ok := roleFor(want.ID); !ok || got != want.Role {
			t.Errorf("%s: authz.go role %q (known %v), want %q", want.ID, got, ok, want.Role)
		}
	}
}

func TestNetworkScanSettingAndConsent(t *testing.T) {
	useScanWorld(t, scanWorld())
	if s := decodeScan[gen.NetworkScanSetting](t, scanCall(t, "GET", "/api/v1/settings/network-scan", nil), 200); s.Enabled {
		t.Fatal("scanning starts off")
	}
	// No consent: no scan, no probe.
	wantScanError(t, scanCall(t, "POST", "/api/v1/network-scan", map[string]any{}), 403, "forbidden", "not allowed yet")
	wantScanError(t, scanCall(t, "POST", "/api/v1/network-scan/probe", map[string]any{"address": "192.168.1.5"}), 403, "forbidden", "not allowed yet")
	if s := decodeScan[gen.NetworkScanSetting](t, scanCall(t, "PUT", "/api/v1/settings/network-scan", map[string]any{"enabled": true}), 200); !s.Enabled {
		t.Fatal("the permission was not saved")
	}
	if s := decodeScan[gen.NetworkScanSetting](t, scanCall(t, "GET", "/api/v1/settings/network-scan", nil), 200); !s.Enabled {
		t.Fatal("the permission did not stay")
	}
}

func TestNetworkScanRunFindsProxmoxAndStops(t *testing.T) {
	svc := useScanWorld(t, scanWorld())
	svc.SetEnabled(true)
	start := decodeScan[gen.NetworkScan](t, scanCall(t, "POST", "/api/v1/network-scan", map[string]any{}), 202)
	if start.Network != "192.168.1.0/24" || start.Total != 254 || start.Source.Kind != gen.NetworkScanSourceKindController {
		t.Fatalf("start = %+v", start)
	}
	if _, err := svc.Wait(start.Id, 5*time.Second); err != nil {
		t.Fatal(err)
	}
	got := decodeScan[gen.NetworkScan](t, scanCall(t, "GET", "/api/v1/network-scan/"+start.Id, nil), 200)
	if got.State != gen.NetworkScanStateDone || got.Scanned != 254 || got.Skipped != 1 || len(got.Found) != 3 {
		t.Fatalf("scan = %+v", got)
	}
	by := map[string]gen.FoundMachine{}
	for _, f := range got.Found {
		by[f.Name] = f
	}
	if f := by["pve"]; f.Proxmox == nil || *f.Proxmox != gen.ProxmoxKindHost || f.Join != gen.FoundJoinSsh || f.SshPrint == nil || *f.SshPrint != "SHA256:pve" || f.ProxmoxSetting != nil {
		t.Fatalf("pve = %+v", f)
	}
	if f := by["pve"]; f.RuledOut == nil || f.RuledOut.Class != gen.FoundRulingClassProxmoxHost {
		t.Fatalf("a Proxmox host is ruled out at Find: %+v", f.RuledOut)
	}
	if f := by["docker-lxc"]; f.RuledOut != nil {
		t.Fatalf("a container is read after sign-in, never at Find: %+v", f.RuledOut)
	}
	if f := by["docker-lxc"]; f.Proxmox == nil || *f.Proxmox != gen.ProxmoxKindContainer || f.ProxmoxSetting == nil || *f.ProxmoxSetting != "Nesting and keyctl" {
		t.Fatalf("lxc = %+v", f)
	}
	if f := by["Mac mini (new)"]; f.Join != gen.FoundJoinNone || f.RemoteLogin == nil || *f.RemoteLogin || f.Os != gen.OSMacos || f.Arch != gen.ArchArm64 {
		t.Fatalf("mac = %+v", f)
	}
	if rec := scanCall(t, "DELETE", "/api/v1/network-scan/"+start.Id, nil); rec.Code != http.StatusNoContent {
		t.Fatalf("stop status %d", rec.Code)
	}
	wantScanError(t, scanCall(t, "GET", "/api/v1/network-scan/scan-404", nil), 404, "not_found", "No such scan")
	wantScanError(t, scanCall(t, "DELETE", "/api/v1/network-scan/scan-404", nil), 404, "not_found", "No such scan")
}

func TestNetworkScanRangeFirewallAndProbeErrors(t *testing.T) {
	n := scanWorld()
	svc := useScanWorld(t, n)
	svc.SetEnabled(true)
	for in, words := range map[string]string{
		"nonsense":       "Write the range like",
		"8.8.8.0/24":     "is not a private range",
		"10.0.0.0/16":    "has 65,536 addresses",
		"192.168.0.0/16": "has 65,536 addresses",
	} {
		wantScanError(t, scanCall(t, "POST", "/api/v1/network-scan", map[string]any{"range": in}), 422, "bad_range", words)
	}
	// A range nobody sees: done at once, source none, nothing asked (D703).
	none := decodeScan[gen.NetworkScan](t, scanCall(t, "POST", "/api/v1/network-scan", map[string]any{"range": "172.20.0.0/24"}), 202)
	if none.State != gen.NetworkScanStateDone || none.Source.Kind != gen.NetworkScanSourceKindNone || none.Scanned != 0 {
		t.Fatalf("none = %+v", none)
	}
	n.preflight = netscan.ErrBlocked
	wantScanError(t, scanCall(t, "POST", "/api/v1/network-scan", map[string]any{}), 409, "firewall", "firewall blocked")
	if s := decodeScan[gen.NetworkScanSetting](t, scanCall(t, "GET", "/api/v1/settings/network-scan", nil), 200); s.FirewallBlocked == nil || !*s.FirewallBlocked {
		t.Fatalf("setting after a block = %+v", s)
	}
	n.preflight = nil
	// One address.
	f := decodeScan[gen.FoundMachine](t, scanCall(t, "POST", "/api/v1/network-scan/probe", map[string]any{"address": "192.168.1.60"}), 200)
	if f.Name != "docker-lxc" || f.ProxmoxSetting == nil {
		t.Fatalf("probe = %+v", f)
	}
	wantScanError(t, scanCall(t, "POST", "/api/v1/network-scan/probe", map[string]any{"address": "192.168.1.200"}), 404, "no_answer", "Nothing answered at 192.168.1.200")
	wantScanError(t, scanCall(t, "POST", "/api/v1/network-scan/probe", map[string]any{"address": "8.8.8.8"}), 422, "bad_address", "not a private address")
	wantScanError(t, scanCall(t, "POST", "/api/v1/network-scan/probe", map[string]any{"address": "x"}), 422, "bad_address", "four numbers")
}

func TestNetworkScanIgnoredMachines(t *testing.T) {
	svc := useScanWorld(t, scanWorld())
	svc.SetEnabled(true)
	start := decodeScan[gen.NetworkScan](t, scanCall(t, "POST", "/api/v1/network-scan", map[string]any{}), 202)
	scan, _ := svc.Wait(start.Id, 5*time.Second)
	var mac gen.FoundMachine
	for _, f := range scan.Found {
		if f.Name == "Mac mini (new)" {
			mac = toFound(f)
		}
	}
	if list := decodeScan[gen.FoundMachineList](t, scanCall(t, "GET", "/api/v1/network-scan/ignored", nil), 200); len(list.Items) != 0 {
		t.Fatalf("ignored at the start: %+v", list)
	}
	list := decodeScan[gen.FoundMachineList](t, scanCall(t, "POST", "/api/v1/network-scan/ignored", mac), 200)
	if len(list.Items) != 1 || list.Items[0].Id != mac.Id {
		t.Fatalf("ignored = %+v", list)
	}
	again := decodeScan[gen.NetworkScan](t, scanCall(t, "POST", "/api/v1/network-scan", map[string]any{}), 202)
	scan, _ = svc.Wait(again.Id, 5*time.Second)
	for _, f := range scan.Found {
		if f.ID == mac.Id {
			t.Fatal("an ignored machine was listed again")
		}
	}
	wantScanError(t, scanCall(t, "POST", "/api/v1/network-scan/ignored", map[string]any{"id": ""}), 400, "bad_request", "which found machine")
	if list := decodeScan[gen.FoundMachineList](t, scanCall(t, "DELETE", "/api/v1/network-scan/ignored/"+mac.Id, nil), 200); len(list.Items) != 0 {
		t.Fatalf("after taking it back: %+v", list)
	}
}

// TestNetscanRoutesAnswer501UntilWired: with no service set, every route answers 501 not_implemented (the convention of
// the unwired areas of Options), so the controller never scans until its wiring passes a service.
func TestNetscanRoutesAnswer501UntilWired(t *testing.T) {
	SetNetScan(nil)
	for _, c := range []struct{ method, path string }{
		{"GET", "/api/v1/settings/network-scan"}, {"PUT", "/api/v1/settings/network-scan"}, {"POST", "/api/v1/network-scan"},
		{"GET", "/api/v1/network-scan/1"}, {"DELETE", "/api/v1/network-scan/1"}, {"POST", "/api/v1/network-scan/probe"},
		{"GET", "/api/v1/network-scan/ignored"}, {"POST", "/api/v1/network-scan/ignored"}, {"DELETE", "/api/v1/network-scan/ignored/1"},
	} {
		wantScanError(t, scanCall(t, c.method, c.path, map[string]any{}), 501, CodeNotImplemented, "not built yet")
	}
}
