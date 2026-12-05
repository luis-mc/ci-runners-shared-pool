package runners

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// staleName is the shape of a registration crsp makes for a pool runner:
// "<pool runner>-r<repository id>" or "<pool runner>-g-<organization>".
var staleName = regexp.MustCompile(`-(r[0-9]+|g-.+)$`)

// SweepStaleRegistrations deletes the GitHub registrations that a pool runner
// of crsp made once and that crsp no longer owns: a runner that was removed or
// replaced leaves its registrations offline at GitHub, and a machine can hold
// only so many (CRSP664). A registration is deleted only when all of these hold:
//
//   - its name starts with the name of a machine crsp has runners on, and ends
//     in the shape crsp gives a pool registration (-r<id> or -g-<organization>),
//   - GitHub lists it offline and not busy,
//   - no record of crsp has its name or its GitHub id,
//   - no plan runs right now (an add may be registering it).
//
// Any other name is never touched, and a list that cannot be read removes
// nothing.
func (s *Service) SweepStaleRegistrations(ctx context.Context, actor string) ([]string, error) {
	if s.Resolver == nil || s.GitHub == nil || s.Machines == nil {
		return nil, nil
	}
	s.stopMu.Lock()
	busy := len(s.running) > 0
	s.stopMu.Unlock()
	if busy {
		return nil, nil
	}
	recs, err := s.Store.ListRunners(ctx, Filter{})
	if err != nil {
		return nil, err
	}
	owned := map[string]bool{}
	ownedID := map[int64]bool{}
	prefixes := map[string]bool{}
	scopes := map[string]Scope{}
	seenMachine := map[string]bool{}
	for _, r := range recs {
		owned[r.Name] = true
		if r.GitHubRunnerID != 0 {
			ownedID[r.GitHubRunnerID] = true
		}
		if !r.Managed {
			continue
		}
		if !seenMachine[r.MachineID] {
			seenMachine[r.MachineID] = true
			if m, err := s.Machines.GetMachine(ctx, r.MachineID); err == nil && m.Name != "" {
				prefixes[m.Name+"-"] = true
			}
		}
		if IsRegistration(r) {
			sc, err := s.registrationScope(ctx, r.Scope)
			if err == nil {
				scopes[staleScopeKey(sc)] = sc
			}
		}
	}
	if s.PoolRepos != nil {
		if repos, err := s.PoolRepos(ctx); err == nil {
			for _, pr := range repos {
				if sc, err := s.registrationScope(ctx, pr.Scope); err == nil {
					scopes[staleScopeKey(sc)] = sc
				}
			}
		}
	}
	if len(prefixes) == 0 {
		return nil, nil
	}
	var removed []string
	var errs []error
	for _, sc := range scopes {
		t, err := s.Resolver.Resolve(ctx, sc)
		if err != nil {
			errs = append(errs, err)
			continue
		}
		list, err := s.GitHub.ListRunners(ctx, t.InstallationID, t.Scope)
		if err != nil {
			errs = append(errs, err) // fail closed
			continue
		}
		for _, g := range list {
			if !s.isStale(g, owned, ownedID, prefixes) {
				continue
			}
			err := s.GitHub.DeleteRunner(ctx, t.InstallationID, t.Scope, g.ID)
			switch {
			case errors.Is(err, github.ErrRunnerBusy):
				continue
			case errors.Is(err, github.ErrNotFound):
			case err != nil:
				errs = append(errs, fmt.Errorf("delete registration %s: %w", g.Name, err))
				continue
			}
			s.audit(ctx, actor, "runner.stale_registration_removed", "", fmt.Sprint(g.ID), g.Name+" (offline at GitHub, no runner of crsp owns it)")
			removed = append(removed, g.Name)
		}
	}
	return removed, errors.Join(errs...)
}

func (s *Service) isStale(g github.Runner, owned map[string]bool, ownedID map[int64]bool, prefixes map[string]bool) bool {
	if g.Busy || !strings.EqualFold(g.Status, "offline") || owned[g.Name] || ownedID[g.ID] || !staleName.MatchString(g.Name) {
		return false
	}
	for p := range prefixes {
		if strings.HasPrefix(g.Name, p) {
			return true
		}
	}
	return false
}

func staleScopeKey(sc Scope) string {
	return fmt.Sprintf("%s|%d|%s|%s", sc.Kind, sc.RepositoryID, sc.Organization, sc.Group)
}
