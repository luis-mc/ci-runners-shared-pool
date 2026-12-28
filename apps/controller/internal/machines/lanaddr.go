package machines

import (
	"context"
	"net"
	"net/netip"
	"sort"
	"strings"
	"time"
)

// The controller's own addresses (CRSP827). A machine joins at an address it can
// reach: a bare Windows host name does not resolve on a Linux VM, so the join
// command carries the controller's address on the machine's own subnet.

// SystemPrefixes is the IPv4 address and prefix of every network interface that is up,
// leaving out loopback and link-local addresses.
func SystemPrefixes() []netip.Prefix {
	ifs, err := net.Interfaces()
	if err != nil {
		return nil
	}
	var out []netip.Prefix
	for _, ifc := range ifs {
		if ifc.Flags&net.FlagUp == 0 || ifc.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, err := ifc.Addrs()
		if err != nil {
			continue
		}
		for _, a := range addrs {
			ipn, ok := a.(*net.IPNet)
			if !ok {
				continue
			}
			ip, ok := netip.AddrFromSlice(ipn.IP)
			if !ok {
				continue
			}
			ip = ip.Unmap()
			ones, _ := ipn.Mask.Size()
			if !ip.Is4() || ip.IsLoopback() || ip.IsLinkLocalUnicast() || ip.IsUnspecified() {
				continue
			}
			out = append(out, netip.PrefixFrom(ip, ones))
		}
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Addr().IsPrivate() && !out[j].Addr().IsPrivate() })
	return out
}

// PickAddress is the address among prefixes that lies on the same subnet as
// target (an IP address or a name that resolves); empty when none does.
func PickAddress(prefixes []netip.Prefix, target string) string {
	t, ok := targetAddr(target)
	if !ok {
		return ""
	}
	for _, p := range prefixes {
		if p.Masked().Contains(t) {
			return p.Addr().String()
		}
	}
	return ""
}

func targetAddr(target string) (netip.Addr, bool) {
	target = strings.TrimSpace(target)
	if h, _, err := net.SplitHostPort(target); err == nil {
		target = h
	}
	if target == "" {
		return netip.Addr{}, false
	}
	if a, err := netip.ParseAddr(target); err == nil {
		return a.Unmap(), true
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	ips, err := net.DefaultResolver.LookupNetIP(ctx, "ip4", target)
	if err != nil || len(ips) == 0 {
		return netip.Addr{}, false
	}
	return ips[0].Unmap(), true
}

func (s *Service) prefixes() []netip.Prefix {
	if s.o.LANPrefixes != nil {
		return s.o.LANPrefixes()
	}
	return SystemPrefixes()
}

// ControllerAddresses is what the owner can choose from for the address in a join
// command: the address the controller uses by default first, then its address on
// each network.
func (s *Service) ControllerAddresses() []string {
	seen := map[string]bool{}
	var out []string
	add := func(a string) {
		if a != "" && !seen[a] {
			seen[a] = true
			out = append(out, a)
		}
	}
	add(s.o.ControllerAddress)
	for _, p := range s.prefixes() {
		add(p.Addr().String())
	}
	return out
}

// ControllerFor is the address a join command for a machine at target carries: the
// controller's address on the same subnet, else the address it uses by default.
func (s *Service) ControllerFor(target string) string {
	if a := PickAddress(s.prefixes(), target); a != "" {
		return a
	}
	return s.o.ControllerAddress
}
