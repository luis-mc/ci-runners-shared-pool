// Package netscan is the network scan of Add a machine (LOOK432, console port T6; owner decisions D701 to D704,
// D709, D801, D802, D810). It looks for computers on a private network, only after the person allowed it, and
// reports each machine with how crsp can reach it and, for a Proxmox host or guest, the one setting it needs.
// Every network call goes through the Network interface, so the tests use a fake and never scan.
package netscan

import (
	"fmt"
	"net/netip"
	"strings"
)

// MaxAddresses is the most addresses one scan asks (D702).
const MaxAddresses = 1024

// Range is a private IPv4 range to scan.
type Range struct {
	Prefix netip.Prefix
}

// Label is the range as written back: 192.168.1.0/24.
func (r Range) Label() string { return r.Prefix.String() }

// Total is the number of host addresses asked: a /24 asks 254 (no network and broadcast address).
func (r Range) Total() int {
	size := 1 << (32 - r.Prefix.Bits())
	if r.Prefix.Bits() >= 31 {
		return size
	}
	return size - 2
}

// Addresses lists the host addresses of the range in order.
func (r Range) Addresses() []netip.Addr {
	first, last := r.Prefix.Masked().Addr(), lastAddr(r.Prefix)
	out := make([]netip.Addr, 0, r.Total())
	for a := first; ; a = a.Next() {
		if r.Prefix.Bits() >= 31 || (a != first && a != last) {
			out = append(out, a)
		}
		if a == last {
			return out
		}
	}
}

func lastAddr(p netip.Prefix) netip.Addr {
	b := p.Masked().Addr().As4()
	host := 32 - p.Bits()
	for i := 3; i >= 0 && host > 0; i-- {
		n := min(host, 8)
		b[i] |= byte(1<<n - 1)
		host -= n
	}
	return netip.AddrFrom4(b)
}

// Private reports whether a is in 10.0.0.0/8, 172.16.0.0/12 or 192.168.0.0/16. crsp looks at nothing else (D702).
func Private(a netip.Addr) bool {
	return a.Is4() && a.IsPrivate()
}

// RangeError carries the words the page shows for a refused range or address.
type RangeError struct {
	Message string
	// Address is true when the refusal is about a typed address (bad_address), false for a range (bad_range).
	Address bool
}

func (e *RangeError) Error() string { return e.Message }

// ParseRange reads a typed range such as 192.168.2.0/24: private and at most 1,024 addresses (D701, D702). A refusal is a
// *RangeError with the plain words.
func ParseRange(text string) (Range, error) {
	p, err := netip.ParsePrefix(strings.TrimSpace(text))
	if err != nil || !p.Addr().Is4() {
		return Range{}, &RangeError{Message: "Write the range like 192.168.2.0/24: an address, a slash and a size."}
	}
	p = p.Masked()
	if !Private(p.Addr()) || !privatePrefix(p) {
		return Range{}, &RangeError{Message: fmt.Sprintf("%s is not a private range. crsp scans only 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16, never the internet.", p)}
	}
	if size := 1 << (32 - p.Bits()); size > MaxAddresses {
		return Range{}, &RangeError{Message: fmt.Sprintf("%s has %s addresses. crsp scans at most 1,024 at a time, so use /22 or a smaller range.", p, thousands(size))}
	}
	return Range{Prefix: p}, nil
}

// privatePrefix says the whole prefix sits inside one private block (a /7 starting at 10.0.0.0 does not).
func privatePrefix(p netip.Prefix) bool {
	for _, block := range []string{"10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"} {
		if b := netip.MustParsePrefix(block); b.Contains(p.Addr()) && p.Bits() >= b.Bits() {
			return true
		}
	}
	return false
}

func thousands(n int) string {
	s := fmt.Sprint(n)
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "," + s[i:]
	}
	return s
}

// ParseAddress reads one typed address for the probe: four numbers with dots, and private (D701).
func ParseAddress(text string) (netip.Addr, error) {
	a, err := netip.ParseAddr(strings.TrimSpace(text))
	if err != nil || !a.Is4() {
		return netip.Addr{}, &RangeError{Message: "Write the address like 192.168.1.40: four numbers with dots.", Address: true}
	}
	if !Private(a) {
		return netip.Addr{}, &RangeError{Message: fmt.Sprintf("%s is not a private address. crsp looks only at 10.x.x.x, 172.16.x.x to 172.31.x.x and 192.168.x.x.", a), Address: true}
	}
	return a, nil
}
