package profiles

import (
	"context"
	"errors"
	"regexp"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry"
)

// Services reads and changes the services of the profile a repository runs on
// (runners R5.204). It never changes a standard profile: a repository on one
// gets a custom profile of its own that copies it, so the other repositories
// on the standard profile keep theirs.
type Services struct {
	Store    Store
	Resolver *Resolver
}

// Has says whether the profile picked for the repository lists the service.
// A repository with no profile has none.
func (s Services) Has(ctx context.Context, repository, service string) (bool, error) {
	p, err := s.Resolver.Pick(ctx, repository, nil)
	if errors.Is(err, ErrNotFound) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return hasService(p.Services, service), nil
}

func hasService(list []Service, name string) bool {
	for _, sv := range list {
		if sv.Name == name {
			return true
		}
	}
	return false
}

var reNotID = regexp.MustCompile(`[^a-z0-9]+`)

// customID is the id of the custom profile of a repository.
func customID(repository string) string {
	id := strings.Trim(reNotID.ReplaceAllString(norm(repository), "-"), "-")
	if len(id) > 40 {
		id = strings.Trim(id[:40], "-")
	}
	if id == "" {
		id = "repository"
	}
	return id
}

// Ensure makes the profile of the repository list a built-in service by name.
// It returns true when it changed a profile, and false when the service was
// there already, so a second call changes nothing.
func (s Services) Ensure(ctx context.Context, repository, service string) (bool, error) {
	if !jobsvc.IsBuiltin(service) {
		return false, errors.New("profiles: " + service + " is not a built-in service")
	}
	repo := norm(repository)
	p, err := s.Resolver.Pick(ctx, repo, nil)
	if errors.Is(err, ErrNotFound) {
		if p, err = s.Store.Get(ctx, BaseProfileID); err != nil {
			return false, err
		}
	} else if err != nil {
		return false, err
	}
	if hasService(p.Services, service) {
		return false, nil
	}
	if p.Kind != registry.KindCustom || norm(p.Repository) != repo {
		// Copy the profile the repository runs on into one of its own.
		p.ID, p.Kind, p.Repository, p.BuiltIn = customID(repo), registry.KindCustom, repo, false
		p.Labels, p.Stacks = nil, nil
		p.Services = append([]Service(nil), p.Services...)
		p.Title = "Profile of " + repo
	}
	p.Services = append(p.Services, Service{Name: service})
	if err := p.Validate(); err != nil {
		return false, err
	}
	if err := s.Store.Put(ctx, p); err != nil {
		return false, err
	}
	if err := s.Store.SetRepositoryProfile(ctx, repo, p.ID); err != nil {
		return false, err
	}
	return true, nil
}
