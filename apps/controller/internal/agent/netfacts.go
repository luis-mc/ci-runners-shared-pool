package agent

import (
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"net"
	"regexp"
	"sort"
	"strings"
)

// Network facts (CRSP609): the hardware and private IP addresses of the cards
// that are up, so a peer can send Wake-on-LAN to this machine when it is offline.
// Loopback, container and virtual cards are left out.

var macRe = regexp.MustCompile(`^[0-9a-f]{2}(:[0-9a-f]{2}){5}$`)

// NormalizeMAC returns the lowercase colon form of a hardware address, or false
// when s is not one (all-zero and broadcast addresses are refused).
func NormalizeMAC(s string) (string, bool) {
	s = strings.ToLower(strings.TrimSpace(strings.ReplaceAll(s, "-", ":")))
	if !macRe.MatchString(s) || s == "00:00:00:00:00:00" || s == "ff:ff:ff:ff:ff:ff" {
		return "", false
	}
	return s, true
}

// PrivateIPv4 returns ip in text form when it is a private IPv4 address; Wake and
// the reachability probe go only to those.
func PrivateIPv4(s string) (string, bool) {
	ip := net.ParseIP(strings.TrimSpace(s))
	if ip == nil || ip.To4() == nil || !ip.IsPrivate() {
		return "", false
	}
	return ip.String(), true
}

var virtualCard = regexp.MustCompile(`^(lo|docker|br-|veth|virbr|vmnet|vboxnet|utun|awdl|llw|bridge|gif|stf|ap|anpi|tailscale|wg|tun|tap|podman|cni|flannel|cali)`)

func applyNetwork(f *agentv1.Facts, sys Sys) {
	var macs, ips []string
	switch sys.GOOS() {
	case "linux":
		if r, ok := sys.Run([]string{"ip", "-o", "link", "show", "up"}); ok && r.Code == 0 {
			macs = parseIPLinkMACs(r.Out)
		}
		if r, ok := sys.Run([]string{"ip", "-o", "-4", "addr", "show", "up"}); ok && r.Code == 0 {
			ips = parseIPAddrIPs(r.Out)
		}
	case "windows":
		if r, ok := sys.Run([]string{"powershell", "-NoProfile", "-Command",
			"Get-NetAdapter -Physical | Where-Object {$_.Status -eq 'Up'} | ForEach-Object {$_.MacAddress + '|' + ((Get-NetIPAddress -InterfaceIndex $_.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue).IPAddress -join ',')}"}); ok && r.Code == 0 {
			macs, ips = parseMACIPLines(r.Out)
		}
	case "darwin":
		if r, ok := sys.Run([]string{"ifconfig"}); ok && r.Code == 0 {
			macs, ips = parseIfconfig(r.Out)
		}
	}
	f.MacAddresses, f.IpAddresses = uniqSorted(macs), uniqSorted(ips)
}

func uniqSorted(in []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, s := range in {
		if s != "" && !seen[s] {
			seen[s] = true
			out = append(out, s)
		}
	}
	sort.Strings(out)
	return out
}

// parseIPLinkMACs reads `ip -o link show up`: "2: eth0: <...> ... link/ether aa:bb:.. brd ...".
func parseIPLinkMACs(out string) []string {
	var macs []string
	for _, line := range strings.Split(out, "\n") {
		fs := strings.Fields(line)
		if len(fs) < 2 || virtualCard.MatchString(strings.TrimSuffix(strings.SplitN(fs[1], "@", 2)[0], ":")) {
			continue
		}
		for i, w := range fs {
			if w == "link/ether" && i+1 < len(fs) {
				if m, ok := NormalizeMAC(fs[i+1]); ok {
					macs = append(macs, m)
				}
			}
		}
	}
	return macs
}

// parseIPAddrIPs reads `ip -o -4 addr show up`: "2: eth0    inet 192.168.1.5/24 ...".
func parseIPAddrIPs(out string) []string {
	var ips []string
	for _, line := range strings.Split(out, "\n") {
		fs := strings.Fields(line)
		if len(fs) < 4 || virtualCard.MatchString(fs[1]) {
			continue
		}
		for i, w := range fs {
			if w == "inet" && i+1 < len(fs) {
				if ip, ok := PrivateIPv4(strings.SplitN(fs[i+1], "/", 2)[0]); ok {
					ips = append(ips, ip)
				}
			}
		}
	}
	return ips
}

// parseMACIPLines reads "aa-bb-..|ip1,ip2" lines (Windows).
func parseMACIPLines(out string) (macs, ips []string) {
	for _, line := range strings.Split(out, "\n") {
		m, rest, ok := strings.Cut(strings.TrimSpace(line), "|")
		if !ok {
			continue
		}
		if mac, ok := NormalizeMAC(m); ok {
			macs = append(macs, mac)
		}
		for _, p := range strings.Split(rest, ",") {
			if ip, ok := PrivateIPv4(p); ok {
				ips = append(ips, ip)
			}
		}
	}
	return macs, ips
}

// parseIfconfig reads macOS `ifconfig`: blocks "en0: flags=..." with "ether" and "inet" lines;
// only en* cards count (Wi-Fi and Ethernet).
func parseIfconfig(out string) (macs, ips []string) {
	var card string
	for _, line := range strings.Split(out, "\n") {
		if line != "" && line[0] != ' ' && line[0] != '\t' {
			card, _, _ = strings.Cut(line, ":")
			continue
		}
		if !strings.HasPrefix(card, "en") {
			continue
		}
		fs := strings.Fields(line)
		if len(fs) >= 2 {
			switch fs[0] {
			case "ether":
				if m, ok := NormalizeMAC(fs[1]); ok {
					macs = append(macs, m)
				}
			case "inet":
				if ip, ok := PrivateIPv4(fs[1]); ok {
					ips = append(ips, ip)
				}
			}
		}
	}
	return macs, ips
}
