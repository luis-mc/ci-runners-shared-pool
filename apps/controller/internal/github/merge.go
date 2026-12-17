package github

import (
	"context"
	"errors"
	"fmt"
	"net/http"
)

// MergeResult is what PUT .../pulls/{n}/merge did (LOOK434, D805).
type MergeResult struct {
	// Merged is true when GitHub merged the pull request.
	Merged bool
	// NeedsReview is true when branch protection refused the merge (a review or a required check is
	// missing). The pull request stays open and the person merges it on GitHub (D805).
	NeedsReview bool
	// Message is GitHub's words for a refusal.
	Message string
}

// MergePullRequest merges one pull request (PUT /repos/{owner}/{repo}/pulls/{n}/merge). It needs the App's
// contents and pull requests write permissions. GitHub answers 405 when the pull request is not mergeable,
// which is how branch protection refuses it: that is NeedsReview, not an error. A pull request that is
// already merged (405 "already merged" or 404 for a gone one) is an error the caller reads from the webhook.
func (c *REST) MergePullRequest(ctx context.Context, id int64, owner, repo string, number int) (MergeResult, error) {
	r, err := c.installationReq(ctx, id, req{method: http.MethodPut, write: true,
		path: fmt.Sprintf("%s/pulls/%d/merge", repoPath(owner, repo), number), body: map[string]string{"merge_method": "merge"}})
	if err != nil {
		return MergeResult{}, err
	}
	var out struct {
		Merged  bool   `json:"merged"`
		Message string `json:"message"`
	}
	if _, err := c.do(ctx, r, &out); err != nil {
		var ae *APIError
		if errors.As(err, &ae) && (ae.Status == http.StatusMethodNotAllowed || ae.Status == http.StatusConflict) {
			return MergeResult{NeedsReview: true, Message: ae.Message}, nil
		}
		return MergeResult{}, err
	}
	return MergeResult{Merged: out.Merged, NeedsReview: !out.Merged, Message: out.Message}, nil
}

// PullRequestMerger merges a pull request; *REST implements it.
type PullRequestMerger interface {
	MergePullRequest(ctx context.Context, installationID int64, owner, repo string, number int) (MergeResult, error)
}

var _ PullRequestMerger = (*REST)(nil)
