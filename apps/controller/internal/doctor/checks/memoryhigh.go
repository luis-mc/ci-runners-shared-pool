package checks

import (
	"context"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// machineMemoryHigh: the host's memory has been at 80 % for 5 minutes, or at
// 90 % so that the machine holds new jobs (CRSP978, D331). It names how much is
// WSL, crsp and everything else.
func machineMemoryHigh(ctx context.Context, env doctor.Env) []doctor.Finding {
	const check = "machine.memory.high"
	ms, out := scopedMachines(ctx, env, check)
	for _, m := range ms {
		if !isOnline(env, m) {
			out = append(out, offlineSkip(check, m))
			continue
		}
		if m.Load == nil || !m.Load.MemoryKnown {
			out = append(out, skip(check, machineSubject(m), m.Name+" has no memory figure", "See machine.load.measured."))
			continue
		}
		f := doctor.Finding{Check: check, Subject: machineSubject(m)}
		switch {
		case m.Load.MemoryHold:
			f.Severity, f.Title = doctor.Warn, m.Name+" takes no new jobs: its memory is full"
			f.Detail = "Its memory reached 90 percent. New jobs wait until it is under 85 percent for 2 minutes. Running jobs are not stopped."
		case m.Load.MemoryWarn:
			f.Severity, f.Title = doctor.Warn, "The memory of "+m.Name+" is almost full"
			f.Detail = "It has been at 80 percent or more for 5 minutes. At 90 percent new jobs wait."
		default:
			f.Severity, f.Title = doctor.OK, "The memory of "+m.Name+" is not full"
			out = append(out, f)
			continue
		}
		f.Saw = memorySplit(m)
		f.Fix = doctor.Fix{Text: "Close programs on the PC that you do not need, or wait for the running jobs to finish.", Link: machineLink(m)}
		out = append(out, f)
	}
	return out
}

// memorySplit says who holds the memory. Without the machine's total only the percent is said.
func memorySplit(m doctor.Machine) string {
	total := float64(m.PoolMemory.TotalBytes)
	head := fmt.Sprintf("Memory %.0f%% used", m.Load.MemoryPct)
	if total <= 0 {
		return head + "."
	}
	used := total * m.Load.MemoryPct / 100
	wsl, crsp := float64(m.Load.WSLVMBytes), float64(m.Load.CrspBytes)
	var parts []string
	if wsl > 0 {
		parts = append(parts, fmt.Sprintf("WSL %.1f GB", wsl/giBytes))
	}
	parts = append(parts, fmt.Sprintf("crsp %.1f GB", crsp/giBytes),
		fmt.Sprintf("everything else %.1f GB", max(0, used-wsl-crsp)/giBytes))
	return fmt.Sprintf("%s of %.1f GB: %s.", head, total/giBytes, strings.Join(parts, ", "))
}
