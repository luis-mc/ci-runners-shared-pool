package doctor

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

type affFleet struct {
	ms []Machine
	rs []Runner
	ps []Repository
}

func (f affFleet) Machines(context.Context) ([]Machine, error)        { return f.ms, nil }
func (f affFleet) Runners(context.Context) ([]Runner, error)          { return f.rs, nil }
func (f affFleet) Repositories(context.Context) ([]Repository, error) { return f.ps, nil }
func (f affFleet) Services(context.Context, string) ([]OSService, error) {
	return nil, nil
}

func TestComputeAffects(t *testing.T) {
	ms := []Machine{{ID: "m1"}, {ID: "m2"}, {ID: "m3", State: "removing"}}
	rs := []Runner{
		{ID: "r1", Name: "n1", MachineID: "m1", Scope: github.RunnerScope{Owner: "o", Repo: "a"}},
		{ID: "r2", Name: "n2", MachineID: "m1", Scope: github.RunnerScope{Organization: "org"}},
		{ID: "r3", Name: "n3", MachineID: "m2", Scope: github.RunnerScope{Owner: "o", Repo: "b"}},
		{ID: "r4", Name: "n4", MachineID: "m3", Scope: github.RunnerScope{Owner: "o", Repo: "a"}},
	}
	ps := []Repository{
		{ID: 1, FullName: "o/a", Owner: "o", Name: "a"},
		{ID: 2, FullName: "o/b", Owner: "o", Name: "b", Where: "crsp"},
		{ID: 3, FullName: "ORG/c", Owner: "ORG", Name: "c"},
		{ID: 4, FullName: "org/d", Owner: "org", Name: "d", Where: "hosted"},
	}
	mach := func(id string, sev Severity) Finding {
		return Finding{Check: "machine.disk", Subject: Subject{Kind: "machine", ID: id, Name: id}, Severity: sev}
	}
	cases := []struct {
		name string
		f    Finding
		want string
	}{
		{"machine with repo and org runners", mach("m1", Fail), "repository:ORG/c,repository:o/a,runner:n1,runner:n2"},
		{"machine with one runner", mach("m2", Warn), "repository:o/b,runner:n3"},
		{"machine being removed", mach("m3", Fail), ""},
		{"ok finding", mach("m1", OK), ""},
		{"info finding", mach("m1", Info), ""},
		{"skip finding", mach("m1", Skip), ""},
		{"runner finding", Finding{Check: "runner.service", Subject: Subject{Kind: "runner", ID: "r2"}, Severity: Fail}, "repository:ORG/c"},
		{"repository finding", Finding{Check: "repo.vars", Subject: Subject{Kind: "repository", ID: "1"}, Severity: Fail}, ""},
		{"set by the check", Finding{Check: "x", Subject: Subject{Kind: "machine", ID: "m1"}, Severity: Fail, Affects: []Subject{{Kind: "repository", ID: "9", Name: "z"}}}, "repository:z"},
	}
	for _, c := range cases {
		got := ComputeAffects(context.Background(), Env{Fleet: affFleet{ms, rs, ps}}, []Finding{c.f})
		var names []string
		for _, a := range got[0].Affects {
			names = append(names, a.Kind+":"+a.Name)
		}
		if strings.Join(names, ",") != c.want {
			t.Errorf("%s: affects = %v, want %s", c.name, names, c.want)
		}
	}
}

func TestRedactCoversSaw(t *testing.T) {
	tok := "gh" + "p_" + strings.Repeat("a", 24)
	f := redactFinding(Finding{Saw: "failed with " + tok})
	if strings.Contains(f.Saw, tok) {
		t.Fatalf("saw not redacted: %q", f.Saw)
	}
}
