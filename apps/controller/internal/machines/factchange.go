package machines

import (
	"fmt"
	"reflect"
	"strings"
)

// factChanges says in plain words what changed between two reports from a
// machine. It returns nothing when only values that move all the time changed
// (free disk space, the time of the check), so a report every few minutes does
// not write an audit row each time. The words are the audit sentence of a
// machine row, for example "Docker stopped".
func factChanges(oldF Facts, oldB []Backend, newF Facts, newB []Backend) []string {
	var out []string
	oldByName := map[string]Backend{}
	for _, b := range oldB {
		oldByName[b.Name] = b
	}
	seen := map[string]bool{}
	for _, b := range newB {
		seen[b.Name] = true
		o, had := oldByName[b.Name]
		label := backendLabel(b.Name)
		switch {
		case !had && b.Present:
			out = append(out, label+" was found")
		case !had:
		case !o.Present && b.Present:
			out = append(out, label+" was installed")
		case o.Present && !b.Present:
			out = append(out, label+" was removed")
		case o.Usable && !b.Usable:
			out = append(out, label+" stopped")
		case !o.Usable && b.Usable:
			out = append(out, label+" is running again")
		case o.Version != b.Version && b.Version != "":
			out = append(out, label+" updated to "+b.Version)
		}
	}
	for _, o := range oldB {
		if !seen[o.Name] && o.Present {
			out = append(out, backendLabel(o.Name)+" was removed")
		}
	}
	if oldF.AgentVersion != newF.AgentVersion && newF.AgentVersion != "" {
		out = append(out, "agent updated to "+newF.AgentVersion)
	}
	if oldF.OSVersion != newF.OSVersion || oldF.OSName != newF.OSName {
		out = append(out, "system updated to "+strings.TrimSpace(newF.OSName+" "+newF.OSVersion))
	}
	if hw := hardwareChanges(oldF, newF); len(hw) > 0 {
		out = append(out, "hardware changed ("+strings.Join(hw, ", ")+")")
	}
	if oldF.HostName != newF.HostName && newF.HostName != "" {
		out = append(out, fmt.Sprintf("computer name changed to %s", newF.HostName))
	}
	return out
}

// hardwareChanges names the hardware fields that differ. The memory a system
// reports moves a little between boots (firmware and drivers keep a part), so a
// change under one percent is not one (CRSP943).
func hardwareChanges(oldF, newF Facts) []string {
	var out []string
	if oldF.Cores != newF.Cores {
		out = append(out, "processor cores")
	}
	if oldF.Threads != newF.Threads {
		out = append(out, "processor threads")
	}
	if d := oldF.MemoryBytes - newF.MemoryBytes; max(d, -d) > oldF.MemoryBytes/100 {
		out = append(out, "memory")
	}
	if oldF.DiskTotalBytes != newF.DiskTotalBytes {
		out = append(out, "disk size")
	}
	if !reflect.DeepEqual(oldF.GPUs, newF.GPUs) {
		out = append(out, "graphics cards")
	}
	if oldF.WSL != newF.WSL {
		out = append(out, "WSL settings")
	}
	return out
}

func backendLabel(name string) string {
	switch strings.ToLower(name) {
	case "docker":
		return "Docker"
	case "podman":
		return "Podman"
	case "":
		return "A backend"
	}
	return strings.ToUpper(name[:1]) + name[1:]
}

// factsSentence is the audit sentence of a machine row: "GameRoomPC: Docker stopped".
func factsSentence(machineName string, changes []string) string {
	return machineName + ": " + strings.Join(changes, ", ")
}
