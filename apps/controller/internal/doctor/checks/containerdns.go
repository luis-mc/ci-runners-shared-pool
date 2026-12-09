package checks

import (
	"context"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// machine.container.dns: "Container DNS" (CRSP719). The resolver inside each
// pool container answers a name that ends in a CNAME chain and the blob host the
// runner uploads job logs to. Docker Desktop's own resolver times out for those on
// some networks: rustup then cannot download, and job logs never upload. The agent
// probes from inside each container; the finding names the failing names and offers
// one fix that makes the containers again with resolvers that work, and never touches a
// container with a job running. The check only reads.

func machineContainerDNS(ctx context.Context, env doctor.Env) []doctor.Finding {
	if env.ContainerDNS == nil {
		return []doctor.Finding{skip("machine.container.dns", controllerSubject, "Container DNS is not reported", "No agent reports the resolver of its pool containers, so it was not checked.")}
	}
	sts, err := env.ContainerDNS.ContainerDNS(ctx)
	if err != nil {
		return []doctor.Finding{skipFor("machine.container.dns", controllerSubject, "Container DNS", err)}
	}
	var out []doctor.Finding
	for _, s := range sts {
		if !env.InScopeMachine(s.Machine) || len(s.Pools) == 0 {
			continue
		}
		f := doctor.Finding{Check: "machine.container.dns", Subject: machineSubject(s.Machine), Milestone: M1}
		var names []string
		var bad []doctor.ContainerDNSPool
		for _, p := range s.Pools {
			if len(p.Failing) == 0 {
				continue
			}
			bad = append(bad, p)
			for _, n := range p.Failing {
				if !contains(names, n) {
					names = append(names, n)
				}
			}
		}
		if len(bad) == 0 {
			f.Severity, f.Title = doctor.OK, "Containers on "+s.Machine.Name+" resolve names"
			out = append(out, f)
			continue
		}
		f.Severity = doctor.Warn
		f.Title = "Containers on " + s.Machine.Name + " cannot resolve " + strings.Join(names, " and ")
		var pools []string
		for _, p := range bad {
			pools = append(pools, p.Pool)
		}
		f.Saw = plural(len(bad), "pool") + " of " + s.Machine.Name + " cannot resolve " + strings.Join(names, ", ") + "."
		f.Detail = "The resolver of " + strings.Join(pools, ", ") + " gets no answer for " + strings.Join(names, ", ") +
			". Downloads such as rustup fail, and the logs of a job are not uploaded. This computer itself resolves them."
		f.Fix = doctor.Fix{Text: "Make the pool containers again with working DNS. A container with a job running is not touched."}
		out = append(out, f)
	}
	if len(out) == 0 {
		return []doctor.Finding{skip("machine.container.dns", controllerSubject, "No pool container to probe", "No machine has a running pool container, so container DNS was not checked.")}
	}
	return out
}

func contains(list []string, s string) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}
