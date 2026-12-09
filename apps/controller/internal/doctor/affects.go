package doctor

import (
	"context"
	"fmt"
	"sort"
	"strings"
)

// ComputeAffects fills Affects of every machine or runner finding that is not
// ok or info: the pool repositories whose jobs can land there, and for a
// machine also its runners (CRSP760). Routing is the pool's own: a repository
// whose jobs go to crsp ("crsp" or unset Where) can use a runner that is
// registered to it or to its owner's organization, on a machine that is not
// being removed. A source that cannot be read leaves Affects empty; the
// finding is still shown, only the "caused by" link is missing.
func ComputeAffects(ctx context.Context, env Env, fs []Finding) (out []Finding) {
	// The routing read must never take a run down: on a crash keep the findings as they are.
	defer func() {
		if v := recover(); v != nil {
			out = fs
		}
	}()
	need := false
	for _, f := range fs {
		if affectsWanted(f) {
			need = true
			break
		}
	}
	if !need || env.Fleet == nil {
		return fs
	}
	repos, err := env.Fleet.Repositories(ctx)
	if err != nil {
		return fs
	}
	runners, err := env.Fleet.Runners(ctx)
	if err != nil {
		return fs
	}
	machines, err := env.Fleet.Machines(ctx)
	if err != nil {
		return fs
	}
	removing := map[string]bool{}
	for _, m := range machines {
		removing[m.ID] = m.State == "removing"
	}
	out = append([]Finding(nil), fs...)
	for i, f := range out {
		if !affectsWanted(f) || len(f.Affects) > 0 {
			continue
		}
		var on []Runner
		for _, r := range runners {
			switch f.Subject.Kind {
			case "machine":
				if r.MachineID == f.Subject.ID && !removing[r.MachineID] {
					on = append(on, r)
				}
			case "runner":
				if r.ID == f.Subject.ID && !removing[r.MachineID] {
					on = append(on, r)
				}
			}
		}
		out[i].Affects = affected(repos, on, f.Subject.Kind == "machine")
	}
	return out
}

func affectsWanted(f Finding) bool {
	if f.Severity != Warn && f.Severity != Fail {
		return false
	}
	return f.Subject.Kind == "machine" || f.Subject.Kind == "runner"
}

// affected lists the repositories the runners serve, then the runners.
func affected(repos []Repository, on []Runner, withRunners bool) []Subject {
	var out []Subject
	seen := map[int64]bool{}
	for _, repo := range repos {
		if repo.Where != "" && repo.Where != "crsp" {
			continue
		}
		for _, r := range on {
			if serves(r, repo) && !seen[repo.ID] {
				seen[repo.ID] = true
				out = append(out, Subject{Kind: "repository", ID: fmt.Sprint(repo.ID), Name: repo.FullName})
			}
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	if withRunners {
		rs := make([]Subject, 0, len(on))
		for _, r := range on {
			rs = append(rs, Subject{Kind: "runner", ID: r.ID, Name: r.Name})
		}
		sort.Slice(rs, func(i, j int) bool { return rs[i].Name < rs[j].Name })
		out = append(out, rs...)
	}
	return out
}

// serves says whether a runner can take jobs of a repository: it is registered
// to that repository, or to the organization that owns it.
func serves(r Runner, repo Repository) bool {
	sc := r.Scope
	if sc.Repo != "" {
		return strings.EqualFold(sc.Owner, repo.Owner) && strings.EqualFold(sc.Repo, repo.Name)
	}
	org := sc.Organization
	if org == "" {
		org = sc.Owner
	}
	return org != "" && strings.EqualFold(org, repo.Owner)
}
