package api

import (
	"context"
	"errors"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/profiles"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry"
)

// genImageProfile is one profile as the console shows it: its layers and toolchains with the
// words of the Images screen, and the repositories that chose it (registry
// R5.77, CRSP457).
func genImageProfile(v profiles.View) gen.ImageProfile {
	layers := make([]gen.ImageProfileLayer, 0, len(v.Layers))
	for _, name := range profiles.NormalLayers(v.Layers) {
		l := gen.ImageProfileLayer{Id: name, Name: name}
		for _, cl := range container.OptionalLayers() {
			if cl.Name == name {
				l.Name, l.Purpose = cl.Title, cl.Purpose
			}
		}
		layers = append(layers, l)
	}
	toolchains := make([]gen.ImageProfileToolchain, 0, len(v.Toolchains))
	for _, t := range v.Toolchains {
		toolchains = append(toolchains, gen.ImageProfileToolchain{Tool: t.Tool, Version: t.Version})
	}
	services := make([]gen.ImageProfileService, 0, len(v.Services))
	for _, sv := range v.Services {
		r := sv.Resolved()
		services = append(services, gen.ImageProfileService{Name: r.Name, Image: r.Image})
	}
	kind := gen.ImageProfileKind(v.Kind)
	return gen.ImageProfile{Id: v.ID, Title: v.Title, Kind: kind, Layers: layers, Toolchains: toolchains, Services: services, Repositories: nonNil(v.Repositories)}
}

// visibleProfiles are the profiles a repository can pick: the standard ones and
// the custom ones of that repository.
func visibleProfiles(all []profiles.View, repository string) []profiles.View {
	var out []profiles.View
	for _, v := range all {
		if v.Kind == registry.KindStandard || strings.EqualFold(v.Repository, repository) {
			out = append(out, v)
		}
	}
	return out
}

// ListImageProfiles implements GET /api/v1/image-profiles.
func (s *server) ListImageProfiles(ctx context.Context, _ gen.ListImageProfilesRequestObject) (gen.ListImageProfilesResponseObject, error) {
	if s.opts.Profiles == nil {
		return gen.ListImageProfilesdefaultJSONResponse{StatusCode: 501, Body: notImplemented()}, nil
	}
	views, err := profiles.ListViews(ctx, s.opts.Profiles)
	if err != nil {
		code, body := failure(err)
		return gen.ListImageProfilesdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	items := make([]gen.ImageProfile, 0, len(views))
	for _, v := range views {
		items = append(items, genImageProfile(v))
	}
	return gen.ListImageProfiles200JSONResponse(gen.ImageProfileList{Items: items}), nil
}

func (s *server) repositoryImageProfile(ctx context.Context, fullName string) (gen.RepositoryImageProfile, error) {
	views, err := profiles.ListViews(ctx, s.opts.Profiles)
	if err != nil {
		return gen.RepositoryImageProfile{}, err
	}
	chosenID, err := s.opts.Profiles.RepositoryProfile(ctx, strings.ToLower(fullName))
	if err != nil {
		return gen.RepositoryImageProfile{}, err
	}
	pick, err := (&profiles.Resolver{Store: s.opts.Profiles}).Pick(ctx, fullName, nil)
	if err != nil && !errors.Is(err, profiles.ErrNotFound) {
		return gen.RepositoryImageProfile{}, err
	}
	out := gen.RepositoryImageProfile{Choices: []gen.ImageProfile{}}
	for _, v := range visibleProfiles(views, fullName) {
		g := genImageProfile(v)
		out.Choices = append(out.Choices, g)
		if v.ID == pick.ID {
			out.Profile = g
		}
	}
	out.Chosen = chosenID
	return out, nil
}

// GetRepositoryImageProfile implements GET /api/v1/repositories/{repositoryId}/image-profile.
func (s *server) GetRepositoryImageProfile(ctx context.Context, req gen.GetRepositoryImageProfileRequestObject) (gen.GetRepositoryImageProfileResponseObject, error) {
	fail := func(err error) (gen.GetRepositoryImageProfileResponseObject, error) {
		code, body := failure(err)
		return gen.GetRepositoryImageProfiledefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	if s.opts.Profiles == nil {
		return gen.GetRepositoryImageProfiledefaultJSONResponse{StatusCode: 501, Body: notImplemented()}, nil
	}
	v, err := s.ghArea().Repos.Get(ctx, s.principal(ctx), req.RepositoryId)
	if err != nil {
		return fail(err)
	}
	out, err := s.repositoryImageProfile(ctx, v.FullName)
	if err != nil {
		return fail(err)
	}
	return gen.GetRepositoryImageProfile200JSONResponse(out), nil
}

// SetRepositoryImageProfile implements PUT /api/v1/repositories/{repositoryId}/image-profile.
func (s *server) SetRepositoryImageProfile(ctx context.Context, req gen.SetRepositoryImageProfileRequestObject) (gen.SetRepositoryImageProfileResponseObject, error) {
	fail := func(err error) (gen.SetRepositoryImageProfileResponseObject, error) {
		code, body := failure(err)
		return gen.SetRepositoryImageProfiledefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	if s.opts.Profiles == nil {
		return gen.SetRepositoryImageProfiledefaultJSONResponse{StatusCode: 501, Body: notImplemented()}, nil
	}
	if req.Body == nil {
		return fail(auth.Invalid("the request is empty"))
	}
	v, err := s.ghArea().Repos.Get(ctx, s.principal(ctx), req.RepositoryId)
	if err != nil {
		return fail(err)
	}
	repo := strings.ToLower(v.FullName)
	id := strings.TrimSpace(req.Body.ProfileId)
	if id == "" {
		err = s.opts.Profiles.ClearRepositoryProfile(ctx, repo)
	} else {
		var p profiles.Profile
		if p, err = s.opts.Profiles.Get(ctx, id); errors.Is(err, profiles.ErrNotFound) ||
			(err == nil && p.Kind == registry.KindCustom && !strings.EqualFold(p.Repository, repo)) {
			return fail(auth.Invalid("%q is not an image profile this repository can use", id))
		}
		if err == nil {
			err = s.opts.Profiles.SetRepositoryProfile(ctx, repo, id)
		}
	}
	if err != nil {
		return fail(err)
	}
	out, err := s.repositoryImageProfile(ctx, v.FullName)
	if err != nil {
		return fail(err)
	}
	return gen.SetRepositoryImageProfile200JSONResponse(out), nil
}
