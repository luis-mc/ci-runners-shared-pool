package checks

import (
	"context"
	"fmt"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

const giBytes = float64(1 << 30)

// machinePoolMemory: the configured pool memory and the `.wslconfig` cap must
// both fit in what is left of the PC after its own use, total memory less the
// measured 7-day p95 of everything that is not the pool (machines R5.68,
// OPS61). Nothing is said while fewer than 24 hours are measured, or when the
// machine has neither a pool size nor a cap. A cap above the room is changed by
// hand: crsp writes `.wslconfig` only with the owner's approval, which the
// console cannot take yet (CRSP975).
func machinePoolMemory(ctx context.Context, env doctor.Env) []doctor.Finding {
	ms, out := scopedMachines(ctx, env, "machine.pool.memory")
	for _, m := range ms {
		p := m.PoolMemory
		// The controller's verdict knows the pool, not the cap: a cap above the room warns whatever it says.
		capOver := p.TotalBytes > 0 && p.HostReady && p.WSLCapBytes > 0 && p.WSLCapBytes > p.TotalBytes-p.HostP95Bytes
		if p.Verdict != nil && !capOver {
			// LOOK496: the controller's own pool-size check decides, the same as the Runners tab.
			if p.TotalBytes <= 0 || p.PoolGiB <= 0 || !p.Verdict.Known {
				continue
			}
			if !isOnline(env, m) {
				out = append(out, offlineSkip("machine.pool.memory", m))
				continue
			}
			out = append(out, poolVerdictFinding(m, p))
			continue
		}
		if p.TotalBytes <= 0 || !p.HostReady || (p.PoolGiB <= 0 && p.WSLCapBytes <= 0) {
			continue
		}
		if !isOnline(env, m) {
			out = append(out, offlineSkip("machine.pool.memory", m))
			continue
		}
		room := (float64(p.TotalBytes) - float64(p.HostP95Bytes)) / giBytes
		hostGiB := float64(p.HostP95Bytes) / giBytes
		totalGiB := float64(p.TotalBytes) / giBytes
		f := doctor.Finding{Check: "machine.pool.memory", Subject: machineSubject(m)}
		var over []string
		if p.PoolGiB > room && (p.Verdict == nil || p.Verdict.Known && !p.Verdict.OK) {
			over = append(over, fmt.Sprintf("the pool is %.1f GiB", p.PoolGiB))
		}
		if capGiB := float64(p.WSLCapBytes) / giBytes; p.WSLCapBytes > 0 && capGiB > room {
			over = append(over, fmt.Sprintf("the WSL memory cap in .wslconfig is %.1f GiB", capGiB))
		}
		if len(over) == 0 {
			f.Severity, f.Title = doctor.OK, "The pool on "+m.Name+" leaves room for the PC"
			out = append(out, f)
			continue
		}
		f.Severity = doctor.Warn
		f.Saw = fmt.Sprintf("%s: %s, but the PC can spare %.1f GiB of its %.1f GiB.", m.Name, joinAnd(over), room, totalGiB)
		f.Title = "The pool on " + m.Name + " is bigger than the PC can spare"
		f.Detail = fmt.Sprintf("On %s, %s. Windows and the programs of the PC use up to %.1f GiB (p95, 7 days) of its %.1f GiB, so the pool and the WSL cap should stay at or below %.1f GiB. A change to .wslconfig applies after WSL restarts.",
			m.Name, joinAnd(over), hostGiB, totalGiB, room)
		f.Fix = doctor.Fix{
			Text: "Open the Machine page: the Pool size section shows the recommended size.",
			Link: machineLink(m),
		}
		if capOver {
			f.Fix.Text = fmt.Sprintf("Change the limit by hand: set memory=%dGB or less under [wsl2] in .wslconfig, then run wsl --shutdown when no job runs. The console cannot do this yet.", max(int(room), 1))
		}
		out = append(out, f)
	}
	return out
}

// poolVerdictFinding is the finding of the controller's pool-size verdict. Its one action opens the machine's
// settings, where the pool size is set.
func poolVerdictFinding(m doctor.Machine, p doctor.PoolMemory) doctor.Finding {
	f := doctor.Finding{Check: "machine.pool.memory", Subject: machineSubject(m)}
	if p.Verdict.OK {
		f.Severity, f.Title = doctor.OK, "The pool on "+m.Name+" leaves room for the PC"
		return f
	}
	f.Severity = doctor.Warn
	f.Title = "The pool on " + m.Name + " is bigger than the PC can spare"
	f.Saw = fmt.Sprintf("%s: the pool is %.1f GiB, and the PC can spare %.1f GiB.", m.Name, p.PoolGiB, p.Verdict.RoomGiB)
	f.Detail = p.Verdict.Reason
	f.Fix = doctor.Fix{
		Text:   "Open the machine settings: the Pool size section shows the recommended size.",
		Link:   machineLink(m) + "?tab=settings",
		Button: "Open " + m.Name + " settings",
	}
	return f
}

func joinAnd(xs []string) string {
	if len(xs) == 2 {
		return xs[0] + " and " + xs[1]
	}
	return xs[0]
}
