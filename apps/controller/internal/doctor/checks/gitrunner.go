package checks

import (
	"context"
	"strconv"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// GitSlowMs is the time of one git ls-remote as the runner account over which git is slow (CRSP869). A healthy
// one takes well under a second; the runner that took 8 minutes to fetch was under a stale CPU cap.
const GitSlowMs = 5000

// GitCapMs is the cap the agent puts on that ls-remote; a run that hits it was stopped.
const GitCapMs = 10000

// machine.git.timing: "Git as the runner account" (CRSP869). The agent runs git ls-remote AS the account of a
// runner service, with a 10 s cap, and keeps the answer 5 minutes. A git that is slow only for the runner account
// (a stale Job Object CPU cap left by an update) is quick when the owner or the agent runs it, so only this probe
// shows it. Over 5 s the finding warns. The check only reads.

func machineGitTiming(ctx context.Context, env doctor.Env) []doctor.Finding {
	const id = "machine.git.timing"
	if env.GitRunner == nil {
		return []doctor.Finding{skip(id, controllerSubject, "Git as the runner account is not reported", "No agent reports how fast git is for its runner account, so it was not checked.")}
	}
	sts, err := env.GitRunner.GitRunner(ctx)
	if err != nil {
		return []doctor.Finding{skipFor(id, controllerSubject, "Git as the runner account", err)}
	}
	var out []doctor.Finding
	for _, s := range sts {
		if !env.InScopeMachine(s.Machine) {
			continue
		}
		f := doctor.Finding{Check: id, Subject: machineSubject(s.Machine), Milestone: M1}
		switch {
		case s.TimedOut:
			f.Severity = doctor.Warn
			f.Title = "Git is very slow for the runners on " + s.Machine.Name
			f.Saw = "Git did not answer in " + seconds(GitCapMs) + " when run as " + accountName(s.Account) + " on " + s.Machine.Name + "."
			f.Detail = gitSlowWhy
		case s.LsRemoteError != "":
			f.Severity = doctor.Warn
			f.Title = "Git fails for the runners on " + s.Machine.Name
			f.Saw = "Git run as " + accountName(s.Account) + " on " + s.Machine.Name + " failed: " + s.LsRemoteError + "."
			f.Detail = "Jobs on this machine clone with the same account, so they can fail the same way."
		case s.LsRemoteMs > GitSlowMs:
			f.Severity = doctor.Warn
			f.Title = "Git is slow for the runners on " + s.Machine.Name
			f.Saw = "Git took " + seconds(s.LsRemoteMs) + " to reach GitHub as " + accountName(s.Account) + " on " + s.Machine.Name + "."
			f.Detail = gitSlowWhy
		default:
			f.Severity, f.Title = doctor.OK, "Git is quick for the runners on "+s.Machine.Name
		}
		if f.Severity != doctor.OK {
			f.Fix = doctor.Fix{Text: "Restart the computer, or start the runners again. Git is quick for you because your account has no such limit."}
		}
		out = append(out, f)
	}
	if len(out) == 0 {
		return []doctor.Finding{skip(id, controllerSubject, "No git time measured yet", "No agent has timed git as a runner account yet.")}
	}
	return out
}

const gitSlowWhy = "The same git is quick for the owner's account, so the limit is on the runner account, often an old speed limit left by an update. Jobs that clone or fetch on this machine start late."

// machine.git.mirror: "Runners use the git mirror" (CRSP870). The agent reads the `url.<mirror>.insteadOf`
// rewrites of the runner account's git; a repository the git mirror holds but that has no rewrite is fetched from
// GitHub by every job, so the mirror saves nothing for it. The check only reads.

func machineGitMirror(ctx context.Context, env doctor.Env) []doctor.Finding {
	const id = "machine.git.mirror"
	if env.GitRunner == nil || env.MirrorRepos == nil {
		return []doctor.Finding{skip(id, controllerSubject, "Git mirror use is not reported", "No agent reports the git rewrites of its runner account, or the git mirror is not read, so it was not checked.")}
	}
	repos, err := env.MirrorRepos.MirrorRepos(ctx)
	if err != nil {
		return []doctor.Finding{skipFor(id, controllerSubject, "The git mirror", err)}
	}
	if len(repos) == 0 {
		return []doctor.Finding{skip(id, controllerSubject, "The git mirror holds no repository", "The git mirror holds no repository yet, so there is nothing to check.")}
	}
	sts, err := env.GitRunner.GitRunner(ctx)
	if err != nil {
		return []doctor.Finding{skipFor(id, controllerSubject, "Git as the runner account", err)}
	}
	var out []doctor.Finding
	for _, s := range sts {
		if !env.InScopeMachine(s.Machine) {
			continue
		}
		f := doctor.Finding{Check: id, Subject: machineSubject(s.Machine), Milestone: M1}
		if !s.RewritesKnown {
			f.Severity = doctor.Skip
			f.Title = "Git rewrites of the runners on " + s.Machine.Name + " were not read"
			f.Saw = "Git config run as " + accountName(s.Account) + " on " + s.Machine.Name + " failed: " + s.RewritesError + "."
			out = append(out, f)
			continue
		}
		var missing []string
		for _, r := range repos {
			if !rewritten(r, s.Rewrites) {
				missing = append(missing, r)
			}
		}
		if len(missing) == 0 {
			f.Severity, f.Title = doctor.OK, "Runners on "+s.Machine.Name+" use the git mirror"
			out = append(out, f)
			continue
		}
		f.Severity = doctor.Warn
		f.Title = "Runners on " + s.Machine.Name + " do not use the git mirror"
		f.Saw = repoCount(len(missing)) + " of the git mirror " + verb(len(missing)) + " no rewrite for " + accountName(s.Account) + " on " + s.Machine.Name + "."
		f.Detail = "Jobs on this machine fetch these from GitHub, not from the mirror: " + strings.Join(missing, ", ") + "."
		f.Fix = doctor.Fix{Text: "Set the git rewrite for the runner account again, so its fetches go to the mirror."}
		out = append(out, f)
	}
	if len(out) == 0 {
		return []doctor.Finding{skip(id, controllerSubject, "No git rewrites read yet", "No agent has read the git rewrites of a runner account yet.")}
	}
	return out
}

func repoCount(n int) string {
	if n == 1 {
		return "1 repository"
	}
	return strconv.Itoa(n) + " repositories"
}

func verb(n int) string {
	if n == 1 {
		return "has"
	}
	return "have"
}

// rewritten says a rewrite has the repository (owner/repo) as its upstream address, whatever the host or the .git suffix.
func rewritten(repo string, rs []doctor.GitRewrite) bool {
	want := "/" + strings.ToLower(strings.Trim(repo, "/"))
	for _, r := range rs {
		up := strings.TrimSuffix(strings.ToLower(strings.TrimRight(r.Upstream, "/")), ".git")
		if strings.HasSuffix(up, want) {
			return true
		}
	}
	return false
}

// accountName is the account without the `.\` of a local Windows account.
func accountName(a string) string { return strings.TrimPrefix(a, `.\`) }
