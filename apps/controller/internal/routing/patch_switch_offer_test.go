package routing_test

import (
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/routing"
)

// LOOK117: the switch offer lists only runs-on lines whose resolved labels do
// not reach crsp.
const ciRunsOn = "${{ fromJSON(vars.CI_RUNS_ON || '\"ubuntu-latest\"') }}"

func offerFiles(lines ...string) map[string][]byte {
	return map[string][]byte{"w.yml": []byte("jobs:\n" + strings.Join(lines, "\n") + "\n")}
}

func offerJob(key, runsOn string) string { return "  " + key + ":\n    runs-on: " + runsOn }

func TestSwitchOfferVariableRoutedToCrspIsNotOffered(t *testing.T) {
	vars := map[string]string{"CI_RUNS_ON": `["self-hosted","linux","crsp-home"]`}
	p := routing.MakePatchWith(offerFiles(offerJob("build", ciRunsOn), offerJob("test", ciRunsOn)), vars)
	if !p.Empty() || len(p.Skipped) != 0 {
		t.Fatalf("offered %+v", p)
	}
	// Variable names compare without case.
	if p := routing.MakePatchWith(offerFiles(offerJob("build", ciRunsOn)), map[string]string{"ci_runs_on": `["self-hosted","crsp-home"]`}); !p.Empty() {
		t.Fatalf("offered %+v", p)
	}
}

func TestSwitchOfferLiteralHostedIsOffered(t *testing.T) {
	vars := map[string]string{"CI_RUNS_ON": `["self-hosted","linux","crsp-home"]`}
	p := routing.MakePatchWith(offerFiles(offerJob("build", "ubuntu-latest")), vars)
	if p.Empty() || len(p.Files[0].Changes) != 1 || !p.Files[0].Changes[0].Hosted {
		t.Fatalf("not offered %+v", p)
	}
}

func TestSwitchOfferVariableResolvingToHostedIsOffered(t *testing.T) {
	for name, vars := range map[string]map[string]string{
		"hosted value":          {"CI_RUNS_ON": `"ubuntu-latest"`},
		"hosted list":           {"CI_RUNS_ON": `["ubuntu-24.04"]`},
		"unset, hosted default": {},
		"empty value":           {"CI_RUNS_ON": " "},
	} {
		t.Run(name, func(t *testing.T) {
			p := routing.MakePatchWith(offerFiles(offerJob("build", ciRunsOn)), vars)
			if p.Empty() || len(p.Files[0].Changes) != 1 {
				t.Fatalf("not offered %+v", p)
			}
		})
	}
}

func TestSwitchOfferMixedCountsOnlyHostedLines(t *testing.T) {
	vars := map[string]string{"CI_RUNS_ON": `["self-hosted","linux","crsp-home"]`}
	p := routing.MakePatchWith(offerFiles(offerJob("build", ciRunsOn), offerJob("lint", "ubuntu-latest"), offerJob("docs", "windows-latest"), offerJob("self", "[self-hosted, linux]")), vars)
	if p.Empty() || len(p.Files) != 1 {
		t.Fatalf("patch %+v", p)
	}
	var jobs []string
	for _, c := range p.Files[0].Changes {
		jobs = append(jobs, c.Job)
	}
	if got := strings.Join(jobs, ","); got != "lint,docs" {
		t.Fatalf("offered %s", got)
	}
}

// Without the variables (not read) every routed job stays in the patch, as before.
func TestSwitchOfferWithoutVariablesKeepsRoutedJobs(t *testing.T) {
	p := routing.MakePatchWith(offerFiles(offerJob("build", ciRunsOn)), nil)
	if p.Empty() {
		t.Fatal("routed job dropped without variables")
	}
}

// CRSP638: "reaches crsp" means some crsp runner carries every label: a job
// routed to the old pool's label is switched, one that a runner carries is not.
func TestSwitchPatchRoutesOldPoolLabelJob(t *testing.T) {
	runners := [][]string{{"crsp-home", "linux", "x64"}}
	old := map[string]string{"CI_RUNS_ON": `["self-hosted","linux","pool-main"]`}
	if p := routing.MakePatchForRunners(offerFiles(offerJob("build", ciRunsOn)), old, runners); p.Empty() {
		t.Fatal("old pool label job left out of the switch")
	}
	ok := map[string]string{"CI_RUNS_ON": `["self-hosted","linux","crsp-home"]`}
	if p := routing.MakePatchForRunners(offerFiles(offerJob("build", ciRunsOn)), ok, runners); !p.Empty() {
		t.Fatalf("job a runner carries was offered: %+v", p)
	}
	// Without the runner sets the old rule stays.
	if p := routing.MakePatchForRunners(offerFiles(offerJob("build", ciRunsOn)), old, nil); !p.Empty() {
		t.Fatalf("old rule changed: %+v", p)
	}
}
