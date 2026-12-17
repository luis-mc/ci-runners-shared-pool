package agent

import (
	"strings"
)

// Guest checks (LOOK432, console port T6; owner decisions D801, D810). A machine that is a Proxmox guest runs
// Docker and KVM jobs only when one Proxmox option is set: Nesting and keyctl on a container, processor type host
// on a virtual machine. crsp does not set it through the Proxmox API (D810); the agent reads whether it is set so the
// console can name the one setting that is missing. Everything here reads only and goes through Sys, so a test feeds it.

// Virt is what `systemd-detect-virt` says the machine runs on.
type Virt string

// Virt values the checks tell apart.
const (
	VirtNone      Virt = ""      // bare metal, or not known
	VirtContainer Virt = "lxc"   // a Proxmox LXC container (also lxc-libvirt)
	VirtVM        Virt = "kvm"   // a QEMU/KVM virtual machine, the Proxmox VM
	VirtOther     Virt = "other" // another container or hypervisor (docker, wsl, vmware ...)
)

// Tri is a check that can fail to know.
type Tri int

// Tri values.
const (
	Unknown Tri = iota // the check could not run
	Yes
	No
)

// GuestChecks is what the agent reports about the guest it runs in.
type GuestChecks struct {
	Virt Virt `json:"virt"`
	// Nesting is the LXC option "Nesting" (the container's AppArmor profile allows nested containers). Container only.
	Nesting Tri `json:"nesting"`
	// Keyctl is the LXC option "keyctl" (the keyctl system call is allowed). Container only.
	Keyctl Tri `json:"keyctl"`
	// CPUHost is "processor type host" of a VM: the guest sees the real CPU model and its virtualization flag. VM only.
	CPUHost Tri `json:"cpu_host"`
	// KVM is whether /dev/kvm can be opened for reading and writing (a KVM job can run here).
	KVM Tri `json:"kvm"`
}

// SettingHint names the one Proxmox setting this guest still needs, in the words of the console (D810), or "" when it
// needs none or is no Proxmox guest. Unknown results name the setting too: the person sets it once and presses Check again.
func (g GuestChecks) SettingHint() string {
	switch g.Virt {
	case VirtContainer:
		if g.Nesting != Yes || g.Keyctl != Yes {
			return "Nesting and keyctl"
		}
	case VirtVM:
		if g.CPUHost != Yes {
			return "Processor type host"
		}
	}
	return ""
}

// CheckGuest reads the guest checks. It never changes anything.
func CheckGuest(sys Sys) GuestChecks {
	g := GuestChecks{KVM: kvmCapable(sys)}
	if sys.GOOS() != "linux" {
		return g
	}
	g.Virt = detectVirt(sys)
	switch g.Virt {
	case VirtContainer:
		g.Nesting = lxcNesting(sys)
		g.Keyctl = lxcKeyctl(sys)
	case VirtVM:
		g.CPUHost = vmCPUHost(sys)
	}
	return g
}

// kvmCapable reports /dev/kvm: Linux opens the device; a Mac and Windows cannot run a KVM job natively (Windows
// reports it through the WSL check of the machine report).
func kvmCapable(sys Sys) Tri {
	if sys.GOOS() != "linux" {
		return Unknown
	}
	if sys.ReadWritable("/dev/kvm") {
		return Yes
	}
	return No
}

// detectVirt runs systemd-detect-virt. A missing tool or "none" is VirtNone.
func detectVirt(sys Sys) Virt {
	res, ok := sys.Run([]string{"systemd-detect-virt"})
	if !ok {
		return VirtNone
	}
	switch strings.TrimSpace(res.Out) {
	case "lxc", "lxc-libvirt":
		return VirtContainer
	case "kvm", "qemu":
		return VirtVM
	case "", "none":
		return VirtNone
	}
	return VirtOther
}

// lxcNesting reads the container's AppArmor profile: Proxmox gives "lxc-container-default-with-nesting" when
// Nesting is on and "lxc-container-default-cgns" when it is off. No AppArmor profile means no answer.
func lxcNesting(sys Sys) Tri {
	for _, p := range []string{"/proc/self/attr/current", "/proc/1/attr/current"} {
		raw, err := sys.ReadFile(p)
		if err != nil {
			continue
		}
		switch profile := strings.TrimSpace(raw); {
		case strings.Contains(profile, "with-nesting"):
			return Yes
		case strings.Contains(profile, "lxc-container-default"):
			return No
		}
	}
	return Unknown
}

// lxcKeyctl runs `keyctl show @s`: the system call answers when the keyctl option is on and is refused when it is off.
func lxcKeyctl(sys Sys) Tri {
	res, ok := sys.Run([]string{"keyctl", "show", "@s"})
	if !ok {
		return Unknown
	}
	if res.Code == 0 {
		return Yes
	}
	out := strings.ToLower(res.Out)
	if strings.Contains(out, "operation not permitted") || strings.Contains(out, "function not implemented") {
		return No
	}
	return Unknown
}

// vmCPUHost reads the first CPU model: a VM with the default processor type shows "QEMU Virtual CPU" or a
// generic "kvm64" model, and one set to host shows the real CPU. x86 only; other CPUs give no answer.
func vmCPUHost(sys Sys) Tri {
	raw, err := sys.ReadFile("/proc/cpuinfo")
	if err != nil || !strings.Contains(raw, "model name") {
		return Unknown
	}
	for _, line := range strings.Split(raw, "\n") {
		k, v, found := strings.Cut(line, ":")
		if !found || strings.TrimSpace(k) != "model name" {
			continue
		}
		m := strings.ToLower(v)
		for _, generic := range []string{"qemu virtual cpu", "common kvm", "kvm64", "qemu64", "kvm32"} {
			if strings.Contains(m, generic) {
				return No
			}
		}
		return Yes
	}
	return Unknown
}
