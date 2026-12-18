// Console port (LOOK434, port T8): Run a test job now (D800).
// This file is T8's alone.

package api

import (
	"context"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

var (
	testJobsMu sync.RWMutex
	testJobs   *jobsvc.TestJobs
)

// SetTestJobs wires the service the two routes use; nil leaves them answering 501. NewTestJobs builds it.
func SetTestJobs(t *jobsvc.TestJobs) {
	testJobsMu.Lock()
	defer testJobsMu.Unlock()
	testJobs = t
}

func currentTestJobs() *jobsvc.TestJobs {
	testJobsMu.RLock()
	defer testJobsMu.RUnlock()
	return testJobs
}

// PlannedMachine names the machine the plan picked for a repository (D808); ok is false when the plan has none.
type PlannedMachine func(ctx context.Context, repositoryID int64) (id, name string, ok bool)

// NewTestJobs builds the test job service from the repositories, the machines and the GitHub client. The job
// runs on the planned machine when it is Ready, else on the first Ready machine (D808); planned may be nil.
func NewTestJobs(rp *repos.Service, ms MachinesService, gh github.TestJobRunner, planned PlannedMachine) *jobsvc.TestJobs {
	return jobsvc.NewTestJobs(jobsvc.TestJobDeps{
		Target: func(ctx context.Context, id int64) (jobsvc.TestTarget, error) {
			p, _ := PrincipalFrom(ctx) // the person who pressed the button reads the repository
			v, err := rp.Get(ctx, p, id)
			if err != nil {
				return jobsvc.TestTarget{}, err
			}
			return jobsvc.TestTarget{RepositoryID: id, Installation: v.InstallationID, Owner: v.Owner, Name: v.Name, DefaultRef: v.DefaultBranch}, nil
		},
		Machine: func(ctx context.Context, id int64) (jobsvc.TestMachine, bool, error) {
			views, err := ms.List(ctx)
			if err != nil {
				return jobsvc.TestMachine{}, false, err
			}
			var first *jobsvc.TestMachine
			for _, v := range views {
				m := v.Machine
				if !m.Online || !m.Taking.Taking || m.State != machines.StateActive {
					continue
				}
				cand := jobsvc.TestMachine{ID: m.ID, Name: m.Name}
				if planned != nil {
					if pid, _, ok := planned(ctx, id); ok && pid == m.ID {
						return cand, true, nil
					}
				}
				if first == nil {
					first = &cand
				}
			}
			if first == nil {
				return jobsvc.TestMachine{}, false, nil
			}
			return *first, true, nil
		},
		Dispatch: func(ctx context.Context, t jobsvc.TestTarget, m jobsvc.TestMachine) error {
			ref := t.Ref
			if ref == "" {
				ref = t.DefaultRef
			}
			return gh.DispatchTestJob(ctx, t.Installation, t.Owner, t.Name, ref, m.Name)
		},
		Run: func(ctx context.Context, t jobsvc.TestTarget, since time.Time) (jobsvc.TestRunInfo, bool, error) {
			r, ok, err := gh.LatestTestRun(ctx, t.Installation, t.Owner, t.Name, since)
			return jobsvc.TestRunInfo{RunID: r.ID, Status: r.Status, Conclusion: r.Conclusion}, ok, err
		},
	})
}

func testJobBody(j jobsvc.TestJob) gen.TestJob {
	out := gen.TestJob{Id: j.ID, RepositoryId: j.RepositoryID, Repo: j.Repo, State: gen.TestJobState(j.State), Machine: j.Machine}
	name, secs := j.Name, j.Seconds
	out.Name, out.Seconds = &name, &secs
	if j.MachineID != "" {
		id := j.MachineID
		out.MachineId = &id
	}
	if j.RunID != 0 {
		r := j.RunID
		out.RunId = &r
	}
	return out
}

func testJobList(js []jobsvc.TestJob) gen.TestJobList {
	out := gen.TestJobList{Items: make([]gen.TestJob, 0, len(js))}
	for _, j := range js {
		out.Items = append(out.Items, testJobBody(j))
	}
	return out
}

// StartTestJobs implements POST /api/v1/test-jobs.
func (s *server) StartTestJobs(ctx context.Context, req gen.StartTestJobsRequestObject) (gen.StartTestJobsResponseObject, error) {
	svc := currentTestJobs()
	if svc == nil {
		return gen.StartTestJobsdefaultJSONResponse{StatusCode: 501, Body: notImplemented()}, nil
	}
	if req.Body == nil || len(req.Body.RepositoryIds) == 0 {
		code, body := failure(auth.Invalid("name the repositories"))
		return gen.StartTestJobsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	js, err := svc.Start(ctx, req.Body.RepositoryIds)
	if err != nil {
		code, body := failure(err)
		return gen.StartTestJobsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.StartTestJobs202JSONResponse(testJobList(js)), nil
}

// ListTestJobs implements GET /api/v1/test-jobs.
func (s *server) ListTestJobs(ctx context.Context, req gen.ListTestJobsRequestObject) (gen.ListTestJobsResponseObject, error) {
	svc := currentTestJobs()
	if svc == nil {
		return gen.ListTestJobsdefaultJSONResponse{StatusCode: 501, Body: notImplemented()}, nil
	}
	var ids []int64
	if req.Params.RepositoryIds != nil {
		ids = *req.Params.RepositoryIds
	}
	return gen.ListTestJobs200JSONResponse(testJobList(svc.List(ctx, ids))), nil
}
