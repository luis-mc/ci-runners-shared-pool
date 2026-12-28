package repos

import (
	"context"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/addresses"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
)

// The public repositories setting (github-integration R5.54 to R5.58): crsp
// offers private repositories by default. The setting lives in
// internal/settings; this package reads it through Config.PublicRepositories.

// Problem codes and action ids of a repository (R5.56).
const (
	ProblemPublicPoolOnWhileOff = "public_pool_on_while_off"
	ActionTurnOnPublic          = "turn_on_public_repositories"
	ActionTurnOffPool           = "turn_off_pool"

	// The organization's policy blocks crsp (CRSP614).
	ProblemOrgBlocksSelfHosted = "org_blocks_self_hosted"
	ProblemRunnerGroupNotOpen  = "runner_group_not_granted"
	ActionOpenOrgActions       = "open_org_actions_settings"
	ActionRepairPool           = "repair_pool"
)

// ProblemAction is one thing the owner can do about a Problem.
// URL is set for an action that opens a page on GitHub.
type ProblemAction struct{ ID, Label, URL string }

// Problem is a fault of one repository the owner can fix.
type Problem struct {
	Code    string
	Text    string
	Actions []ProblemAction
}

// PublicOffError refuses to start serving a public repository while the
// setting is off (R5.55). The API answers 409 public_repositories_off.
type PublicOffError struct{ Repo string }

func (e *PublicOffError) Error() string {
	return e.Repo + " is a public repository, and the setting Public repositories is off, so crsp does not serve it. Turn the setting on first."
}

// PublicAllowed reports whether public repositories are on. Without a setting
// source they are off.
func (s *Service) PublicAllowed(ctx context.Context) (bool, error) {
	if s.cfg.PublicRepositories == nil {
		return false, nil
	}
	return s.cfg.PublicRepositories(ctx)
}

// RequirePublicAllowed refuses a public repository while the setting is off.
// A private or internal repository always passes. A setting that cannot be read
// refuses (fail closed).
func (s *Service) RequirePublicAllowed(ctx context.Context, r Repository) error {
	if r.Visibility != "public" {
		return nil
	}
	ok, err := s.PublicAllowed(ctx)
	if err != nil {
		return err
	}
	if !ok {
		return &PublicOffError{Repo: r.FullName}
	}
	return nil
}

// RequirePublicAllowedByID is RequirePublicAllowed for a stored repository; an
// unknown id passes (the caller refuses it for its own reason).
func (s *Service) RequirePublicAllowedByID(ctx context.Context, id int64) error {
	r, err := s.cfg.Store.GetRepository(ctx, id)
	if err != nil {
		return nil //nolint:nilerr // an unknown repository is not a public one; the caller refuses it
	}
	return s.RequirePublicAllowed(ctx, r)
}

// publicOnPool lists the public repositories whose pool is on.
func (s *Service) publicOnPool(ctx context.Context) ([]Repository, error) {
	on := true
	rs, err := s.cfg.Store.ListRepositories(ctx, ListFilter{Pool: &on})
	if err != nil {
		return nil, err
	}
	var out []Repository
	for _, r := range rs {
		if r.Visibility == "public" {
			out = append(out, r)
		}
	}
	return out, nil
}

// PublicOnPool counts the public repositories whose pool is on now.
func (s *Service) PublicOnPool(ctx context.Context) (int, error) {
	rs, err := s.publicOnPool(ctx)
	return len(rs), err
}

// StopPublicOnPool is what switching the setting off does (R5.55): for every
// public repository whose pool is on, the pool goes off (policy kept), the
// CRSP_RUNS_ON variables take the hosted labels, the runners are drained and
// removed, and the audit log says so. It returns how many repositories it
// stopped. Every repository is tried; the errors are joined.
func (s *Service) StopPublicOnPool(ctx context.Context, p auth.Principal, why string) (int, error) {
	rs, err := s.publicOnPool(ctx)
	if err != nil {
		return 0, err
	}
	var failed []string
	stopped := 0
	for _, r := range rs {
		done, err := s.stopPublic(ctx, p, r, why)
		if done {
			stopped++
		}
		if err != nil {
			failed = append(failed, fmt.Sprintf("%s: %s", r.FullName, publicError(err)))
		}
	}
	if len(failed) > 0 {
		return stopped, fmt.Errorf("public repositories are off, but not everything stopped: %s", strings.Join(failed, "; "))
	}
	return stopped, nil
}

// problemOf is the fault of a repository, or nil: the organization's policy
// (CRSP614), a public repository on the pool while public repositories are off
// (R5.56), or a runner registration that needs the person (CRSP837). The first
// of these that holds is the one shown.
func (s *Service) problemOf(ctx context.Context, r Repository) *Problem {
	if p := orgProblem(r, s.ActionsSettingsOf(ctx, r, false), s.cfg.Addresses); p != nil {
		return p
	}
	if p := s.publicProblem(ctx, r); p != nil {
		return p
	}
	return s.registrationProblem(ctx, r)
}

// publicProblem is the fault of a public repository that is on the pool while
// public repositories are off (R5.56).
func (s *Service) publicProblem(ctx context.Context, r Repository) *Problem {
	if r.Visibility != "public" || !r.PoolOn {
		return nil
	}
	if ok, err := s.PublicAllowed(ctx); err != nil || ok {
		return nil
	}
	return &Problem{
		Code: ProblemPublicPoolOnWhileOff,
		Text: r.FullName + " is public and still on the pool, but the setting Public repositories is off. It keeps working until you act.",
		Actions: []ProblemAction{
			{ID: ActionTurnOnPublic, Label: "Turn on public repositories"},
			{ID: ActionTurnOffPool, Label: "Turn off the pool"},
		},
	}
}

// RegistrationNeeds counts, per repository full name, the runner registrations
// that need the person (CRSP837). The runner service gives it.
type RegistrationNeeds func(ctx context.Context) map[string]int

// SetRegistrationNeeds sets where a repository reads the registrations that
// need the person; nil means none do.
func (s *Service) SetRegistrationNeeds(f RegistrationNeeds) { s.cfg.RegistrationNeeds = f }

// RegistrationProblemText is the sentence of a repository with n registrations
// that need the person (LOOK509, docs/design-system content.md).
func RegistrationProblemText(n int) string {
	if n == 1 {
		return "A runner registration for this repository needs you. Open Runners and read the Why column."
	}
	return fmt.Sprintf("%d runner registrations for this repository need you. Open Runners and read the Why column.", n)
}

// registrationProblem is the fault of a repository with a runner registration
// that needs the person: its pool slot is gone, or it was made by hand and is
// offline. It reuses the code of the runner group problem; the one next action
// is on the Runners screen, so it offers none here.
func (s *Service) registrationProblem(ctx context.Context, r Repository) *Problem {
	if !r.PoolOn || s.cfg.RegistrationNeeds == nil {
		return nil
	}
	n := s.cfg.RegistrationNeeds(ctx)[r.FullName]
	if n == 0 {
		return nil
	}
	return &Problem{Code: ProblemRunnerGroupNotOpen, Text: RegistrationProblemText(n), Actions: []ProblemAction{}}
}

// orgProblem is the fault the organization's policy puts on a repository, or
// nil: one plain sentence and one next action (CRSP614). It reads only the
// answer already kept; the single-repository read has just refreshed it.
func orgProblem(r Repository, a *ActionsSettings, addr addresses.Set) *Problem {
	if a == nil {
		return nil
	}
	switch a.OrgPolicy {
	case OrgBlocked:
		return &Problem{
			Code:    ProblemOrgBlocksSelfHosted,
			Text:    a.Organization + " does not let " + r.FullName + " run jobs, so crsp cannot serve it. An organization owner can allow it in the organization's Actions settings.",
			Actions: []ProblemAction{{ID: ActionOpenOrgActions, Label: "Open the organization's Actions settings", URL: addr.OrgActionsSettingsPage(a.Organization)}},
		}
	case OrgGroupNotGranted:
		return &Problem{
			Code:    ProblemRunnerGroupNotOpen,
			Text:    "The runner group " + a.GroupName + " of " + a.Organization + " is not open to " + r.FullName + ", so its jobs wait for a runner.",
			Actions: []ProblemAction{{ID: ActionRepairPool, Label: "Repair the pool"}},
		}
	}
	return nil
}
