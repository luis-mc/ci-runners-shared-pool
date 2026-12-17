package netscan

import (
	"net/netip"
)

// LocalVantage says what the controller can see (D703): the ranges of its own network cards. A range it cannot see is
// scanned by a pool machine on that network when Remote knows one, else by nobody.
type LocalVantage struct {
	// Prefixes lists the controller's own IPv4 addresses with their prefix lengths, as net.Interfaces gives them.
	Prefixes func() []netip.Prefix
	// Net asks addresses from the controller.
	Net Network
	// Remote finds a pool machine on a range and the Network that asks through it; nil means the pool never scans.
	Remote func(r Range) (name string, n Network, ok bool)
}

var _ Vantage = LocalVantage{}

// Default is the first private network card's range, cut to its /24 when the card's own range is bigger than 1,024 addresses.
func (v LocalVantage) Default() (Range, bool) {
	for _, p := range v.prefixes() {
		if !Private(p.Addr()) {
			continue
		}
		own := p
		if own.Bits() < 22 {
			own = netip.PrefixFrom(p.Addr(), 24)
		}
		return Range{Prefix: own.Masked()}, true
	}
	return Range{}, false
}

// Pick implements Vantage.
func (v LocalVantage) Pick(r Range) (Source, Network) {
	for _, p := range v.prefixes() {
		if p.Overlaps(r.Prefix) {
			return Source{Kind: "controller"}, v.Net
		}
	}
	if v.Remote != nil {
		if name, n, ok := v.Remote(r); ok {
			return Source{Kind: "machine", Name: name}, n
		}
	}
	return Source{Kind: "none"}, nil
}

func (v LocalVantage) prefixes() []netip.Prefix {
	if v.Prefixes == nil {
		return nil
	}
	return v.Prefixes()
}
