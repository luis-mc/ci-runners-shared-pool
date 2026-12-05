package github

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"
)

// ActionsPermissions is what GET /repos/{owner}/{repo}/actions/permissions
// says about a repository (Part 4 port, CRSP607).
type ActionsPermissions struct {
	// Enabled is false when GitHub Actions is off for the repository, so no
	// job, self-hosted or not, can start.
	Enabled bool
	// AllowedActions is "all", "local_only" or "selected"; the three keep
	// self-hosted runners usable.
	AllowedActions string
}

// ActionsPermissionsReader reads the Actions settings of a repository with
// the installation token. The App's existing Administration permission is
// enough; nothing new is asked for.
type ActionsPermissionsReader interface {
	GetActionsPermissions(ctx context.Context, installationID int64, owner, repo string) (ActionsPermissions, error)
}

// GetActionsPermissions implements ActionsPermissionsReader. A 403 or 404 comes
// back as ErrForbidden or ErrNotFound; the caller says "cannot read".
func (c *REST) GetActionsPermissions(ctx context.Context, installationID int64, owner, repo string) (ActionsPermissions, error) {
	r, err := c.installationReq(ctx, installationID, req{path: repoPath(owner, repo) + "/actions/permissions"})
	if err != nil {
		return ActionsPermissions{}, err
	}
	var out struct {
		Enabled        bool   `json:"enabled"`
		AllowedActions string `json:"allowed_actions"`
	}
	if _, err := c.do(ctx, r, &out); err != nil {
		return ActionsPermissions{}, err
	}
	return ActionsPermissions{Enabled: out.Enabled, AllowedActions: out.AllowedActions}, nil
}

// Organization Actions policy for repositories (CRSP614).
const (
	OrgReposAll      = "all"
	OrgReposNone     = "none"
	OrgReposSelected = "selected"
)

// OrgActionsPolicy is what GET /orgs/{org}/actions/permissions says about
// which repositories of the organization may use GitHub Actions.
type OrgActionsPolicy struct {
	// EnabledRepositories is "all", "none" or "selected".
	EnabledRepositories string
	// SelectedRepositoryIDs are the repositories allowed when it is "selected".
	SelectedRepositoryIDs []int64
}

// Allows says whether the repository may run jobs under this policy.
func (p OrgActionsPolicy) Allows(repoID int64) bool {
	switch p.EnabledRepositories {
	case OrgReposNone:
		return false
	case OrgReposSelected:
		for _, id := range p.SelectedRepositoryIDs {
			if id == repoID {
				return true
			}
		}
		return false
	}
	return true
}

// OrgActionsPolicyReader reads the organization's Actions policy with the
// installation token. It uses the permissions the App already holds; a refused
// read comes back as ErrForbidden and the caller says nothing.
type OrgActionsPolicyReader interface {
	GetOrgActionsPolicy(ctx context.Context, installationID int64, org string) (OrgActionsPolicy, error)
}

// GetOrgActionsPolicy implements OrgActionsPolicyReader.
func (c *REST) GetOrgActionsPolicy(ctx context.Context, installationID int64, org string) (OrgActionsPolicy, error) {
	r, err := c.withInstallation(ctx, installationID, req{path: orgPath(org) + "/actions/permissions"})
	if err != nil {
		return OrgActionsPolicy{}, err
	}
	var out struct {
		Enabled string `json:"enabled_repositories"`
	}
	if _, err := c.do(ctx, r, &out); err != nil {
		return OrgActionsPolicy{}, err
	}
	pol := OrgActionsPolicy{EnabledRepositories: out.Enabled}
	if out.Enabled != OrgReposSelected {
		return pol, nil
	}
	lr, err := c.withInstallation(ctx, installationID, req{path: orgPath(org) + "/actions/permissions/repositories"})
	if err != nil {
		return OrgActionsPolicy{}, err
	}
	err = c.getAll(ctx, lr, func(raw json.RawMessage) error {
		var page struct {
			Repositories []struct {
				ID int64 `json:"id"`
			} `json:"repositories"`
		}
		if err := json.Unmarshal(raw, &page); err != nil {
			return err
		}
		for _, x := range page.Repositories {
			pol.SelectedRepositoryIDs = append(pol.SelectedRepositoryIDs, x.ID)
		}
		return nil
	})
	return pol, err
}

// PullRequestInfo is the state of one pull request as GitHub has it.
type PullRequestInfo struct {
	Number int
	URL    string
	// State is "open" or "closed".
	State  string
	Merged bool
}

// PullRequestReader reads one pull request.
type PullRequestReader interface {
	GetPullRequest(ctx context.Context, installationID int64, owner, repo string, number int) (PullRequestInfo, error)
}

// GetPullRequest implements PullRequestReader.
func (c *REST) GetPullRequest(ctx context.Context, installationID int64, owner, repo string, number int) (PullRequestInfo, error) {
	r, err := c.installationReq(ctx, installationID, req{path: fmt.Sprintf("%s/pulls/%d", repoPath(owner, repo), number)})
	if err != nil {
		return PullRequestInfo{}, err
	}
	var out struct {
		Number  int    `json:"number"`
		HTMLURL string `json:"html_url"`
		State   string `json:"state"`
		Merged  bool   `json:"merged"`
	}
	if _, err := c.do(ctx, r, &out); err != nil {
		return PullRequestInfo{}, err
	}
	return PullRequestInfo{Number: out.Number, URL: out.HTMLURL, State: out.State, Merged: out.Merged}, nil
}

var (
	_ ActionsPermissionsReader = (*REST)(nil)
	_ PullRequestReader        = (*REST)(nil)
	_ OrgActionsPolicyReader   = (*REST)(nil)
)

// IsForbiddenOrMissing says whether a read was refused: the permission is
// missing, or the repository is not visible to the installation.
func IsForbiddenOrMissing(err error) bool {
	return errors.Is(err, ErrForbidden) || errors.Is(err, ErrNotFound)
}

// PullRequestEvent is the part of a pull_request webhook the runs-on pull
// request state reads.
type PullRequestEvent struct {
	Action     string
	Repository string // owner/name
	Number     int
	URL        string
	Merged     bool
	Closed     bool
	Branch     string // the head branch
	At         time.Time
}

// PullRequestEvents is implemented by an events receiver that wants the
// `pull_request` webhook (CRSP607).
type PullRequestEvents interface {
	PullRequest(PullRequestEvent)
}

// ParsePullRequestEvent reads a pull_request webhook body.
func ParsePullRequestEvent(body []byte) (PullRequestEvent, error) {
	var ev struct {
		Action      string `json:"action"`
		Number      int    `json:"number"`
		PullRequest struct {
			HTMLURL string `json:"html_url"`
			State   string `json:"state"`
			Merged  bool   `json:"merged"`
			Head    struct {
				Ref string `json:"ref"`
			} `json:"head"`
		} `json:"pull_request"`
		Repository struct {
			FullName string `json:"full_name"`
		} `json:"repository"`
	}
	if err := json.Unmarshal(body, &ev); err != nil {
		return PullRequestEvent{}, err
	}
	if ev.Repository.FullName == "" || ev.Number == 0 {
		return PullRequestEvent{}, errors.New("github: pull_request event without repository or number")
	}
	return PullRequestEvent{Action: ev.Action, Repository: ev.Repository.FullName, Number: ev.Number,
		URL: ev.PullRequest.HTMLURL, Merged: ev.PullRequest.Merged, Closed: ev.PullRequest.State == "closed",
		Branch: ev.PullRequest.Head.Ref}, nil
}
