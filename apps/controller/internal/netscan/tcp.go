package netscan

import (
	"context"
	"errors"
	"io/fs"
	"net"
	"net/netip"
	"strings"
	"sync"
	"syscall"
	"time"
)

// TCP is the real Network: it asks a few TCP ports, reads the MAC from the ARP table the dial filled, and the name from
// the reverse lookup. Each call is a field, so a test passes fakes and never touches a network.
type TCP struct {
	// Dial opens a TCP connection; nil uses net.Dialer.
	Dial func(ctx context.Context, network, address string) (net.Conn, error)
	// ARPTable returns the text of /proc/net/arp (Linux); nil reads that file. A Mac and Windows give no MAC here.
	ARPTable func() string
	// LookupAddr is the reverse DNS lookup; nil uses the resolver.
	LookupAddr func(ctx context.Context, addr string) ([]string, error)
	// HostKey returns the SSH host key fingerprint of an address on port 22; nil reads none.
	HostKey func(ctx context.Context, addr string) string
	// Gateway returns the default gateway address; nil reads /proc/net/route (Linux).
	Gateway func() string
	// WebTitle returns the title of the web page on port 80; nil asks the port.
	WebTitle func(ctx context.Context, addr string) string
	// UPnP returns the UPnP device type of an address (UPnPRouter, UPnPAP or empty); nil asks UDP port 1900.
	UPnP func(ctx context.Context, addr string) string
	// Timeout is how long one port gets; 0 is 700 ms.
	Timeout time.Duration
}

var _ Network = (*TCP)(nil)

func (t *TCP) timeout() time.Duration {
	if t.Timeout > 0 {
		return t.Timeout
	}
	return 700 * time.Millisecond
}

func (t *TCP) dial(ctx context.Context, address string) (net.Conn, error) {
	ctx, cancel := context.WithTimeout(ctx, t.timeout())
	defer cancel()
	if t.Dial != nil {
		return t.Dial(ctx, "tcp", address)
	}
	var d net.Dialer
	return d.DialContext(ctx, "tcp", address)
}

// Preflight dials the loopback once: an operating system that forbids the dial (a firewall rule, a missing permission)
// answers "permission denied" and the scan could never see anything.
func (t *TCP) Preflight(ctx context.Context) error {
	c, err := t.dial(ctx, "127.0.0.1:9")
	if c != nil {
		_ = c.Close()
	}
	if errors.Is(err, syscall.EACCES) || errors.Is(err, syscall.EPERM) || errors.Is(err, fs.ErrPermission) {
		return ErrBlocked
	}
	return nil
}

// Probe implements Network.
func (t *TCP) Probe(ctx context.Context, a netip.Addr) (Host, bool) {
	h := Host{Address: a.String(), Open: map[int]bool{}}
	var mu sync.Mutex
	var wg sync.WaitGroup
	for _, p := range ScanPorts {
		wg.Add(1)
		go func() {
			defer wg.Done()
			c, err := t.dial(ctx, net.JoinHostPort(h.Address, itoa(p)))
			if err != nil {
				return
			}
			_ = c.Close()
			mu.Lock()
			h.Open[p] = true
			mu.Unlock()
		}()
	}
	wg.Wait()
	h.MAC = t.macOf(h.Address)
	h.Answered = len(h.Open) > 0 || h.MAC != ""
	if !h.Answered {
		return Host{}, false
	}
	if t.LookupAddr != nil || t.Dial == nil {
		h.Name = t.nameOf(ctx, h.Address)
	}
	h.Gateway = t.gateway() == h.Address
	if t.Dial == nil || t.WebTitle != nil {
		h.WebTitle = t.webTitle(ctx, h.Address)
	}
	if t.Dial == nil || t.UPnP != nil {
		h.UPnP = t.upnpType(ctx, h.Address)
	}
	if h.Open[PortSSH] && t.HostKey != nil {
		h.HostKey = t.HostKey(ctx, h.Address)
	}
	return h, true
}

func (t *TCP) gateway() string {
	if t.Gateway != nil {
		return t.Gateway()
	}
	return defaultGateway()
}

func (t *TCP) nameOf(ctx context.Context, addr string) string {
	look := t.LookupAddr
	if look == nil {
		look = net.DefaultResolver.LookupAddr
	}
	ctx, cancel := context.WithTimeout(ctx, t.timeout())
	defer cancel()
	names, err := look(ctx, addr)
	if err != nil || len(names) == 0 {
		return ""
	}
	n := strings.TrimSuffix(names[0], ".")
	host, _, _ := strings.Cut(n, ".")
	return host
}

// macOf finds the address in the ARP table text: IP address, HW type, Flags, HW address, Mask, Device.
func (t *TCP) macOf(addr string) string {
	return MACFromARP(t.arp(), addr)
}

func (t *TCP) arp() string {
	if t.ARPTable != nil {
		return t.ARPTable()
	}
	return readARP()
}

// MACFromARP reads the hardware address of addr out of /proc/net/arp text. An incomplete entry (00:00:...) is none.
func MACFromARP(table, addr string) string {
	for _, line := range strings.Split(table, "\n") {
		f := strings.Fields(line)
		if len(f) >= 4 && f[0] == addr {
			if f[3] == "00:00:00:00:00:00" {
				return ""
			}
			return strings.ToUpper(f[3])
		}
	}
	return ""
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	var b [8]byte
	i := len(b)
	for ; n > 0; n /= 10 {
		i--
		b[i] = byte('0' + n%10)
	}
	return string(b[i:])
}
