package checks

import (
	"context"
	"fmt"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// GitHubSlowMs is the time over which reaching GitHub is slow: DNS and TLS together (CRSP832).
const GitHubSlowMs = 3000

// machine.github.timing: "Time to GitHub" (CRSP832). The agent measures a DNS lookup and a TLS connect to
// GitHub inside its own process, so a slow resolver or proxy that only a service sees shows up. Over 3 s the
// finding warns. There is no button: the cause is the network of the machine. The check only reads.

func machineGitHubTiming(ctx context.Context, env doctor.Env) []doctor.Finding {
	if env.GitHubTiming == nil {
		return []doctor.Finding{skip("machine.github.timing", controllerSubject, "Time to GitHub is not reported", "No agent reports how long it takes to reach GitHub, so it was not checked.")}
	}
	sts, err := env.GitHubTiming.GitHubTiming(ctx)
	if err != nil {
		return []doctor.Finding{skipFor("machine.github.timing", controllerSubject, "Time to GitHub", err)}
	}
	var out []doctor.Finding
	for _, s := range sts {
		if !env.InScopeMachine(s.Machine) {
			continue
		}
		f := doctor.Finding{Check: "machine.github.timing", Subject: machineSubject(s.Machine), Milestone: M1}
		total := s.DNSMs + s.TLSMs
		switch {
		case s.Error != "":
			f.Severity = doctor.Warn
			f.Title = s.Machine.Name + " cannot reach GitHub from the agent"
			f.Saw = "The agent on " + s.Machine.Name + " could not connect to GitHub: " + s.Error + "."
			f.Detail = "The lookup took " + seconds(s.DNSMs) + " and the secure connection " + seconds(s.TLSMs) + "."
		case total > GitHubSlowMs:
			f.Severity = doctor.Warn
			f.Title = "GitHub is slow to reach from " + s.Machine.Name
			f.Saw = "The agent on " + s.Machine.Name + " took " + seconds(total) + " to look up and connect to GitHub."
			f.Detail = "The lookup took " + seconds(s.DNSMs) + " and the secure connection " + seconds(s.TLSMs) + ". Runner services on this machine go through the same network, so jobs start late."
		default:
			f.Severity, f.Title = doctor.OK, "GitHub is quick to reach from "+s.Machine.Name
		}
		out = append(out, f)
	}
	if len(out) == 0 {
		return []doctor.Finding{skip("machine.github.timing", controllerSubject, "No time to GitHub measured yet", "No agent has measured the time to GitHub yet.")}
	}
	return out
}

func seconds(ms int64) string { return fmt.Sprintf("%.1f s", float64(ms)/1000) }
