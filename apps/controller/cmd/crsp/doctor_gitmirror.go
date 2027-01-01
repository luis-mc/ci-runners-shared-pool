package main

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/mirror"
)

// gitMirrorRepos is what machine.git.mirror compares the runner account's git rewrites with: the repositories
// the git mirror of this controller holds (CRSP870). A controller without a git mirror gives nil, so the check skips.
func gitMirrorRepos(hub *mirror.Service) doctor.MirrorReposSource {
	if hub == nil || hub.Git == nil {
		return nil
	}
	return mirrorRepos{git: hub.Git}
}

type mirrorRepos struct{ git *mirror.Git }

// MirrorRepos implements doctor.MirrorReposSource.
func (m mirrorRepos) MirrorRepos(context.Context) ([]string, error) {
	var out []string
	for _, s := range m.git.States() {
		out = append(out, s.Repo)
	}
	return out, nil
}
