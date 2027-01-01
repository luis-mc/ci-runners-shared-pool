package hypervvm

import (
	"fmt"
	"net/netip"
	"sort"
	"strings"
)

// FenceAction is allow or block.
type FenceAction string

// Fence actions.
const (
	Allow FenceAction = "allow"
	Block FenceAction = "block"
)

// FenceDirection is the direction from the VM's view.
type FenceDirection string

// Fence directions.
const (
	Outbound FenceDirection = "outbound" // VM to anywhere
	Inbound  FenceDirection = "inbound"  // anywhere to the VM
	// HostInbound is traffic from the VM to the host itself.
	HostInbound FenceDirection = "host-inbound"
)

// FenceRule is one network rule of a job VM. Rules are applied in order: an
// allow before a block wins for its address and port.
type FenceRule struct {
	Action    FenceAction
	Direction FenceDirection
	// Remote is the address range; the zero value means any.
	Remote netip.Prefix
	// Port is the TCP port; 0 means any.
	Port uint16
	// Why is the reason in plain words, for the log and the spike report.
	Why string
}

// Any is true for a rule with no address range.
func (r FenceRule) Any() bool { return !r.Remote.IsValid() }

func (r FenceRule) String() string {
	to := "any address"
	if !r.Any() {
		to = r.Remote.String()
	}
	port := ""
	if r.Port != 0 {
		port = fmt.Sprintf(" port %d", r.Port)
	}
	return fmt.Sprintf("%s %s %s%s (%s)", r.Action, r.Direction, to, port, r.Why)
}

// FenceSpec is what the fence lets through.
type FenceSpec struct {
	// Allowed are the addresses a job VM may reach inside the private ranges:
	// the controller, the package mirrors and the hub. Anything else private
	// is blocked (R5.163).
	Allowed []netip.AddrPort
	// HostPorts are the host ports the VM may reach (the hub, the mirror).
	HostPorts []uint16
	// HostAddr is the address the host has on the VM's switch.
	HostAddr netip.Addr
}

// privateRanges are the ranges a job VM must not reach unless listed: home
// and office networks, link-local, the carrier range, loopback and multicast.
var privateRanges = []string{
	"10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16",
	"169.254.0.0/16", "100.64.0.0/10", "127.0.0.0/8",
	"224.0.0.0/4", "fc00::/7", "fe80::/10", "::1/128", "ff00::/8",
}

// BuildFence returns the rules of a job VM, in order: the allow rules first,
// then the blocks of every private range, a block of inbound traffic to the
// VM (other job VMs and the LAN cannot reach it), and a block of every host
// port not listed. Internet traffic passes through the switch's NAT (R5.163).
func BuildFence(s FenceSpec) []FenceRule {
	var rules []FenceRule
	allowed := append([]netip.AddrPort(nil), s.Allowed...)
	sort.Slice(allowed, func(i, j int) bool { return allowed[i].String() < allowed[j].String() })
	for _, ap := range allowed {
		rules = append(rules, FenceRule{Action: Allow, Direction: Outbound,
			Remote: netip.PrefixFrom(ap.Addr(), ap.Addr().BitLen()), Port: ap.Port(),
			Why: "listed by the pool: the controller, a mirror or the hub"})
	}
	if s.HostAddr.IsValid() {
		ports := append([]uint16(nil), s.HostPorts...)
		sort.Slice(ports, func(i, j int) bool { return ports[i] < ports[j] })
		for _, p := range ports {
			rules = append(rules, FenceRule{Action: Allow, Direction: HostInbound,
				Remote: netip.PrefixFrom(s.HostAddr, s.HostAddr.BitLen()), Port: p,
				Why: "a host port the pool lists"})
		}
		rules = append(rules, FenceRule{Action: Block, Direction: HostInbound,
			Remote: netip.PrefixFrom(s.HostAddr, s.HostAddr.BitLen()),
			Why:    "every other host port stays closed to the VM"})
	}
	for _, r := range privateRanges {
		rules = append(rules, FenceRule{Action: Block, Direction: Outbound, Remote: netip.MustParsePrefix(r),
			Why: "a job VM never reaches the home or office network"})
	}
	rules = append(rules, FenceRule{Action: Block, Direction: Inbound,
		Why: "no other machine or job VM opens a connection to this VM"})
	return rules
}

// CheckFence refuses a rule set that would leave a private range open: it
// returns the first range with no block rule. The core calls it before it
// starts a VM, so a driver bug or a changed list cannot open the LAN.
func CheckFence(rules []FenceRule) error {
	blocked := map[netip.Prefix]bool{}
	inboundBlocked := false
	for _, r := range rules {
		if r.Action == Block && r.Direction == Outbound && r.Remote.IsValid() {
			blocked[r.Remote] = true
		}
		if r.Action == Block && r.Direction == Inbound && r.Any() {
			inboundBlocked = true
		}
	}
	var missing []string
	for _, p := range privateRanges {
		if !blocked[netip.MustParsePrefix(p)] {
			missing = append(missing, p)
		}
	}
	if len(missing) > 0 {
		return fmt.Errorf("%w: no block for %s", ErrFenceFailed, strings.Join(missing, ", "))
	}
	if !inboundBlocked {
		return fmt.Errorf("%w: inbound traffic to the VM is not blocked", ErrFenceFailed)
	}
	return nil
}
