package checks

import (
	"context"
	"sort"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/consolepath"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// runnerLabelsExpected: the labels GitHub lists for a runner differ from the
// labels the pool gave it (its type, system and size). A label missing on GitHub
// makes jobs that ask for it skip the runner; an extra label is only a warning
// (CRSP760). Unknown while GitHub does not list the runner.
func runnerLabelsExpected(ctx context.Context, env doctor.Env) []doctor.Finding {
	const id = "runner.labels.expected"
	rs, _, out := persistentRunners(ctx, env, id)
	if len(rs) == 0 {
		return out
	}
	if env.GitHub == nil {
		return append(out, skip(id, controllerSubject, "GitHub is not connected", "Runner labels cannot be checked until the GitHub App is set up."))
	}
	for _, r := range rs {
		s := runnerSubject(r)
		if runnerHeld(r) {
			continue
		}
		list, err := ghRunners(ctx, env, r.InstallationID, r.Scope)
		if err != nil {
			out = append(out, skipFor(id, s, "The runner list of GitHub", err))
			continue
		}
		var have []string
		found := false
		for _, g := range list {
			if (r.GitHubRunnerID != 0 && g.ID == r.GitHubRunnerID) || g.Name == r.Name {
				have, found = g.Labels, true
				break
			}
		}
		if !found {
			continue // runner.registered says it is missing
		}
		missing, extra := diffLabels(r.Labels, have)
		f := doctor.Finding{Check: id, Subject: s}
		switch {
		case len(missing) == 0 && len(extra) == 0:
			f.Severity, f.Title = doctor.OK, r.Name+" carries the labels the pool gave it"
		default:
			f.Severity, f.Title = doctor.Warn, r.Name+" has the wrong labels on GitHub"
			if len(missing) > 0 {
				f.Severity = doctor.Fail
			}
			f.Saw = "GitHub lists " + quote(sortedLower(have)) + " for " + r.Name + ", the pool gave it " + quote(sortedLower(r.Labels)) + "."
			f.Detail = labelDiffText(missing, extra)
			f.Fix = doctor.Fix{Text: "Register the runner again so GitHub gets the labels the pool gave it.", Link: consolepath.PoolRunners,
				What: "Registers the runner again with the labels of its type, system and size.", Target: r.Name}
		}
		out = append(out, f)
	}
	return out
}

func labelDiffText(missing, extra []string) string {
	var parts []string
	if len(missing) > 0 {
		parts = append(parts, "Missing on GitHub: "+quote(missing)+". Jobs that ask for them skip this runner.")
	}
	if len(extra) > 0 {
		parts = append(parts, "Not given by the pool: "+quote(extra)+".")
	}
	return strings.Join(parts, " ")
}

// diffLabels compares label sets without case; "self-hosted" and the system
// labels GitHub adds by itself are not counted as extra.
func diffLabels(want, have []string) (missing, extra []string) {
	w, h := map[string]bool{}, map[string]bool{}
	for _, l := range want {
		w[strings.ToLower(l)] = true
	}
	for _, l := range have {
		h[strings.ToLower(l)] = true
	}
	for l := range w {
		if !h[l] {
			missing = append(missing, l)
		}
	}
	for l := range h {
		if !w[l] {
			extra = append(extra, l)
		}
	}
	sort.Strings(missing)
	sort.Strings(extra)
	return missing, extra
}

func sortedLower(in []string) []string {
	out := make([]string, len(in))
	for i, l := range in {
		out[i] = strings.ToLower(l)
	}
	sort.Strings(out)
	return out
}
