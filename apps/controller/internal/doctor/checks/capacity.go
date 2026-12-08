package checks

import (
	"context"
	"fmt"
	"sort"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/consolepath"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// WaitSource tells which jobs wait now, by the system they need (CRSP608). The
// assign controller implements it through a thin adapter.
type WaitSource interface {
	// WaitingBySystem counts the jobs that wait now for a runner, keyed by the system they need
	// (linux, macos, windows).
	WaitingBySystem(ctx context.Context) (map[string]int, error)
}

var systemNames = map[string]string{"linux": "Linux", "macos": "macOS", "darwin": "macOS", "windows": "Windows"}

func systemOf(os string) string {
	if os == "darwin" {
		return "macos"
	}
	return os
}

// CapacityChecks is the capacity hint: `assign.capacity`. A finding exists only
// while at least two jobs wait for a system that at most one online machine can
// take (for example 2 macOS jobs wait for the one Mac mini). It says what the
// waiting costs; crsp cannot add a machine for the owner, so it offers no button
// and the steps by hand come first.
func CapacityChecks(src WaitSource) []doctor.Check {
	return []doctor.Check{doctor.NewCheck("assign.capacity", doctor.GroupRepository, M1, false, func(ctx context.Context, env doctor.Env) []doctor.Finding {
		const id = "assign.capacity"
		waiting, err := src.WaitingBySystem(ctx)
		if err != nil {
			return []doctor.Finding{skipFor(id, controllerSubject, "The queue", err)}
		}
		ms, err := env.Fleet.Machines(ctx)
		if err != nil {
			return []doctor.Finding{skipFor(id, controllerSubject, "The machines", err)}
		}
		bySystem := map[string][]doctor.Machine{}
		for _, m := range ms {
			if m.Online && m.State != "removing" {
				bySystem[systemOf(m.OS)] = append(bySystem[systemOf(m.OS)], m)
			}
		}
		systems := make([]string, 0, len(waiting))
		for s := range waiting {
			systems = append(systems, s)
		}
		sort.Strings(systems)
		var out []doctor.Finding
		for _, s := range systems {
			n, have := waiting[s], bySystem[s]
			if n < 2 || len(have) > 1 {
				continue
			}
			name := systemNames[s]
			if name == "" {
				name = strings.ToUpper(s[:1]) + s[1:]
			}
			who := "no online machine"
			if len(have) == 1 {
				who = "the one " + have[0].Name
			}
			out = append(out, doctor.Finding{
				Check: id, Subject: doctor.Subject{Kind: "system", ID: s, Name: name}, Severity: doctor.Warn,
				Title:  fmt.Sprintf("%s jobs wait for %s", name, who),
				Saw:    fmt.Sprintf("%d %s jobs waiting, %d online %s machine(s).", n, name, len(have), name),
				Detail: fmt.Sprintf("%d %s jobs are in line now. The line clears by itself when %s is free. crsp cannot add a machine for you; to shorten it for good, add one.", n, name, who),
				Fix:    doctor.Fix{Text: "Add a " + name + " machine in Setup > Add a machine.", Link: consolepath.AddMachine},
				CapacityHint: &doctor.CapacityHint{WaitingJobs: n,
					Text: fmt.Sprintf("%d jobs wait for %s", n, who)},
			})
		}
		if len(out) == 0 {
			out = append(out, doctor.Finding{Check: id, Subject: controllerSubject, Severity: doctor.OK, Title: "No job waits for a machine that is busy for long"})
		}
		return out
	})}
}
