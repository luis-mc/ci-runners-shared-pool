package main

import (
	"context"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/demand"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobneed"
)

// needSource reads the workflow of a run and its files with the installation
// token of the repository the demand loop serves (LOOK444).
type needSource struct {
	gh  *github.REST
	env demand.Env
}

var _ jobneed.Source = needSource{}

func (s needSource) target(ctx context.Context, repository string) (inst int64, owner, name string, err error) {
	repo, ok, err := s.env.Repo(ctx, repository)
	if err != nil {
		return 0, "", "", err
	}
	owner, name, found := strings.Cut(repository, "/")
	if !ok || !found {
		return 0, "", "", fmt.Errorf("%s is not served", repository)
	}
	return repo.InstallationID, owner, name, nil
}

func (s needSource) RunWorkflow(ctx context.Context, repository string, runID int64) (string, string, error) {
	inst, owner, name, err := s.target(ctx, repository)
	if err != nil {
		return "", "", err
	}
	return s.gh.GetRunWorkflow(ctx, inst, owner, name, runID)
}

func (s needSource) File(ctx context.Context, repository, path, sha string) ([]byte, error) {
	inst, owner, name, err := s.target(ctx, repository)
	if err != nil {
		return nil, err
	}
	return s.gh.GetFileAt(ctx, inst, owner, name, path, sha)
}

// newNeedResolver makes the resolver the demand loop reads a job's need with.
func newNeedResolver(gh *github.REST, env demand.Env) *jobneed.Resolver {
	return &jobneed.Resolver{Source: needSource{gh: gh, env: env}}
}
