package api

// The repository activity route (CRSP728): what each repository is doing now and how its latest runs ended.

import (
	"context"
	"net/http"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

const (
	defaultActivityHours = 24
	maxActivityHours     = 168
	defaultActivityLimit = 100
	maxActivityLimit     = 200
)

// GetRepositoryActivity implements GET /api/v1/repositories/activity.
func (s *server) GetRepositoryActivity(ctx context.Context, req gen.GetRepositoryActivityRequestObject) (gen.GetRepositoryActivityResponseObject, error) {
	fail := func(status int, code, msg string) (gen.GetRepositoryActivityResponseObject, error) {
		return gen.GetRepositoryActivitydefaultJSONResponse{StatusCode: status, Body: errBody(code, msg)}, nil
	}
	var ar jobsdata.ActivityReader
	if s.opts.JobsData != nil {
		ar, _ = jobsdata.As[jobsdata.ActivityReader](s.opts.JobsData)
	}
	if ar == nil {
		return fail(http.StatusNotImplemented, CodeNotImplemented, "this operation is not built yet")
	}
	hours, limit, repoID := defaultActivityHours, defaultActivityLimit, int64(0)
	p := req.Params
	if p.WindowHours != nil {
		hours = *p.WindowHours
	}
	if p.Limit != nil {
		limit = *p.Limit
	}
	if p.RepositoryId != nil {
		repoID = *p.RepositoryId
	}
	if hours < 1 || hours > maxActivityHours {
		return fail(http.StatusBadRequest, CodeBadRequest, "window_hours must be 1 to 168")
	}
	if limit < 1 || limit > maxActivityLimit {
		return fail(http.StatusBadRequest, CodeBadRequest, "limit must be 1 to 200")
	}
	if repoID < 0 {
		return fail(http.StatusBadRequest, CodeBadRequest, "repository_id must be a positive number")
	}
	now := s.now()
	rows, total, err := ar.RepositoryActivity(ctx, now.Add(-timeHours(hours)), repoID, limit)
	if err != nil {
		s.opts.Logger.Error("repository activity", "err", err)
		return fail(http.StatusInternalServerError, CodeInternal, "internal error")
	}
	out := gen.RepositoryActivityList{Items: make([]gen.RepositoryActivity, 0, len(rows)), WindowHours: hours,
		Total: total, Truncated: total > len(rows), GeneratedAt: now}
	for _, r := range rows {
		out.Items = append(out.Items, toRepositoryActivity(r))
	}
	return gen.GetRepositoryActivity200JSONResponse(out), nil
}

func toRepositoryActivity(r jobsdata.RepoActivity) gen.RepositoryActivity {
	a := gen.RepositoryActivity{RepositoryId: r.RepositoryID, Repository: r.Repository,
		RunsActive: r.RunsActive, RunsWaiting: r.RunsWaiting, JobsRunning: r.JobsRunning, JobsWaiting: r.JobsWaiting,
		JobsFinished: r.JobsFinished, JobsFailed: r.JobsFailed, LastRuns: make([]gen.RepositoryLastRun, 0, len(r.Last))}
	switch {
	case r.JobsRunning > 0:
		a.State = gen.RepositoryActivityStateActive
	case r.JobsWaiting > 0:
		a.State = gen.RepositoryActivityStateWaiting
	default:
		a.State = gen.RepositoryActivityStateIdle
	}
	passed := 0
	for _, l := range r.Last {
		res := gen.JobResult(l.Result)
		if l.Result == jobsdata.Success {
			passed++
		}
		a.LastRuns = append(a.LastRuns, gen.RepositoryLastRun{RunId: l.RunID, Attempt: l.Attempt, Result: res, CreatedAt: l.CreatedAt})
	}
	if len(r.Last) > 0 {
		rate := float32(passed) / float32(len(r.Last))
		a.PassRate = &rate
	}
	return a
}

func timeHours(h int) time.Duration { return time.Duration(h) * time.Hour }

// GetJobUsageFacts implements GET /api/v1/jobs/{jobId}/usage-facts (CRSP728): what crsp recorded about a job.
func (s *server) GetJobUsageFacts(ctx context.Context, req gen.GetJobUsageFactsRequestObject) (gen.GetJobUsageFactsResponseObject, error) {
	fail := func(status int, code, msg string) (gen.GetJobUsageFactsResponseObject, error) {
		return gen.GetJobUsageFactsdefaultJSONResponse{StatusCode: status, Body: errBody(code, msg)}, nil
	}
	var ur jobsdata.UsageReader
	if s.opts.JobsData != nil {
		ur, _ = jobsdata.As[jobsdata.UsageReader](s.opts.JobsData)
	}
	if ur == nil {
		return fail(http.StatusNotImplemented, CodeNotImplemented, "this operation is not built yet")
	}
	d, ok, err := s.opts.JobsData.GetJob(ctx, req.JobId)
	if err != nil {
		s.opts.Logger.Error("job usage facts", "job", req.JobId, "err", err)
		return fail(http.StatusInternalServerError, CodeInternal, "internal error")
	}
	if !ok {
		return fail(http.StatusNotFound, CodeNotFound, "no such job")
	}
	u, _, err := ur.GetJobUsage(ctx, req.JobId)
	if err != nil {
		s.opts.Logger.Error("job usage facts", "job", req.JobId, "err", err)
		return fail(http.StatusInternalServerError, CodeInternal, "internal error")
	}
	return gen.GetJobUsageFacts200JSONResponse(toJobUsageFacts(d.Job, u)), nil
}

func toJobUsageFacts(j jobsdata.Job, u jobsdata.JobUsage) gen.JobUsageFacts {
	out := gen.JobUsageFacts{JobId: j.ID, DiskWrittenBytes: u.DiskWrittenBytes}
	if l := u.Load; l != nil {
		out.MachineLoadAtStart = &gen.MachineLoadAtStart{At: l.At}
		if l.CPUPct != nil {
			out.MachineLoadAtStart.CpuPct = ptrOf(float32(*l.CPUPct))
		}
		if l.MemoryPct != nil {
			out.MachineLoadAtStart.MemoryPct = ptrOf(float32(*l.MemoryPct))
		}
	}
	// The runner is prepared from the slot to GitHub starting the job; a job that took no slot has no such time.
	if !j.SlotAt.IsZero() && !j.StartedAt.IsZero() && !j.StartedAt.Before(j.SlotAt) {
		p := &gen.RunnerPrepared{Seconds: ptrOf(int(j.StartedAt.Sub(j.SlotAt) / time.Second))}
		switch j.RunnerKind {
		case jobsdata.Ephemeral:
			p.Kind = ptrOf(gen.Fresh)
		case jobsdata.Persistent:
			p.Kind = ptrOf(gen.Reused)
		}
		out.RunnerPrepared = p
	}
	return out
}
