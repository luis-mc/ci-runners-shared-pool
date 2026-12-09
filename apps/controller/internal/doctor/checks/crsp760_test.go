package checks

import (
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

func TestRunnerLabelsExpected(t *testing.T) {
	m := doctor.Machine{ID: "m", Name: "box", OS: "linux", Online: true, LastSeen: now}
	rn := func(labels ...string) doctor.Runner {
		return doctor.Runner{ID: "r1", Name: "crsp-box-1", MachineID: "m", Kind: "persistent", InstallationID: 7,
			Scope: github.RunnerScope{Owner: "o", Repo: "r"}, Labels: labels, GitHubRunnerID: 5}
	}
	cases := []struct {
		name string
		have []string
		want doctor.Severity
		saw  bool
	}{
		{"same", []string{"self-hosted", "linux", "crsp-home"}, doctor.OK, false},
		{"same, other case and order", []string{"Linux", "crsp-home", "self-hosted"}, doctor.OK, false},
		{"label missing", []string{"self-hosted", "linux"}, doctor.Fail, true},
		{"label extra", []string{"self-hosted", "linux", "crsp-home", "big"}, doctor.Warn, true},
		{"label swapped", []string{"self-hosted", "windows", "crsp-home"}, doctor.Fail, true},
	}
	for _, c := range cases {
		g := newGH()
		g.runners["o/r"] = []github.Runner{{ID: 5, Name: "crsp-box-1", Status: "online", Labels: c.have}}
		env := doctor.Env{GitHub: g, Fleet: &fleet{machines: []doctor.Machine{m}, runners: []doctor.Runner{rn("self-hosted", "linux", "crsp-home")}}}
		fs := run(t, env, "runner.labels.expected")
		if len(fs) != 1 || fs[0].Severity != c.want {
			t.Errorf("%s: %+v", c.name, fs)
			continue
		}
		f := fs[0]
		if (f.Saw != "") != c.saw {
			t.Errorf("%s: saw = %q", c.name, f.Saw)
		}
		if c.want != doctor.OK && (f.Fix.What == "" || f.Fix.Target != "crsp-box-1" || f.Fix.Command != "") {
			t.Errorf("%s: fix = %+v", c.name, f.Fix)
		}
	}
	// GitHub does not list the runner: runner.registered owns that finding.
	g := newGH()
	env := doctor.Env{GitHub: g, Fleet: &fleet{machines: []doctor.Machine{m}, runners: []doctor.Runner{rn("self-hosted")}}}
	if fs := run(t, env, "runner.labels.expected"); len(fs) != 0 {
		t.Errorf("unlisted runner: %+v", fs)
	}
	// GitHub down: skip, not a wrong-label claim.
	g = newGH()
	g.runnerErr = github.ErrUnavailable
	env = doctor.Env{GitHub: g, Fleet: &fleet{machines: []doctor.Machine{m}, runners: []doctor.Runner{rn("self-hosted")}}}
	if fs := run(t, env, "runner.labels.expected"); len(fs) != 1 || fs[0].Severity != doctor.Skip {
		t.Errorf("github down: %+v", fs)
	}
}

// A machine finding that is not ok names the facts crsp read, and the
// repositories whose jobs run there (CRSP760).
func TestMachineFindingsCarrySawAndAffects(t *testing.T) {
	gb := int64(1) << 30
	free, total := 6*gb, 100*gb
	old := doctor.Machine{ID: "m", Name: "box", OS: "linux", Online: false, LastSeen: now.Add(-time.Hour)}
	low := doctor.Machine{ID: "m", Name: "box", OS: "linux", Online: true, LastSeen: now, DiskFreeBytes: &free, DiskTotalBytes: &total}
	capFailed := doctor.Machine{ID: "m", Name: "box", OS: "windows", Online: true, LastSeen: now, CPUCap: &doctor.CPUCap{State: "failed", WantedPct: 50}}
	rs := []doctor.Runner{
		{ID: "r1", Name: "crsp-box-1", MachineID: "m", Kind: "persistent", Scope: github.RunnerScope{Owner: "o", Repo: "a"}},
		{ID: "r2", Name: "crsp-box-2", MachineID: "m", Kind: "persistent", Scope: github.RunnerScope{Organization: "org"}},
	}
	repos := []doctor.Repository{repo(1, "o/a", nil), repo(2, "o/b", nil), repo(3, "org/c", nil), repo(4, "org/d", nil)}
	repos[3].Where = "hosted"
	cases := []struct {
		name  string
		m     doctor.Machine
		check string
		saw   string
	}{
		{"offline", old, "machine.online", "did not answer for"},
		{"disk low", low, "machine.disk", "94% full, 6 GB free"},
		{"cpu cap", capFailed, "machine.cpucap", "50% CPU cap"},
	}
	for _, c := range cases {
		env := doctor.Env{Fleet: &fleet{machines: []doctor.Machine{c.m}, runners: rs, repos: repos}}
		fs := run(t, env, c.check)
		if len(fs) != 1 || !strings.Contains(fs[0].Saw, c.saw) {
			t.Errorf("%s: %+v", c.name, fs)
			continue
		}
		var got []string
		for _, a := range fs[0].Affects {
			got = append(got, a.Kind+":"+a.Name)
		}
		if strings.Join(got, ",") != "repository:o/a,repository:org/c,runner:crsp-box-1,runner:crsp-box-2" {
			t.Errorf("%s: affects = %v", c.name, got)
		}
	}
}
