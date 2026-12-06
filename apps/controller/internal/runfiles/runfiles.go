// Package runfiles reads the annotations and artifacts of a run from GitHub for the run page (port P5, Q-R2). It
// writes nothing. Annotations need the optional App permission checks: read; without it the answer says "not
// available" instead of failing. Artifacts need actions: read, which the App holds through its Actions permission; a
// refusal there is the same answer. An artifact download goes to GitHub's short-lived address, never through crsp.
package runfiles

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// ErrNotFound says the run or artifact is not known or has expired.
var ErrNotFound = errors.New("no such run or artifact")

// ErrNotServed says the run's repository has no App installation crsp can use.
var ErrNotServed = errors.New("crsp has no GitHub installation for this repository")

// NeedsPermissionError says GitHub refused the download because the App lacks a permission; Grant holds the steps.
type NeedsPermissionError struct {
	Permission string
	Grant      repos.GrantView
}

func (e *NeedsPermissionError) Error() string {
	return "the GitHub App needs the permission " + e.Permission + " first"
}

// Granter reads the grant state of a permission: *repos.Service.
type Granter interface {
	Grant(ctx context.Context, p auth.Principal, in repos.GrantInput) (repos.GrantView, error)
}

// Permission names used in the answers.
const (
	PermChecksRead  = "checks_read"
	PermActionsRead = "actions_read"
)

// maxJobs bounds how many jobs of a run are asked for annotations.
const maxJobs = 40

// GH is the part of the GitHub client the service calls: *github.REST.
type GH interface {
	ListRunArtifacts(ctx context.Context, installationID int64, owner, repo string, runID int64) ([]github.RunArtifact, error)
	ArtifactDownloadURL(ctx context.Context, installationID int64, owner, repo string, artifactID int64) (string, error)
	ListCheckRunAnnotations(ctx context.Context, installationID int64, owner, repo string, checkRunID int64) ([]github.Annotation, error)
}

// Service reads the files of a run.
type Service struct {
	Data jobsdata.Reader
	GH   GH
	// Installation finds the App installation of a repository by its id.
	Installation func(ctx context.Context, repositoryID int64) (int64, error)
	// Grants gives the grant steps when GitHub refuses a download; nil answers a plain error.
	Grants Granter
	Now    func() time.Time
}

// Annotation is one annotation with the job it belongs to.
type Annotation struct {
	github.Annotation
	JobID   int64
	JobName string
}

// Annotations is the answer: Available is false when the permission is missing.
type Annotations struct {
	Items             []Annotation
	Available         bool
	MissingPermission string
}

// Artifacts is the answer: Available is false when the permission is missing.
type Artifacts struct {
	Items             []github.RunArtifact
	Available         bool
	MissingPermission string
}

type target struct {
	run        jobsdata.RunDetail
	inst       int64
	owner, rep string
}

func (s *Service) find(ctx context.Context, runID int64) (target, error) {
	d, ok, err := s.Data.GetRun(ctx, runID, 0)
	if err != nil {
		return target{}, err
	}
	if !ok {
		return target{}, ErrNotFound
	}
	owner, name, ok := strings.Cut(d.Repository, "/")
	if !ok || owner == "" || name == "" {
		return target{}, fmt.Errorf("%q is not owner/name", d.Repository)
	}
	inst, err := s.Installation(ctx, d.RepositoryID)
	if err != nil || inst == 0 {
		return target{}, ErrNotServed
	}
	return target{run: d, inst: inst, owner: owner, rep: name}, nil
}

// Annotations reads the annotations of every job of the newest attempt of a run (a job is a check run with its id).
// Errors, then warnings, then notices.
func (s *Service) Annotations(ctx context.Context, runID int64) (Annotations, error) {
	t, err := s.find(ctx, runID)
	if err != nil {
		return Annotations{}, err
	}
	out := Annotations{Available: true, Items: []Annotation{}}
	jobs := t.run.Jobs
	if len(jobs) > maxJobs {
		jobs = jobs[:maxJobs]
	}
	for _, j := range jobs {
		if j.State != jobsdata.Done {
			continue // an open job has no annotations worth showing yet
		}
		list, err := s.GH.ListCheckRunAnnotations(ctx, t.inst, t.owner, t.rep, j.ID)
		switch {
		case errors.Is(err, github.ErrForbidden):
			return Annotations{Available: false, MissingPermission: PermChecksRead, Items: []Annotation{}}, nil
		case errors.Is(err, github.ErrGone):
			continue
		case err != nil:
			return Annotations{}, err
		}
		for _, a := range list {
			out.Items = append(out.Items, Annotation{Annotation: a, JobID: j.ID, JobName: j.Name})
		}
	}
	rank := map[string]int{"error": 0, "warning": 1, "notice": 2}
	sort.SliceStable(out.Items, func(i, j int) bool { return rank[out.Items[i].Level] < rank[out.Items[j].Level] })
	return out, nil
}

// Artifacts lists what the run saved.
func (s *Service) Artifacts(ctx context.Context, runID int64) (Artifacts, error) {
	t, err := s.find(ctx, runID)
	if err != nil {
		return Artifacts{}, err
	}
	list, err := s.GH.ListRunArtifacts(ctx, t.inst, t.owner, t.rep, runID)
	switch {
	case errors.Is(err, github.ErrForbidden):
		return Artifacts{Available: false, MissingPermission: PermActionsRead, Items: []github.RunArtifact{}}, nil
	case errors.Is(err, github.ErrGone):
		return Artifacts{Available: true, Items: []github.RunArtifact{}}, nil
	case err != nil:
		return Artifacts{}, err
	}
	if list == nil {
		list = []github.RunArtifact{}
	}
	now := time.Now
	if s.Now != nil {
		now = s.Now
	}
	for i := range list {
		if !list[i].ExpiresAt.IsZero() && !list[i].ExpiresAt.After(now()) {
			list[i].Expired = true
		}
	}
	return Artifacts{Available: true, Items: list}, nil
}

// DownloadURL gives GitHub's short-lived address for one artifact of a run. The artifact must belong to the run, so a
// person cannot fetch another run's file through this route. An expired or unknown artifact is ErrNotFound.
func (s *Service) DownloadURL(ctx context.Context, p auth.Principal, runID, artifactID int64) (string, error) {
	t, err := s.find(ctx, runID)
	if err != nil {
		return "", err
	}
	list, err := s.GH.ListRunArtifacts(ctx, t.inst, t.owner, t.rep, runID)
	switch {
	case errors.Is(err, github.ErrForbidden):
		return "", s.needs(ctx, p, t.inst)
	case err != nil:
		return "", err
	}
	found := false
	for _, a := range list {
		if a.ID == artifactID && !a.Expired {
			found = true
		}
	}
	if !found {
		return "", ErrNotFound
	}
	u, err := s.GH.ArtifactDownloadURL(ctx, t.inst, t.owner, t.rep, artifactID)
	switch {
	case errors.Is(err, github.ErrGone):
		return "", ErrNotFound
	case errors.Is(err, github.ErrForbidden):
		return "", s.needs(ctx, p, t.inst)
	}
	return u, err
}

// needs makes the 409 error with the grant steps for the Actions permission.
func (s *Service) needs(ctx context.Context, p auth.Principal, inst int64) error {
	if s.Grants == nil {
		return errors.New("the GitHub App may not read this")
	}
	v, err := s.Grants.Grant(ctx, p, repos.GrantInput{Needs: []string{github.ActionsWrite}, InstallationID: inst})
	if err != nil {
		return err
	}
	return &NeedsPermissionError{Permission: "actions_write", Grant: v}
}
