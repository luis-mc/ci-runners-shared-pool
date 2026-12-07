package api

// Search the logs of every job of one run (CRSP729). A read: no audit row. It asks the job log service for one
// job at a time, so the log of a job is read from GitHub at most once (the service caches it) and the secrets
// are redacted the same way as in the log view. Every bound is here: the query length, the hits in all, the
// hits per job, and the time of the whole search.

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/joblog"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

// Bounds of one run log search.
const (
	maxRunLogQuery   = 200
	maxRunLogHits    = 100
	maxRunLogJobHits = 20
	runLogSearchTime = 15 * time.Second
)

// JobLogSearcher is the part of *joblog.Service the search needs. The service wired as JobLog has it; a JobLog
// without it answers 501.
type JobLogSearcher interface {
	Search(ctx context.Context, jobID int64, q joblog.SearchQuery) (joblog.SearchResult, error)
}

// SearchRunLog implements GET /api/v1/runs/{runId}/log-search.
func (s *server) SearchRunLog(ctx context.Context, req gen.SearchRunLogRequestObject) (gen.SearchRunLogResponseObject, error) {
	fail := func(status int, code, msg string) (gen.SearchRunLogResponseObject, error) {
		return gen.SearchRunLogdefaultJSONResponse{StatusCode: status, Body: errBody(code, msg)}, nil
	}
	var searcher JobLogSearcher
	if s.opts.JobLog != nil {
		searcher, _ = s.opts.JobLog.(JobLogSearcher)
	}
	if searcher == nil || s.opts.JobsData == nil {
		return fail(http.StatusNotImplemented, CodeNotImplemented, "this operation is not built yet")
	}
	q := ""
	if req.Params.Q != nil {
		q = strings.TrimSpace(*req.Params.Q)
	}
	if q == "" {
		return fail(http.StatusBadRequest, CodeBadRequest, "q must hold at least one character")
	}
	if utf8.RuneCountInString(q) > maxRunLogQuery {
		return fail(http.StatusBadRequest, CodeBadRequest, "q must be at most 200 characters")
	}
	attempt := 0
	if req.Params.Attempt != nil {
		attempt = *req.Params.Attempt
		if attempt < 1 {
			return fail(http.StatusBadRequest, CodeBadRequest, "attempt must be a positive number")
		}
	}
	run, ok, err := s.opts.JobsData.GetRun(ctx, req.RunId, attempt)
	if err != nil {
		s.opts.Logger.Error("run log search", "run", req.RunId, "err", err)
		return fail(http.StatusInternalServerError, CodeInternal, "internal error")
	}
	if !ok {
		return fail(http.StatusNotFound, CodeNotFound, "no such run")
	}
	sctx, cancel := context.WithTimeout(ctx, runLogSearchTime)
	defer cancel()
	out := gen.RunLogSearch{Query: q, Hits: []gen.RunLogHit{}, Jobs: make([]gen.RunLogSearchJob, 0, len(run.Jobs))}
	for _, j := range run.Jobs {
		row := gen.RunLogSearchJob{JobId: j.ID, JobName: j.Name, State: gen.RunLogSearchJobStateSearched}
		left := maxRunLogHits - len(out.Hits)
		switch {
		case j.State != jobsdata.Done:
			// The log is complete only after the job ends: no call to GitHub for a job that has not.
			row.State = gen.RunLogSearchJobStateRunning
		case left <= 0 || sctx.Err() != nil:
			row.State = gen.RunLogSearchJobStateSkipped
			out.Truncated = true
		default:
			res, err := searcher.Search(sctx, j.ID, joblog.SearchQuery{Text: q, MaxHits: min(left, maxRunLogJobHits)})
			var need *joblog.NeedsPermissionError
			switch {
			case errors.As(err, &need):
				return gen.SearchRunLog409JSONResponse(jobLogPermissionBody(need)), nil
			case errors.Is(err, joblog.ErrNotServed):
				return fail(http.StatusConflict, "not_served", "crsp has no GitHub installation for this repository")
			case errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled):
				if ctx.Err() != nil { // the caller left
					return fail(http.StatusServiceUnavailable, CodeInternal, "the request was cancelled")
				}
				row.State = gen.RunLogSearchJobStateSkipped
				out.Truncated = true
			case err != nil:
				s.opts.Logger.Error("run log search", "job", j.ID, "err", err)
				row.State = gen.RunLogSearchJobStateFailed
			}
			if err == nil || row.State == gen.RunLogSearchJobStateSkipped {
				fillRunLogJob(&row, &out, j.ID, j.Name, res)
			}
			if err == nil && !res.Available {
				row.State = gen.RunLogSearchJobStateRunning
				if res.Reason == joblog.ReasonExpired {
					row.State = gen.RunLogSearchJobStateExpired
				}
			}
		}
		out.Jobs = append(out.Jobs, row)
	}
	return gen.SearchRunLog200JSONResponse(out), nil
}

// fillRunLogJob copies the hits of one job into the answer and sets the job row's counts and flags.
func fillRunLogJob(row *gen.RunLogSearchJob, out *gen.RunLogSearch, jobID int64, jobName string, res joblog.SearchResult) {
	for _, h := range res.Hits {
		hit := gen.RunLogHit{JobId: jobID, JobName: jobName, StepNumber: h.Step, StepName: h.StepName, Line: h.Line,
			Text: h.Text, MatchStart: h.Start, MatchEnd: h.End}
		if h.Truncated {
			t := true
			hit.LineCut = &t
		}
		out.Hits = append(out.Hits, hit)
	}
	row.Hits = len(res.Hits)
	if res.Capped {
		t := true
		row.Capped = &t
		out.Truncated = true
	}
	if res.LogCut {
		t := true
		row.LogCut = &t
		out.Truncated = true
	}
}
