package main

import (
	"context"
	"errors"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/profiles"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// repositoryNamer gives the owner/name of a repository id.
type repositoryNamer interface {
	GetRepository(ctx context.Context, id int64) (repos.Repository, error)
}

// profilePoolSettings is runners.Service.PoolSettings: the image layers of a
// repository's pool are the layers of the profile picked for it (registry
// R5.77, R5.78; owner decision D197). A repository on the base profile, or one
// whose scope has no repository, gets no layer and so the default image. The
// layers reach the image build through backend.PoolSetup.Layers, which the
// container backend turns into its image key and build arguments. The
// profile's services reach the job the same way (runners R5.183).
func profilePoolSettings(r *profiles.Resolver, names repositoryNamer) func(ctx context.Context, sc runners.Scope) (backend.PoolSetup, error) {
	return func(ctx context.Context, sc runners.Scope) (backend.PoolSetup, error) {
		if sc.RepositoryID == 0 {
			return backend.PoolSetup{}, nil
		}
		repo, err := names.GetRepository(ctx, sc.RepositoryID)
		if err != nil {
			return backend.PoolSetup{}, err
		}
		p, err := r.Pick(ctx, repo.FullName, nil)
		if errors.Is(err, profiles.ErrNotFound) {
			return backend.PoolSetup{}, nil
		}
		if err != nil {
			return backend.PoolSetup{}, err
		}
		return backend.PoolSetup{Layers: profiles.NormalLayers(p.Layers), Services: p.Services}, nil
	}
}
