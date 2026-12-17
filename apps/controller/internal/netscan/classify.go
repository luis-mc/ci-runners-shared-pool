package netscan

import (
	"crypto/sha256"
	"encoding/hex"
	"regexp"
	"strings"
)

// Ports the scan asks. 22 SSH, 445 and 3389 mean a Windows machine, 5985 is Windows remote access (WinRM), 5900 is
// a Mac's screen sharing, 8006 is the Proxmox web page.
const (
	PortSSH     = 22
	PortSMB     = 445
	PortRDP     = 3389
	PortWinRM   = 5985
	PortVNC     = 5900
	PortProxmox = 8006
)

// ScanPorts is every port a probe asks, in order.
var ScanPorts = []int{PortSSH, PortSMB, PortRDP, PortWinRM, PortVNC, PortProxmox}

// ProxmoxMACPrefix is the start of the MAC address Proxmox gives a guest's network card (D801).
const ProxmoxMACPrefix = "BC:24:11"

// Host is what one probe saw at one address.
type Host struct {
	Address string
	Name    string
	// MAC is the hardware address from the local ARP table, as aa:bb:cc:dd:ee:ff; empty when it is not known (another subnet).
	MAC string
	// Open lists the answering ports of ScanPorts.
	Open map[int]bool
	// HostKey is the SSH host key fingerprint seen on port 22, in short form.
	HostKey string
	// OS and Arch are the best guess of the probe: "linux", "macos" or "windows"; "x64" or "arm64" (the contract's names).
	OS, Arch string
	// Virt is what a joined machine's agent read with systemd-detect-virt ("lxc", "kvm" ...), when the pool knows this machine.
	Virt string
	// SettingHint is the one Proxmox setting the agent's guest checks found missing, when the pool knows this machine.
	SettingHint string
	// SettingKnown says the agent answered, so an empty SettingHint means "set".
	SettingKnown bool
	// MachineID is set when the address is a machine of the pool already.
	MachineID string
	// Answered is true when anything answered at all (a ping or an ARP reply), even no useful port.
	Answered bool
}

// ProxmoxKind is D801: a Proxmox host, or a container or VM on one.
type ProxmoxKind string

// ProxmoxKind values.
const (
	ProxmoxNone      ProxmoxKind = ""
	ProxmoxHost      ProxmoxKind = "host"
	ProxmoxContainer ProxmoxKind = "container"
	ProxmoxVM        ProxmoxKind = "vm"
)

// Join is how crsp can reach a machine to add it.
type Join string

// Join values (the contract's FoundJoin).
const (
	JoinSSH           Join = "ssh"
	JoinWindowsRemote Join = "windows-remote"
	JoinNone          Join = "none"
)

// Found is one machine the scan identified.
type Found struct {
	ID          string
	Name        string
	Address     string
	OS          string
	Arch        string
	Join        Join
	MachineID   string
	SSHPrint    string
	Proxmox     ProxmoxKind
	ProxmoxHint string
	RemoteLogin *bool
}

// IsProxmoxMAC says whether mac (any case, : or - between bytes) starts with BC:24:11.
func IsProxmoxMAC(mac string) bool {
	m := strings.ToUpper(strings.ReplaceAll(strings.TrimSpace(mac), "-", ":"))
	return strings.HasPrefix(m, ProxmoxMACPrefix)
}

// Classify turns one probe into a found machine. ok is false for a device crsp cannot run on (a phone, printer or TV):
// those are counted, never listed (D704).
func Classify(h Host) (Found, bool) {
	f := Found{ID: h.idOrAddress(), Name: h.Name, Address: h.Address, OS: h.OS, Arch: h.Arch, MachineID: h.MachineID}
	if f.Name == "" {
		f.Name = h.Address
	}
	if f.OS == "" {
		f.OS = guessOS(h)
	}
	if f.Arch == "" {
		f.Arch = "x64"
		if f.OS == "macos" {
			f.Arch = "arm64" // a Mac found by its ports: nearly all current Macs; the join reads the real one
		}
	}
	switch {
	case h.Open[PortWinRM]:
		f.Join = JoinWindowsRemote
	case h.Open[PortSSH]:
		f.Join = JoinSSH
		f.SSHPrint = h.HostKey
	default:
		f.Join = JoinNone
	}
	if f.OS == "macos" {
		on := h.Open[PortSSH]
		f.RemoteLogin = &on
	}
	f.Proxmox = proxmoxKind(h, f.OS)
	if f.Proxmox == ProxmoxContainer || f.Proxmox == ProxmoxVM {
		f.ProxmoxHint = guestHint(h, f.Proxmox)
	}
	runnable := h.Open[PortSSH] || h.Open[PortWinRM] || h.Open[PortRDP] || h.Open[PortSMB] || h.Open[PortVNC] || h.Open[PortProxmox] ||
		h.MachineID != ""
	return f, runnable
}

// idOrAddress is the stable id of a found machine. A pool machine is pool-<id>. Any other is its host name and a hash
// of its MAC, the key an ignored machine is remembered by (D709); with no name it is the address.
func (h Host) idOrAddress() string {
	if h.MachineID != "" {
		return "pool-" + h.MachineID
	}
	name := strings.Trim(slugRE.ReplaceAllString(strings.ToLower(h.Name), "-"), "-")
	if name == "" {
		name = strings.ReplaceAll(h.Address, ".", "-")
	}
	if h.MAC != "" {
		return name + "-" + macHash(h.MAC)
	}
	return name
}

var slugRE = regexp.MustCompile(`[^a-z0-9]+`)

// macHash is the first 6 hex digits of the SHA-256 of the MAC: enough to tell two machines of one name apart, and the
// MAC itself is not kept.
func macHash(mac string) string {
	m := strings.ToLower(strings.ReplaceAll(strings.TrimSpace(mac), "-", ":"))
	sum := sha256.Sum256([]byte(m))
	return hex.EncodeToString(sum[:])[:6]
}

// guessOS reads the open ports when the probe gave no OS: Windows ports mean Windows, a screen-sharing port without
// the Windows ports means a Mac, anything else is Linux.
func guessOS(h Host) string {
	switch {
	case h.Open[PortRDP] || h.Open[PortSMB] || h.Open[PortWinRM]:
		return "windows"
	case h.Open[PortVNC]:
		return "macos"
	}
	return "linux"
}

// proxmoxKind is D801. The host answers on 8006. A guest has a MAC that starts BC:24:11; systemd-detect-virt, read by the
// agent of a pool machine, says container (lxc) or VM (kvm, qemu). With no agent report a Windows guest is a VM and a
// Linux guest is taken for a container; the machine's own check corrects it once it has joined.
func proxmoxKind(h Host, os string) ProxmoxKind {
	if h.Open[PortProxmox] {
		return ProxmoxHost
	}
	if !IsProxmoxMAC(h.MAC) {
		return ProxmoxNone
	}
	switch strings.ToLower(h.Virt) {
	case "lxc", "lxc-libvirt":
		return ProxmoxContainer
	case "kvm", "qemu":
		return ProxmoxVM
	}
	if os == "windows" {
		return ProxmoxVM
	}
	return ProxmoxContainer
}

// guestHint names the one setting a guest still needs (D810: crsp sets no Proxmox option; it names the setting).
// A joined machine whose agent said the option is set gets none.
func guestHint(h Host, k ProxmoxKind) string {
	if h.SettingKnown && h.SettingHint == "" {
		return ""
	}
	if h.SettingHint != "" {
		return h.SettingHint
	}
	if k == ProxmoxContainer {
		return "Nesting and keyctl"
	}
	return "Processor type host"
}
