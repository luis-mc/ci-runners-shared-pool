package api

// GET /api/v1/commits/{sha}/checks (port P7): every check run and status of one commit, which of them branch
// protection requires, and the optional App permissions that would show more. Q-R2: a missing permission is
// named in missing_permissions and the answer still comes.

import (
	"context"
	"net/http"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// GetCommitChecks implements GET /api/v1/commits/{sha}/checks.
func (s *server) GetCommitChecks(ctx context.Context, req gen.GetCommitChecksRequestObject) (gen.GetCommitChecksResponseObject, error) {
	fail := func(status int, code, msg string) (gen.GetCommitChecksResponseObject, error) {
		return gen.GetCommitChecksdefaultJSONResponse{StatusCode: status, Body: errBody(code, msg)}, nil
	}
	if s.opts.RunControl == nil {
		return fail(http.StatusNotImplemented, CodeNotImplemented, "this operation is not built yet")
	}
	if !commitSHA.MatchString(req.Sha) {
		return fail(http.StatusBadRequest, CodeBadRequest, "name the commit with 7 to 40 hex characters")
	}
	repo := ""
	if req.Params.Repository != nil {
		repo = strings.TrimSpace(*req.Params.Repository)
		if repo != "" && strings.Count(repo, "/") != 1 {
			return fail(http.StatusBadRequest, CodeBadRequest, "name the repository as owner/repo")
		}
	}
	c, err := s.opts.RunControl.Checks(ctx, req.Sha, repo)
	if err != nil {
		code, body := s.runControlFailure(err, "commit")
		return gen.GetCommitChecksdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	out := gen.CommitChecks{Sha: c.SHA, Repository: c.Repository, RequiredKnown: c.RequiredKnown,
		Items: make([]gen.CommitCheck, 0, len(c.Items)), Mergeable: c.Mergeable}
	if c.Message != "" {
		out.Message = &c.Message
	}
	if c.Branch != "" {
		out.Branch = &c.Branch
	}
	if len(c.MissingPermissions) > 0 {
		out.MissingPermissions = &c.MissingPermissions
	}
	if pr := c.PullRequest; pr != nil {
		out.PullRequest = &struct {
			Number int     `json:"number"`
			Title  string  `json:"title"`
			Url    *string `json:"url,omitempty"`
		}{Number: pr.Number, Title: pr.Title}
		if pr.URL != "" {
			u := pr.URL
			out.PullRequest.Url = &u
		}
	}
	for _, it := range c.Items {
		ci := gen.CommitCheck{Name: it.Name, State: gen.CommitCheckState(it.State), External: it.External, Required: it.Required}
		if it.Where != "" {
			w := it.Where
			ci.Where = &w
		}
		if it.Seconds > 0 {
			sec := it.Seconds
			ci.Seconds = &sec
		}
		if it.RunID != 0 {
			id := it.RunID
			ci.RunId = &id
		}
		if it.JobID != 0 {
			id := it.JobID
			ci.JobId = &id
		}
		if it.FailedStep != "" {
			st := it.FailedStep
			ci.FailedStep = &st
		}
		if it.Note != "" {
			n := it.Note
			ci.Note = &n
		}
		out.Items = append(out.Items, ci)
	}
	return gen.GetCommitChecks200JSONResponse(out), nil
}
