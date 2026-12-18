package routing

import "strings"

// Pull requests from forks (D798, port P12). Anyone on GitHub can open a pull
// request on a public repository, and its jobs would run on the owner's
// machines. crsp runs them on GitHub-hosted runners, which are free for public
// repositories; the owner's machines run only pushes and pull requests from the
// repository's own branches.

// ForkRoute says where a job goes.
type ForkRoute string

const (
	// RoutePool: the job may run on the pool's machines.
	RoutePool ForkRoute = "pool"
	// RouteHosted: the job runs on a GitHub-hosted runner, never on the pool.
	RouteHosted ForkRoute = "hosted"
)

// ForkJob is what the fork rule reads about one job.
type ForkJob struct {
	Repository     string // owner/name the run belongs to
	HeadRepository string // owner/name the run's code came from; "" when unknown
	Event          string // workflow event: push, pull_request, pull_request_target, ...
	Public         bool   // the repository is public
}

// IsFork reports whether the job's code comes from another repository. A
// pull_request event with an unknown head repository counts as a fork: the rule
// fails closed, so a job whose origin is not known never reaches a machine.
func IsFork(j ForkJob) bool {
	if j.HeadRepository != "" {
		return !strings.EqualFold(j.HeadRepository, j.Repository)
	}
	return strings.HasPrefix(j.Event, "pull_request")
}

// RouteFork applies D798. A job from a fork goes to a GitHub-hosted runner when
// the repository is public. A fork job on a private repository can only come
// from a collaborator's fork, which the Policy tab setting "Run jobs from
// forks" governs (repos.Policy.AllowForkPRs); allowForkOnPool carries it, so
// the rule never opens a path the owner kept shut. Everything else goes to the
// pool.
func RouteFork(j ForkJob, allowForkOnPool bool) ForkRoute {
	if !IsFork(j) {
		return RoutePool
	}
	if j.Public {
		return RouteHosted
	}
	if allowForkOnPool {
		return RoutePool
	}
	return RouteHosted
}

// ForkSafeRunsOn wraps a runs-on expression so a pull request from a fork gets
// the GitHub-hosted label and every other event keeps the expression. expr is
// the expression body without ${{ }} (for example "fromJSON(vars.CRSP_RUNS_ON_LINUX ||
// '\"ubuntu-latest\"')"); os is linux, windows or macos. An unknown os gives
// the expression back unchanged.
func ForkSafeRunsOn(expr, os string) string {
	label, ok := hostedFor[os]
	if !ok {
		return "${{ " + expr + " }}"
	}
	return "${{ github.event.pull_request.head.repo.fork && '" + label + "' || " + expr + " }}"
}
