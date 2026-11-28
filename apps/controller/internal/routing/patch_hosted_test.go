package routing_test

import (
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/routing"
)

// CRSP407 (D174): a job that names a GitHub-hosted runner moves to crsp only: no
// hosted fallback. The OS comes from the literal.
func TestMakePatchMovesHostedLiteralsToCrspOnly(t *testing.T) {
	cases := []struct{ name, in, want string }{
		{"windows-latest", "windows-latest", "${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_WINDOWS) }}"},
		{"ubuntu-latest", "ubuntu-latest", "${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_LINUX) }}"},
		{"ubuntu with version", "ubuntu-24.04", "${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_LINUX) }}"},
		{"macos with version", "macos-14", "${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_MACOS) }}"},
		{"list form", "[ubuntu-latest]", "${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_LINUX) }}"},
		{"quoted", "'windows-2022'", "${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_WINDOWS) }}"},
		{"already patched", "${{ fromJSON(vars.CRSP_JOB || vars.CRSP_RUNS_ON_WINDOWS) }}", ""},
		{"matrix", "${{ matrix.os }}", ""},
		{"input", "${{ inputs.os }}", ""},
		{"self-hosted list", "[self-hosted, linux]", ""},
		{"hosted and label", "[ubuntu-latest, extra]", ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			wf := "jobs:\n  job:\n    runs-on: " + c.in + "  # keep\n"
			p := routing.MakePatch(map[string][]byte{"w.yml": []byte(wf)})
			if c.want == "" {
				if !p.Empty() || len(p.Hosted) != 0 || p.HostedNote() != "" {
					t.Fatalf("changed %+v", p)
				}
				return
			}
			if p.Empty() || len(p.Hosted) != 1 || !p.Files[0].Changes[0].Hosted {
				t.Fatalf("patch %+v", p)
			}
			if got, want := string(p.Files[0].New), "jobs:\n  job:\n    runs-on: "+c.want+"  # keep\n"; got != want {
				t.Fatalf("got\n%s\nwant\n%s", got, want)
			}
			if !strings.Contains(p.HostedNote(), "no longer run on GitHub-hosted runners") {
				t.Fatalf("note %q", p.HostedNote())
			}
			if again := routing.MakePatch(map[string][]byte{"w.yml": p.Files[0].New}); !again.Empty() {
				t.Fatalf("not idempotent: %+v", again)
			}
			if r := routing.Routed(map[string][]byte{"w.yml": p.Files[0].New}); len(r) != 1 {
				t.Fatalf("patched job not routed: %+v", r)
			}
		})
	}
}

// CRSP407: a hosted literal on a block list is left and named.
func TestMakePatchLeavesMultiLineHostedAndNamesIt(t *testing.T) {
	p := routing.MakePatch(map[string][]byte{"w.yml": []byte("jobs:\n  job:\n    runs-on:\n      - ubuntu-latest\n")})
	if !p.Empty() || len(p.Skipped) != 1 || !strings.HasSuffix(p.Skipped[0], ": job") {
		t.Fatalf("patch %+v", p)
	}
}
