package checks

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

type gitRunnerSource struct {
	sts []doctor.GitRunnerState
	err error
}

func (s gitRunnerSource) GitRunner(context.Context) ([]doctor.GitRunnerState, error) {
	return s.sts, s.err
}

type mirrorReposSource struct {
	repos []string
	err   error
}

func (s mirrorReposSource) MirrorRepos(context.Context) ([]string, error) { return s.repos, s.err }

func byMachine(fs []doctor.Finding) map[string]doctor.Finding {
	got := map[string]doctor.Finding{}
	for _, f := range fs {
		got[f.Subject.Name] = f
	}
	return got
}

// CRSP869: git ls-remote as the runner account over 5 s warns; a timeout at the 10 s cap and a failure warn; quick is ok.
func TestGitTimingWarnsOverFiveSeconds(t *testing.T) {
	src := gitRunnerSource{sts: []doctor.GitRunnerState{
		{Machine: dnsMachine("slow"), Account: `.\crsp-slow`, LsRemoteMs: 7400},
		{Machine: dnsMachine("quick"), Account: `.\crsp-quick`, LsRemoteMs: 420},
		{Machine: dnsMachine("edge"), Account: `.\crsp-edge`, LsRemoteMs: 5000},
		{Machine: dnsMachine("hung"), Account: `.\crsp-hung`, LsRemoteMs: 10000, TimedOut: true},
		{Machine: dnsMachine("down"), Account: `.\crsp-down`, LsRemoteMs: 90, LsRemoteError: "unable to access"},
	}}
	got := byMachine(run(t, doctor.Env{Fleet: &fleet{machines: []doctor.Machine{dnsMachine("slow")}}, GitRunner: src}, "machine.git.timing"))
	if got["slow"].Severity != doctor.Warn || !strings.Contains(got["slow"].Saw, "7.4 s") || !strings.Contains(got["slow"].Saw, "crsp-slow") || strings.Contains(got["slow"].Saw, `.\`) {
		t.Fatalf("slow %+v", got["slow"])
	}
	if got["quick"].Severity != doctor.OK || got["edge"].Severity != doctor.OK {
		t.Fatalf("quick/edge %+v %+v", got["quick"], got["edge"])
	}
	if got["hung"].Severity != doctor.Warn || !strings.Contains(got["hung"].Saw, "10.0 s") || !strings.Contains(got["hung"].Title, "very slow") {
		t.Fatalf("hung %+v", got["hung"])
	}
	if got["down"].Severity != doctor.Warn || !strings.Contains(got["down"].Saw, "unable to access") {
		t.Fatalf("down %+v", got["down"])
	}
}

func TestGitTimingAndMirrorSkipWithoutASourceOrWhenUnreachable(t *testing.T) {
	for _, id := range []string{"machine.git.timing", "machine.git.mirror"} {
		for _, env := range []doctor.Env{
			{},
			{GitRunner: gitRunnerSource{err: errors.New("x")}, MirrorRepos: mirrorReposSource{repos: []string{"a/b"}}},
			{GitRunner: gitRunnerSource{}, MirrorRepos: mirrorReposSource{repos: []string{"a/b"}}},
		} {
			fs := run(t, env, id)
			if len(fs) != 1 || fs[0].Severity != doctor.Skip {
				t.Fatalf("%s %+v", id, fs)
			}
		}
	}
}

// CRSP870: a repository of the git mirror with no insteadOf rewrite for the runner account is named; all rewritten is ok.
func TestGitMirrorFlagsARepositoryWithoutARewrite(t *testing.T) {
	rw := func(up string) doctor.GitRewrite {
		return doctor.GitRewrite{Mirror: "https://10.0.0.5:8443/git/x.git", Upstream: up}
	}
	src := gitRunnerSource{sts: []doctor.GitRunnerState{
		{Machine: dnsMachine("good"), Account: `.\crsp-good`, RewritesKnown: true, Rewrites: []doctor.GitRewrite{rw("https://github.com/Acme/App"), rw("https://github.com/acme/lib.git")}},
		{Machine: dnsMachine("part"), Account: `.\crsp-part`, RewritesKnown: true, Rewrites: []doctor.GitRewrite{rw("https://github.com/acme/app")}},
		{Machine: dnsMachine("none"), Account: `.\crsp-none`, RewritesKnown: true},
		{Machine: dnsMachine("blind"), Account: `.\crsp-blind`, RewritesError: "no such user"},
	}}
	env := doctor.Env{Fleet: &fleet{machines: []doctor.Machine{dnsMachine("good")}}, GitRunner: src, MirrorRepos: mirrorReposSource{repos: []string{"acme/app", "acme/lib"}}}
	got := byMachine(run(t, env, "machine.git.mirror"))
	if got["good"].Severity != doctor.OK {
		t.Fatalf("good %+v", got["good"])
	}
	if p := got["part"]; p.Severity != doctor.Warn || !strings.Contains(p.Detail, "acme/lib") || strings.Contains(p.Detail, "acme/app") || !strings.Contains(p.Saw, "1 repository") {
		t.Fatalf("part %+v", p)
	}
	if n := got["none"]; n.Severity != doctor.Warn || !strings.Contains(n.Detail, "acme/app, acme/lib") || !strings.Contains(n.Saw, "2 repositories") {
		t.Fatalf("none %+v", n)
	}
	if b := got["blind"]; b.Severity != doctor.Skip || !strings.Contains(b.Saw, "no such user") {
		t.Fatalf("a rewrite that could not be read must not read as missing: %+v", b)
	}
}

func TestGitMirrorSkipsWhenTheMirrorHoldsNothing(t *testing.T) {
	env := doctor.Env{GitRunner: gitRunnerSource{sts: []doctor.GitRunnerState{{Machine: dnsMachine("m"), RewritesKnown: true}}}, MirrorRepos: mirrorReposSource{}}
	fs := run(t, env, "machine.git.mirror")
	if len(fs) != 1 || fs[0].Severity != doctor.Skip {
		t.Fatalf("%+v", fs)
	}
}
