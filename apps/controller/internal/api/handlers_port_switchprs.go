// Console port (LOOK434, port T8): the pull requests of Turn on and Merge them for me (D779, D805).
// This file is T8's alone.

package api

import (
	"context"
	"sync"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// SwitchPRs is the pull request of Turn on: its state comes from the stored runs-on pull request (the
// pull_request webhook keeps it), and Merge them for me calls GitHub through Merger.
type SwitchPRs struct {
	Repos  *repos.Service
	Merger github.PullRequestMerger

	mu    sync.Mutex
	needs map[int64]bool // D805: crsp tried, branch protection wants a review
}

var (
	switchPRsMu sync.RWMutex
	switchPRs   *SwitchPRs
)

// SetSwitchPRs wires the service the two routes use; nil leaves them answering 501. The controller wiring
// calls it once (it owns the *github.REST and the repos service).
func SetSwitchPRs(s *SwitchPRs) {
	switchPRsMu.Lock()
	defer switchPRsMu.Unlock()
	switchPRs = s
}

func currentSwitchPRs() *SwitchPRs {
	switchPRsMu.RLock()
	defer switchPRsMu.RUnlock()
	return switchPRs
}

// switchState maps the stored pull request state to the contract's: none, open or merged. A closed pull
// request without a merge reads none, so Turn on can open another.
func switchState(pr *repos.RunsOnPRState) gen.SwitchPrState {
	switch {
	case pr == nil:
		return gen.SwitchPrStateNone
	case pr.State == repos.PRStateMerged:
		return gen.SwitchPrStateMerged
	case pr.State == repos.PRStateOpened:
		return gen.SwitchPrStateOpen
	}
	return gen.SwitchPrStateNone
}

// Get is the pull request of one repository.
func (s *SwitchPRs) Get(ctx context.Context, p auth.Principal, id int64) (gen.SwitchPr, error) {
	v, err := s.Repos.Get(ctx, p, id)
	if err != nil {
		return gen.SwitchPr{}, err
	}
	return s.of(v), nil
}

func (s *SwitchPRs) of(v repos.RepositoryView) gen.SwitchPr {
	out := gen.SwitchPr{RepositoryId: v.ID, State: switchState(v.RunsOnPR)}
	if out.State == gen.SwitchPrStateNone {
		return out
	}
	n, u := v.RunsOnPR.Number, v.RunsOnPR.URL
	out.Number, out.HtmlUrl = &n, &u
	s.mu.Lock()
	review := s.needs[v.ID]
	s.mu.Unlock()
	if review && out.State == gen.SwitchPrStateOpen {
		t := true
		out.NeedsReview = &t
	}
	return out
}

// Merge merges each open pull request crsp opened (PUT .../pulls/{n}/merge). One that branch protection
// refuses stays open with needs_review (D805). A merged one is recorded at once; the webhook says it again.
func (s *SwitchPRs) Merge(ctx context.Context, p auth.Principal, ids []int64) ([]gen.SwitchPrMergeResult, error) {
	if err := auth.Require(p, auth.RoleAdmin); err != nil {
		return nil, err
	}
	out := make([]gen.SwitchPrMergeResult, 0, len(ids))
	for _, id := range ids {
		v, err := s.Repos.Get(ctx, p, id)
		if err != nil {
			return nil, err
		}
		if switchState(v.RunsOnPR) == gen.SwitchPrStateOpen {
			res, err := s.Merger.MergePullRequest(ctx, v.InstallationID, v.Owner, v.Name, v.RunsOnPR.Number)
			if err != nil {
				return nil, err
			}
			switch {
			case res.Merged:
				s.setNeeds(id, false)
				if err := s.Repos.PullRequestEvent(ctx, github.PullRequestEvent{Action: "closed", Repository: v.FullName,
					Number: v.RunsOnPR.Number, URL: v.RunsOnPR.URL, Closed: true, Merged: true}); err != nil {
					return nil, err
				}
			case res.NeedsReview:
				s.setNeeds(id, true)
			}
			if v, err = s.Repos.Get(ctx, p, id); err != nil {
				return nil, err
			}
		}
		one := s.of(v)
		out = append(out, gen.SwitchPrMergeResult{RepositoryId: one.RepositoryId, State: one.State,
			Number: one.Number, HtmlUrl: one.HtmlUrl, NeedsReview: one.NeedsReview})
	}
	return out, nil
}

func (s *SwitchPRs) setNeeds(id int64, v bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.needs == nil {
		s.needs = map[int64]bool{}
	}
	s.needs[id] = v
}

// GetRepositorySwitchPr implements GET /api/v1/repositories/{repositoryId}/switch-pr.
func (s *server) GetRepositorySwitchPr(ctx context.Context, req gen.GetRepositorySwitchPrRequestObject) (gen.GetRepositorySwitchPrResponseObject, error) {
	svc := currentSwitchPRs()
	if svc == nil {
		return gen.GetRepositorySwitchPrdefaultJSONResponse{StatusCode: 501, Body: notImplemented()}, nil
	}
	out, err := svc.Get(ctx, s.principal(ctx), req.RepositoryId)
	if err != nil {
		code, body := failure(err)
		return gen.GetRepositorySwitchPrdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.GetRepositorySwitchPr200JSONResponse(out), nil
}

// MergeSwitchPrs implements POST /api/v1/switch-prs/merge.
func (s *server) MergeSwitchPrs(ctx context.Context, req gen.MergeSwitchPrsRequestObject) (gen.MergeSwitchPrsResponseObject, error) {
	svc := currentSwitchPRs()
	if svc == nil {
		return gen.MergeSwitchPrsdefaultJSONResponse{StatusCode: 501, Body: notImplemented()}, nil
	}
	if req.Body == nil {
		code, body := failure(auth.Invalid("name the repositories"))
		return gen.MergeSwitchPrsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	items, err := svc.Merge(ctx, s.principal(ctx), req.Body.RepositoryIds)
	if err != nil {
		code, body := failure(err)
		return gen.MergeSwitchPrsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.MergeSwitchPrs200JSONResponse(gen.SwitchPrMergeResultList{Items: items}), nil
}
