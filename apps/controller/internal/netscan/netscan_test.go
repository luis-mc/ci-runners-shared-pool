package netscan_test

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/netscan"
)

// fakeNet answers from a table; it never opens a socket.
type fakeNet struct {
	mu        sync.Mutex
	hosts     map[string]netscan.Host
	preflight error
	asked     []string
	block     chan struct{} // when set, Probe waits on it (a scan that stays running)
}

func (f *fakeNet) Preflight(context.Context) error { return f.preflight }
func (f *fakeNet) Probe(ctx context.Context, a netip.Addr) (netscan.Host, bool) {
	if f.block != nil {
		select {
		case <-f.block:
		case <-ctx.Done():
			return netscan.Host{}, false
		}
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	f.asked = append(f.asked, a.String())
	h, ok := f.hosts[a.String()]
	return h, ok
}
func (f *fakeNet) set(addr string, h netscan.Host) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.hosts[addr] = h
}

type fakeVantage struct {
	own    string // the controller's network, "" for none
	net    netscan.Network
	remote string // a pool machine name that sees every range
}

func (v fakeVantage) Default() (netscan.Range, bool) {
	if v.own == "" {
		return netscan.Range{}, false
	}
	return netscan.Range{Prefix: netip.MustParsePrefix(v.own)}, true
}
func (v fakeVantage) Pick(r netscan.Range) (netscan.Source, netscan.Network) {
	if v.own != "" && netip.MustParsePrefix(v.own).Overlaps(r.Prefix) {
		return netscan.Source{Kind: "controller"}, v.net
	}
	if v.remote != "" {
		return netscan.Source{Kind: "machine", Name: v.remote}, v.net
	}
	return netscan.Source{Kind: "none"}, nil
}

type fakePool map[string]netscan.PoolMachine

func (p fakePool) AtAddress(a string) (netscan.PoolMachine, bool) { m, ok := p[a]; return m, ok }

func ports(p ...int) map[int]bool {
	m := map[int]bool{}
	for _, x := range p {
		m[x] = true
	}
	return m
}

func world() *fakeNet {
	return &fakeNet{hosts: map[string]netscan.Host{
		"192.168.1.5":  {Name: "pve", Open: ports(22, 8006), OS: "linux", HostKey: "SHA256:pve"},
		"192.168.1.60": {Name: "docker-lxc", MAC: "bc:24:11:aa:bb:cc", Open: ports(22), OS: "linux", HostKey: "SHA256:lxc"},
		"192.168.1.61": {Name: "win-vm", MAC: "BC:24:11:01:02:03", Open: ports(3389, 445), OS: "windows"},
		"192.168.1.33": {Name: "Mac mini (new)", Open: ports(5900), OS: "macos", Arch: "arm64"},
		"192.168.1.40": {Name: "OFFICE-PC", Open: ports(3389, 445), OS: "windows"},
		"192.168.1.99": {Name: "printer", Answered: true, Open: ports()}, // answered, nothing to run on
		"192.168.1.12": {Name: "macmini", Open: ports(22), OS: "macos", Arch: "arm64"},
	}}
}

func newSvc(n *fakeNet, v fakeVantage, pool netscan.Pool) (*netscan.Service, *netscan.MemoryStore) {
	st := netscan.NewMemoryStore()
	v.net = n
	return netscan.New(netscan.Config{Store: st, Vantage: v, Pool: pool, Workers: 8}), st
}

func TestScanNeedsConsent(t *testing.T) {
	n := world()
	svc, _ := newSvc(n, fakeVantage{own: "192.168.1.0/24"}, nil)
	if _, err := svc.Start(netscan.StartRequest{}); !errors.Is(err, netscan.ErrNotAllowed) {
		t.Fatalf("err = %v, want ErrNotAllowed", err)
	}
	if _, err := svc.Probe(context.Background(), "192.168.1.5"); !errors.Is(err, netscan.ErrNotAllowed) {
		t.Fatalf("probe err = %v, want ErrNotAllowed", err)
	}
	if len(n.asked) != 0 {
		t.Fatalf("asked %v without consent", n.asked)
	}
}

func TestScanFindsProxmoxAndFoldsOtherDevices(t *testing.T) {
	n := world()
	svc, _ := newSvc(n, fakeVantage{own: "192.168.1.0/24"}, nil)
	svc.SetEnabled(true)
	sc, err := svc.Start(netscan.StartRequest{})
	if err != nil {
		t.Fatal(err)
	}
	if sc.Network != "192.168.1.0/24" || sc.Total != 254 || sc.Source.Kind != "controller" {
		t.Fatalf("start = %+v", sc)
	}
	sc, _ = svc.Wait(sc.ID, 5*time.Second)
	if sc.State != "done" || sc.Scanned != 254 {
		t.Fatalf("done = %s scanned %d", sc.State, sc.Scanned)
	}
	if sc.Skipped != 1 {
		t.Fatalf("skipped = %d, want the printer only", sc.Skipped)
	}
	by := map[string]netscan.Found{}
	for _, f := range sc.Found {
		by[f.Name] = f
	}
	if len(by) != 6 {
		t.Fatalf("found %d: %+v", len(by), sc.Found)
	}
	if f := by["pve"]; f.Proxmox != netscan.ProxmoxHost || f.Join != netscan.JoinSSH || f.SSHPrint != "SHA256:pve" || f.ProxmoxHint != "" {
		t.Fatalf("pve = %+v", f)
	}
	if f := by["docker-lxc"]; f.Proxmox != netscan.ProxmoxContainer || f.ProxmoxHint != "Nesting and keyctl" {
		t.Fatalf("lxc = %+v", f)
	}
	if f := by["win-vm"]; f.Proxmox != netscan.ProxmoxVM || f.ProxmoxHint != "Processor type host" || f.Join != netscan.JoinNone {
		t.Fatalf("vm = %+v", f)
	}
	if f := by["Mac mini (new)"]; f.Join != netscan.JoinNone || f.RemoteLogin == nil || *f.RemoteLogin {
		t.Fatalf("mac without remote login = %+v", f)
	}
	if f := by["OFFICE-PC"]; f.Proxmox != netscan.ProxmoxNone || f.OS != "windows" {
		t.Fatalf("office = %+v", f)
	}
	for i := 1; i < len(sc.Found); i++ {
		if sc.Found[i-1].Address > sc.Found[i].Address && len(sc.Found[i-1].Address) == len(sc.Found[i].Address) {
			t.Fatalf("found not in address order: %v", sc.Found)
		}
	}
}

func TestPoolAgentReportDecidesGuestKindAndHint(t *testing.T) {
	n := world()
	pool := fakePool{
		// A Linux guest the agent says is a VM, and one whose container options are set already.
		"192.168.1.60": {ID: "m7", Name: "docker-lxc", Virt: "kvm", SettingKnown: true, SettingHint: "Processor type host"},
		"192.168.1.61": {ID: "m8", Name: "win-vm", Virt: "kvm", SettingKnown: true},
	}
	svc, _ := newSvc(n, fakeVantage{own: "192.168.1.0/24"}, pool)
	svc.SetEnabled(true)
	sc, _ := svc.Start(netscan.StartRequest{Range: "192.168.1.0/24"})
	sc, _ = svc.Wait(sc.ID, 5*time.Second)
	by := map[string]netscan.Found{}
	for _, f := range sc.Found {
		by[f.Name] = f
	}
	if f := by["docker-lxc"]; f.Proxmox != netscan.ProxmoxVM || f.ProxmoxHint != "Processor type host" || f.MachineID != "m7" || f.ID != "pool-m7" {
		t.Fatalf("lxc -> %+v", f)
	}
	if f := by["win-vm"]; f.ProxmoxHint != "" {
		t.Fatalf("a VM whose setting is on gets no hint: %+v", f)
	}
}

func TestMacRemoteLoginOnRescan(t *testing.T) {
	n := world()
	svc, _ := newSvc(n, fakeVantage{own: "192.168.1.0/24"}, nil)
	svc.SetEnabled(true)
	first, _ := svc.Start(netscan.StartRequest{})
	first, _ = svc.Wait(first.ID, 5*time.Second)
	n.set("192.168.1.33", netscan.Host{Name: "Mac mini (new)", Open: ports(5900, 22), OS: "macos", Arch: "arm64", HostKey: "SHA256:mac"})
	n.mu.Lock()
	n.asked = nil
	n.mu.Unlock()
	re, err := svc.Start(netscan.StartRequest{Rescan: true})
	if err != nil {
		t.Fatal(err)
	}
	re, _ = svc.Wait(re.ID, 5*time.Second)
	var mac netscan.Found
	for _, f := range re.Found {
		if f.Name == "Mac mini (new)" {
			mac = f
		}
	}
	if mac.Join != netscan.JoinSSH || mac.RemoteLogin == nil || !*mac.RemoteLogin || mac.SSHPrint != "SHA256:mac" {
		t.Fatalf("mac after rescan = %+v", mac)
	}
	if re.Total != len(first.Found) || len(n.asked) != len(first.Found) {
		t.Fatalf("rescan asked %d addresses (total %d), want only the %d found before", len(n.asked), re.Total, len(first.Found))
	}
}

func TestIgnoredMachinesStayOutOfLaterScans(t *testing.T) {
	n := world()
	svc, _ := newSvc(n, fakeVantage{own: "192.168.1.0/24"}, nil)
	svc.SetEnabled(true)
	sc, _ := svc.Start(netscan.StartRequest{})
	sc, _ = svc.Wait(sc.ID, 5*time.Second)
	var office netscan.Found
	for _, f := range sc.Found {
		if f.Name == "OFFICE-PC" {
			office = f
		}
	}
	if got := svc.Ignore(office); len(got) != 1 || got[0].ID != office.ID {
		t.Fatalf("ignored = %+v", got)
	}
	again, _ := svc.Start(netscan.StartRequest{})
	again, _ = svc.Wait(again.ID, 5*time.Second)
	for _, f := range again.Found {
		if f.ID == office.ID {
			t.Fatal("an ignored machine came back")
		}
	}
	if got := svc.Unignore(office.ID); len(got) != 0 {
		t.Fatalf("after unignore: %+v", got)
	}
}

func TestIDIsNameAndMACHashNotTheMAC(t *testing.T) {
	f, _ := netscan.Classify(netscan.Host{Name: "Studio MacBook", MAC: "AA:BB:CC:DD:EE:FF", Open: ports(22), OS: "macos"})
	if !strings.HasPrefix(f.ID, "studio-macbook-") || strings.Contains(strings.ToLower(f.ID), "aa:bb") || len(f.ID) != len("studio-macbook-")+6 {
		t.Fatalf("id = %q", f.ID)
	}
	g, _ := netscan.Classify(netscan.Host{Name: "Studio MacBook", MAC: "aa-bb-cc-dd-ee-ff", Open: ports(22), OS: "macos"})
	if g.ID != f.ID {
		t.Fatalf("same MAC in another spelling gave %q and %q", f.ID, g.ID)
	}
}

func TestStopKeepsWhatWasFound(t *testing.T) {
	n := world()
	n.block = make(chan struct{})
	svc, _ := newSvc(n, fakeVantage{own: "192.168.1.0/24"}, nil)
	svc.SetEnabled(true)
	sc, _ := svc.Start(netscan.StartRequest{})
	if sc.State != "scanning" {
		t.Fatalf("state = %s", sc.State)
	}
	if err := svc.Stop(sc.ID); err != nil {
		t.Fatal(err)
	}
	got, _ := svc.Get(sc.ID)
	if got.State != "stopped" {
		t.Fatalf("state = %s, want stopped", got.State)
	}
	if err := svc.Stop("scan-nope"); !errors.Is(err, netscan.ErrNotFound) {
		t.Fatalf("stop unknown: %v", err)
	}
	if _, err := svc.Get("scan-nope"); !errors.Is(err, netscan.ErrNotFound) {
		t.Fatalf("get unknown: %v", err)
	}
}

func TestFirewallBlockedAndNoVantage(t *testing.T) {
	n := world()
	n.preflight = netscan.ErrBlocked
	svc, _ := newSvc(n, fakeVantage{own: "192.168.1.0/24"}, nil)
	svc.SetEnabled(true)
	if _, err := svc.Start(netscan.StartRequest{}); !errors.Is(err, netscan.ErrBlocked) || !svc.FirewallBlocked() {
		t.Fatalf("err = %v, blocked = %v", err, svc.FirewallBlocked())
	}
	n.preflight = nil
	if _, err := svc.Start(netscan.StartRequest{}); err != nil || svc.FirewallBlocked() {
		t.Fatalf("after allowing: err = %v, blocked = %v", err, svc.FirewallBlocked())
	}
	// A controller that sees no network and no pool machine on the range: done, nothing asked, source none (D703).
	svc2, _ := newSvc(n, fakeVantage{own: "10.0.0.0/24"}, nil)
	svc2.SetEnabled(true)
	sc, err := svc2.Start(netscan.StartRequest{Range: "192.168.7.0/24"})
	if err != nil || sc.State != "done" || sc.Source.Kind != "none" || sc.Scanned != 0 || len(sc.Found) != 0 {
		t.Fatalf("no vantage: %+v %v", sc, err)
	}
	// A pool machine on that network scans for the controller.
	svc3, _ := newSvc(n, fakeVantage{own: "10.0.0.0/24", remote: "Raspberry Pi 5"}, nil)
	svc3.SetEnabled(true)
	sc, _ = svc3.Start(netscan.StartRequest{Range: "192.168.1.0/24"})
	if sc.Source.Kind != "machine" || sc.Source.Name != "Raspberry Pi 5" {
		t.Fatalf("remote source: %+v", sc.Source)
	}
	if _, err := svc3.Wait(sc.ID, 5*time.Second); err != nil {
		t.Fatal(err)
	}
}

func TestProbeOneAddress(t *testing.T) {
	n := world()
	svc, _ := newSvc(n, fakeVantage{own: "192.168.1.0/24"}, nil)
	svc.SetEnabled(true)
	f, err := svc.Probe(context.Background(), " 192.168.1.40 ")
	if err != nil || f.Name != "OFFICE-PC" {
		t.Fatalf("probe = %+v %v", f, err)
	}
	if _, err := svc.Probe(context.Background(), "192.168.1.200"); !errors.Is(err, netscan.ErrNoAnswer) || !strings.Contains(err.Error(), "Nothing answered at 192.168.1.200") {
		t.Fatalf("no answer: %v", err)
	}
	for _, bad := range []string{"8.8.8.8", "banana", "192.168.1", "::1"} {
		var re *netscan.RangeError
		if _, err := svc.Probe(context.Background(), bad); !errors.As(err, &re) {
			t.Fatalf("%q: err = %v, want a RangeError", bad, err)
		}
	}
}

func TestParseRange(t *testing.T) {
	ok := map[string]string{"192.168.2.0/24": "192.168.2.0/24", " 10.1.2.77/24 ": "10.1.2.0/24", "172.16.0.0/22": "172.16.0.0/22", "192.168.1.5/32": "192.168.1.5/32"}
	for in, want := range ok {
		r, err := netscan.ParseRange(in)
		if err != nil || r.Label() != want {
			t.Errorf("%q = %v, %v; want %s", in, r.Label(), err, want)
		}
	}
	bad := map[string]string{
		"hello":          "Write the range like",
		"192.168.1.0":    "Write the range like",
		"8.8.8.0/24":     "is not a private range",
		"172.32.0.0/24":  "is not a private range",
		"10.0.0.0/7":     "is not a private range",
		"192.168.0.0/16": "has 65,536 addresses",
		"10.0.0.0/21":    "has 2,048 addresses",
		"192.168.0.0/8":  "is not a private range",
	}
	for in, words := range bad {
		_, err := netscan.ParseRange(in)
		var re *netscan.RangeError
		if !errors.As(err, &re) || !strings.Contains(re.Message, words) {
			t.Errorf("%q: err = %v, want words %q", in, err, words)
		}
	}
	r, _ := netscan.ParseRange("192.168.1.0/24")
	a := r.Addresses()
	if r.Total() != 254 || len(a) != 254 || a[0].String() != "192.168.1.1" || a[253].String() != "192.168.1.254" {
		t.Fatalf("addresses: total %d, %d, %v..%v", r.Total(), len(a), a[0], a[len(a)-1])
	}
	one, _ := netscan.ParseRange("192.168.1.5/32")
	if one.Total() != 1 || len(one.Addresses()) != 1 {
		t.Fatalf("a /32 is one address: %d", one.Total())
	}
}

func TestProxmoxMAC(t *testing.T) {
	for mac, want := range map[string]bool{"BC:24:11:00:00:01": true, "bc:24:11:ab:cd:ef": true, "bc-24-11-ab-cd-ef": true, "BC:24:12:00:00:00": false, "": false} {
		if netscan.IsProxmoxMAC(mac) != want {
			t.Errorf("IsProxmoxMAC(%q) != %v", mac, want)
		}
	}
}

// TestTCPNetworkWithFakes proves the real Network reads ports, the ARP table and the name from its injected calls and
// opens no socket of its own.
func TestTCPNetworkWithFakes(t *testing.T) {
	var asked []string
	var mu sync.Mutex
	tcp := &netscan.TCP{
		Dial: func(_ context.Context, _, address string) (net.Conn, error) {
			mu.Lock()
			asked = append(asked, address)
			mu.Unlock()
			if address == "192.168.1.60:22" || address == "192.168.1.60:8006" {
				c, _ := net.Pipe()
				return c, nil
			}
			return nil, errors.New("refused")
		},
		ARPTable: func() string {
			return "IP address       HW type     Flags       HW address            Mask     Device\n192.168.1.60     0x1         0x2         bc:24:11:aa:bb:cc     *        eth0\n192.168.1.70     0x1         0x0         00:00:00:00:00:00     *        eth0\n"
		},
		LookupAddr: func(context.Context, string) ([]string, error) { return []string{"docker-lxc.lan."}, nil },
		HostKey:    func(context.Context, string) string { return "SHA256:abc" },
	}
	h, ok := tcp.Probe(context.Background(), netip.MustParseAddr("192.168.1.60"))
	if !ok || !h.Open[22] || !h.Open[8006] || h.Open[3389] || h.MAC != "BC:24:11:AA:BB:CC" || h.Name != "docker-lxc" || h.HostKey != "SHA256:abc" {
		t.Fatalf("probe = %+v ok %v", h, ok)
	}
	if _, ok := tcp.Probe(context.Background(), netip.MustParseAddr("192.168.1.70")); ok {
		t.Fatal("an incomplete ARP entry and no open port is no answer")
	}
	if len(asked) != 2*len(netscan.ScanPorts) {
		t.Fatalf("asked %d, want %d", len(asked), 2*len(netscan.ScanPorts))
	}
	deny := &netscan.TCP{Dial: func(context.Context, string, string) (net.Conn, error) { return nil, &net.OpError{Err: errPerm{}} }}
	if err := deny.Preflight(context.Background()); !errors.Is(err, netscan.ErrBlocked) {
		t.Fatalf("preflight = %v, want ErrBlocked", err)
	}
	if err := (&netscan.TCP{Dial: func(context.Context, string, string) (net.Conn, error) { return nil, errors.New("refused") }}).Preflight(context.Background()); err != nil {
		t.Fatalf("a refused loopback port is no firewall: %v", err)
	}
}

type errPerm struct{}

func (errPerm) Error() string        { return "permission denied" }
func (errPerm) Is(target error) bool { return target.Error() == "permission denied" }

func TestLocalVantage(t *testing.T) {
	v := netscan.LocalVantage{Prefixes: func() []netip.Prefix {
		return []netip.Prefix{netip.MustParsePrefix("127.0.0.1/8"), netip.MustParsePrefix("203.0.113.7/24"), netip.MustParsePrefix("192.168.1.10/16")}
	}, Net: &fakeNet{}}
	d, ok := v.Default()
	if !ok || d.Label() != "192.168.1.0/24" {
		t.Fatalf("default = %v %v (a /16 card is cut to its /24)", d.Label(), ok)
	}
	if src, n := v.Pick(netscan.Range{Prefix: netip.MustParsePrefix("192.168.9.0/24")}); src.Kind != "controller" || n == nil {
		t.Fatalf("pick own = %+v", src)
	}
	if src, n := v.Pick(netscan.Range{Prefix: netip.MustParsePrefix("10.5.0.0/24")}); src.Kind != "none" || n != nil {
		t.Fatalf("pick other = %+v", src)
	}
	v.Remote = func(netscan.Range) (string, netscan.Network, bool) { return "Raspberry Pi 5", &fakeNet{}, true }
	if src, _ := v.Pick(netscan.Range{Prefix: netip.MustParsePrefix("10.5.0.0/24")}); src.Kind != "machine" || src.Name != "Raspberry Pi 5" {
		t.Fatalf("pick remote = %+v", src)
	}
	if _, ok := (netscan.LocalVantage{}).Default(); ok {
		t.Fatal("no cards, no default")
	}
}

// CRSP825: what is ruled out at Find, and why. Reasons are about how a machine is deployed, never about its service.
func TestRulingClasses(t *testing.T) {
	cases := []struct {
		name  string
		host  netscan.Host
		class string
		sig   string
	}{
		{"proxmox host", netscan.Host{Name: "pve", Open: ports(22, 8006)}, netscan.ClassProxmoxHost, netscan.SignalPort8006},
		{"default gateway", netscan.Host{Name: "gw", Open: ports(22), Gateway: true}, netscan.ClassRouterOrAP, netscan.SignalGateway},
		{"upnp router", netscan.Host{Name: "box", Open: ports(22), UPnP: netscan.UPnPRouter}, netscan.ClassRouterOrAP, netscan.SignalUPnPRouter},
		{"upnp access point", netscan.Host{Name: "ap", Open: ports(22), UPnP: netscan.UPnPAP}, netscan.ClassRouterOrAP, netscan.SignalUPnPAP},
		{"router page and maker", netscan.Host{Name: "r", Open: ports(22), WebTitle: "RouterOS v7", MAC: "4c:5e:0c:01:02:03"}, netscan.ClassRouterOrAP, netscan.SignalRouterPage},
		{"already in the pool", netscan.Host{Name: "build", Open: ports(22), MachineID: "m1"}, netscan.ClassInPool, netscan.SignalSamePool},
	}
	for _, c := range cases {
		f, ok := netscan.Classify(c.host)
		if !ok || f.Ruling == nil || f.Ruling.Class != c.class || f.Ruling.Signals[0] != c.sig {
			t.Errorf("%s: ruling = %+v ok=%v", c.name, f.Ruling, ok)
		}
	}
}

func TestRulingLeavesServicesAndWeakSignalsValid(t *testing.T) {
	valid := map[string]netscan.Host{
		"plex":           {Name: "plex", Open: ports(22), WebTitle: "Plex"},
		"home assistant": {Name: "homeassistant", Open: ports(22), WebTitle: "Home Assistant"},
		"dns":            {Name: "technitium", Open: ports(22), WebTitle: "Technitium DNS Server"},
		"title only":     {Name: "x", Open: ports(22), WebTitle: "Wireless settings"},
		"maker only":     {Name: "x", Open: ports(22), MAC: "24:5a:4c:01:02:03"},
		"vm":             {Name: "vm", Open: ports(22), MAC: "BC:24:11:00:00:01", Virt: "kvm"},
		"container-like": {Name: "ct", Open: ports(22), MAC: "BC:24:11:00:00:02"},
	}
	for name, h := range valid {
		f, ok := netscan.Classify(h)
		if !ok || f.Ruling != nil {
			t.Errorf("%s must stay valid, got %+v", name, f.Ruling)
		}
	}
}

func TestRouterBeatsProxmoxAndPoolInTheRuling(t *testing.T) {
	f, _ := netscan.Classify(netscan.Host{Name: "gw", Open: ports(22, 8006), Gateway: true, MachineID: "m1"})
	if f.Ruling == nil || f.Ruling.Class != netscan.ClassRouterOrAP {
		t.Fatalf("ruling = %+v", f.Ruling)
	}
}

func TestGatewayAndTitleReaders(t *testing.T) {
	table := "Iface\tDestination\tGateway\tFlags\neth0\t00000000\t0101A8C0\t0003\neth0\t0001A8C0\t00000000\t0001\n"
	if g := netscan.GatewayFromRoutes(table); g != "192.168.1.1" {
		t.Fatalf("gateway = %q", g)
	}
	if g := netscan.GatewayFromRoutes("Iface\tDestination\tGateway\neth0\t0001A8C0\t00000000\n"); g != "" {
		t.Fatalf("no default route = %q", g)
	}
	if got := netscan.TitleOf("HTTP/1.0 200\r\n\r\n<html><TITLE>\n Home  Router </TITLE>"); got != "Home Router" {
		t.Fatalf("title = %q", got)
	}
}

func TestTCPProbeReadsGatewayTitleAndUPnP(t *testing.T) {
	tcp := &netscan.TCP{
		Dial:       func(context.Context, string, string) (net.Conn, error) { return nil, errors.New("closed") },
		ARPTable:   func() string { return "" },
		Gateway:    func() string { return "10.0.0.1" },
		WebTitle:   func(context.Context, string) string { return "UniFi" },
		UPnP:       func(context.Context, string) string { return netscan.UPnPAP },
		LookupAddr: func(context.Context, string) ([]string, error) { return nil, errors.New("none") },
	}
	// An address no port answers on is not a host; the readers run only for a host that answered.
	if _, ok := tcp.Probe(context.Background(), netip.MustParseAddr("10.0.0.1")); ok {
		t.Fatal("nothing answered")
	}
	tcp.Dial = func(_ context.Context, _, addr string) (net.Conn, error) {
		if strings.HasSuffix(addr, ":22") {
			c, _ := net.Pipe()
			return c, nil
		}
		return nil, errors.New("closed")
	}
	h, ok := tcp.Probe(context.Background(), netip.MustParseAddr("10.0.0.1"))
	if !ok || !h.Gateway || h.WebTitle != "UniFi" || h.UPnP != netscan.UPnPAP {
		t.Fatalf("host = %+v ok=%v", h, ok)
	}
	if h2, _ := tcp.Probe(context.Background(), netip.MustParseAddr("10.0.0.7")); h2.Gateway {
		t.Fatal("only the gateway address is the gateway")
	}
}
