package github

import (
	"context"
	"fmt"
)

// Public repositories and runner groups (D785, port P12). A runner group serves
// a public repository only when its allows_public_repositories setting is on.
// crsp changes that one setting, once, when the owner turns on a public
// repository, and never widens the group's visibility: the group stays limited
// to the selected repositories. The call needs organization admin permission;
// GitHub answers 403 otherwise and the caller says so (ErrForbidden).

// RunnerGroupPublic reads whether a group allows public repositories.
func (c *REST) RunnerGroupPublic(ctx context.Context, installationID int64, org string, groupID int64) (bool, error) {
	r, err := c.withInstallation(ctx, installationID, req{path: fmt.Sprintf("%s/actions/runner-groups/%d", orgPath(org), groupID)})
	if err != nil {
		return false, err
	}
	var out struct {
		AllowsPublic bool `json:"allows_public_repositories"`
	}
	if _, err := c.do(ctx, r, &out); err != nil {
		return false, err
	}
	return out.AllowsPublic, nil
}

// SetRunnerGroupPublic sets allows_public_repositories on a group
// (PATCH /orgs/{org}/actions/runner-groups/{id}). Only that field is sent.
func (c *REST) SetRunnerGroupPublic(ctx context.Context, installationID int64, org string, groupID int64, allow bool) error {
	r, err := c.withInstallation(ctx, installationID, req{method: "PATCH", write: true,
		path: fmt.Sprintf("%s/actions/runner-groups/%d", orgPath(org), groupID),
		body: map[string]any{"allows_public_repositories": allow}})
	if err != nil {
		return err
	}
	_, err = c.do(ctx, r, nil)
	return err
}

// EnsureRunnerGroupPublic turns the setting on when it is off. changed is true
// when it wrote; a group that already allows public repositories costs one read
// and no write, so asking again is harmless.
func (c *REST) EnsureRunnerGroupPublic(ctx context.Context, installationID int64, org string, groupID int64) (changed bool, err error) {
	on, err := c.RunnerGroupPublic(ctx, installationID, org, groupID)
	if err != nil || on {
		return false, err
	}
	if err := c.SetRunnerGroupPublic(ctx, installationID, org, groupID, true); err != nil {
		return false, err
	}
	return true, nil
}
