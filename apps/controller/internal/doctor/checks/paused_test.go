package checks

import (
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// CRSP712 (doctor R5.69): a paused or draining runner has its listener stopped
// on purpose, so GitHub lists it offline. No check calls that a fault.
func TestPausedRunnerIsNotOffline(t *testing.T) {
	g := newGH()
	g.runners["o/r"] = []github.Runner{{ID: 101, Name: "crsp-held", Status: "offline"}}
	for _, state := range []string{"paused", "draining"} {
		r := persistent("r1", "crsp-held")
		r.GitHubRunnerID, r.State = 101, state
		env := doctor.Env{GitHub: g, Fleet: &fleet{machines: []doctor.Machine{healthyMachine()}, runners: []doctor.Runner{r}}}
		for _, check := range []string{"runner.registered", "runner.service", "runner.listener"} {
			fs := run(t, env, check)
			if len(fs) != 1 || fs[0].Severity != doctor.Info || fs[0].Subject.Name != "crsp-held" {
				t.Fatalf("%s %s: %+v", state, check, fs)
			}
			if strings.Contains(strings.ToLower(fs[0].Title), "offline") || strings.Contains(fs[0].Title, "not registered") {
				t.Errorf("%s %s: title %q", state, check, fs[0].Title)
			}
		}
	}
	// The same record, not held, is still a failure: the check did not go quiet.
	r := persistent("r1", "crsp-held")
	r.GitHubRunnerID = 101
	fs := run(t, doctor.Env{GitHub: g, Fleet: &fleet{machines: []doctor.Machine{healthyMachine()}, runners: []doctor.Runner{r}}}, "runner.registered")
	if len(fs) != 1 || fs[0].Severity != doctor.Fail {
		t.Fatalf("not held: %+v", fs)
	}
}

// A drained machine is paused: online is fine, and an agent that does not
// answer is info and skip, never "offline" and never a failure.
func TestDrainedMachineIsNotOffline(t *testing.T) {
	m := healthyMachine()
	m.State = "drained"
	gone := healthyMachine()
	gone.ID, gone.Name, gone.State, gone.Online = "m2", "beta", "drained", false
	gone.LastSeen = now.Add(-10 * time.Minute)
	env := doctor.Env{Fleet: &fleet{machines: []doctor.Machine{m, gone}}}
	for _, f := range run(t, env, "machine.online") {
		if f.Severity == doctor.Fail || (f.Subject.Name == "beta" && (f.Severity != doctor.Info || strings.Contains(f.Title, "offline"))) {
			t.Errorf("machine.online: %+v", f)
		}
	}
	for _, f := range run(t, env, "machine.load.fresh") {
		if f.Subject.Name == "beta" && (f.Severity != doctor.Skip || strings.Contains(f.Title, "offline")) {
			t.Errorf("machine.load.fresh: %+v", f)
		}
	}
}
