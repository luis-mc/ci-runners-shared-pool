package runctl

import (
	"context"
	"errors"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

type fakeData struct {
	jobsdata.Reader
}

func (fakeData) GetJob(_ context.Context, id int64) (jobsdata.JobDetail, bool, error) {
	if id != 7 {
		return jobsdata.JobDetail{}, false, nil
	}
	return jobsdata.JobDetail{Job: jobsdata.Job{ID: 7, RepositoryID: 3, Repository: "alice/demo", RunID: 500}}, true, nil
}

func (fakeData) GetRun(_ context.Context, runID int64, _ int) (jobsdata.RunDetail, bool, error) {
	if runID != 500 {
		return jobsdata.RunDetail{}, false, nil
	}
	return jobsdata.RunDetail{RunRow: jobsdata.RunRow{Run: jobsdata.Run{RepositoryID: 3, Repository: "alice/demo", RunID: 500, Attempt: 1}}, Jobs: []jobsdata.Job{{ID: 7, RunID: 500}}}, true, nil
}

type fakeGH struct {
	calls   []string
	err     error
	debug   bool
	job     int64
	attempt int
}

func (f *fakeGH) RerunFailedJobsWith(_ context.Context, _ int64, _, _ string, _ int64, o github.RerunOptions) error {
	f.calls = append(f.calls, "rerun")
	f.debug = o.Debug
	return f.err
}

func (f *fakeGH) RerunAllJobs(_ context.Context, _ int64, _, _ string, _ int64, o github.RerunOptions) error {
	f.calls = append(f.calls, "rerun-all")
	f.debug = o.Debug
	return f.err
}

func (f *fakeGH) RerunJob(_ context.Context, _ int64, _, _ string, job int64, o github.RerunOptions) error {
	f.calls = append(f.calls, "rerun-job")
	f.debug, f.job = o.Debug, job
	return f.err
}

func (f *fakeGH) ForceCancelWorkflowRun(_ context.Context, _ int64, _, _ string, _ int64) error {
	f.calls = append(f.calls, "force-cancel")
	return f.err
}

func (f *fakeGH) RunAttempt(context.Context, int64, string, string, int64) (int, error) {
	return f.attempt, nil
}

func (f *fakeGH) CancelWorkflowRun(_ context.Context, inst int64, owner, repo string, run int64) error {
	f.calls = append(f.calls, "cancel")
	return f.err
}

type fakeGrants struct {
	ready bool
	seen  []string
}

func (g *fakeGrants) Grant(_ context.Context, _ auth.Principal, in repos.GrantInput) (repos.GrantView, error) {
	g.seen = in.Needs
	if g.ready {
		return repos.GrantView{Ready: true, InstallationID: in.InstallationID}, nil
	}
	return repos.GrantView{Next: "ask", Missing: in.Needs, InstallationID: in.InstallationID}, nil
}

type row struct {
	actor  audit.Actor
	action string
	target audit.Target
}

type fakeAudit struct{ rows []row }

func (f *fakeAudit) Record(_ context.Context, a audit.Actor, action string, t audit.Target, _ map[string]any) error {
	f.rows = append(f.rows, row{a, action, t})
	return nil
}

func (f *fakeAudit) RecordRefused(context.Context, audit.Actor, string, audit.Target, map[string]any) error {
	return nil
}

func newSvc(gh *fakeGH, gr *fakeGrants, au *fakeAudit) *Service {
	return &Service{Data: fakeData{}, GH: gh, Grants: gr, Audit: au,
		Installation: func(context.Context, int64) (int64, error) { return 10, nil }}
}

var luis = audit.Actor{Login: "luis-mc", Source: audit.SourceWeb}

func TestRerunAskedWithGrantWritesOneAuditRow(t *testing.T) {
	gh, gr, au := &fakeGH{}, &fakeGrants{ready: true}, &fakeAudit{}
	res, err := newSvc(gh, gr, au).RerunJob(context.Background(), auth.Principal{}, luis, 7, false)
	if err != nil || res.RunID != 500 || res.JobID != 7 {
		t.Fatalf("%+v %v", res, err)
	}
	if len(gh.calls) != 1 || gh.calls[0] != "rerun" {
		t.Fatalf("calls %v", gh.calls)
	}
	if len(gr.seen) != 1 || gr.seen[0] != github.ActionsWrite {
		t.Fatalf("grant asked for %v", gr.seen)
	}
	if len(au.rows) != 1 || au.rows[0].action != "run.rerun" || au.rows[0].target.ID != "alice/demo#500" || au.rows[0].actor.Login != "luis-mc" {
		t.Fatalf("audit %+v", au.rows)
	}
}

func TestCancelWritesOneAuditRow(t *testing.T) {
	gh, au := &fakeGH{}, &fakeAudit{}
	if _, err := newSvc(gh, &fakeGrants{ready: true}, au).CancelRun(context.Background(), auth.Principal{}, luis, 500); err != nil {
		t.Fatal(err)
	}
	if len(gh.calls) != 1 || gh.calls[0] != "cancel" || len(au.rows) != 1 || au.rows[0].action != "run.cancel" {
		t.Fatalf("calls %v audit %+v", gh.calls, au.rows)
	}
}

// Without actions:write the call is not sent, the grant steps come back, and no audit row is written.
func TestNeedsPermissionBeforeCalling(t *testing.T) {
	gh, au := &fakeGH{}, &fakeAudit{}
	svc := newSvc(gh, &fakeGrants{}, au)
	for name, call := range map[string]func() error{
		"rerun": func() error {
			_, err := svc.RerunJob(context.Background(), auth.Principal{}, luis, 7, false)
			return err
		},
		"cancel": func() error { _, err := svc.CancelRun(context.Background(), auth.Principal{}, luis, 500); return err },
	} {
		var need *NeedsPermissionError
		if err := call(); !errors.As(err, &need) || need.Permission != "actions_write" || need.Grant.Next != "ask" {
			t.Fatalf("%s: %v", name, err)
		}
	}
	if len(gh.calls) != 0 || len(au.rows) != 0 {
		t.Fatalf("calls %v audit %v", gh.calls, au.rows)
	}
}

// A stale grant read: GitHub refuses, and the answer is the same needs-permission answer.
func TestGitHubRefusalBecomesNeedsPermission(t *testing.T) {
	gh, au := &fakeGH{err: github.ErrRerunNeedsWrite}, &fakeAudit{}
	_, err := newSvc(gh, &fakeGrants{ready: true}, au).RerunJob(context.Background(), auth.Principal{}, luis, 7, false)
	var need *NeedsPermissionError
	if !errors.As(err, &need) || len(au.rows) != 0 {
		t.Fatalf("%v, audit %v", err, au.rows)
	}
	gh.err = github.ErrCancelNeedsWrite
	if _, err := newSvc(gh, &fakeGrants{ready: true}, au).CancelRun(context.Background(), auth.Principal{}, luis, 500); !errors.As(err, &need) {
		t.Fatalf("cancel: %v", err)
	}
}

func TestUnknownJobRunAndFailure(t *testing.T) {
	gh, au := &fakeGH{}, &fakeAudit{}
	svc := newSvc(gh, &fakeGrants{ready: true}, au)
	if _, err := svc.RerunJob(context.Background(), auth.Principal{}, luis, 8, false); !errors.Is(err, ErrNotFound) {
		t.Fatalf("job: %v", err)
	}
	if _, err := svc.CancelRun(context.Background(), auth.Principal{}, luis, 1); !errors.Is(err, ErrNotFound) {
		t.Fatalf("run: %v", err)
	}
	gh.err = errors.New("boom")
	if _, err := svc.RerunJob(context.Background(), auth.Principal{}, luis, 7, false); err == nil || len(au.rows) != 0 {
		t.Fatalf("a failed call writes no row: %v %v", err, au.rows)
	}
	svc.Installation = func(context.Context, int64) (int64, error) { return 0, errors.New("no repo") }
	if _, err := svc.CancelRun(context.Background(), auth.Principal{}, luis, 500); !errors.Is(err, ErrNotServed) {
		t.Fatalf("not served: %v", err)
	}
}

func TestRerunScopesDebugAttemptAndAudit(t *testing.T) {
	ctx := context.Background()
	for _, c := range []struct {
		scope string
		job   int64
		call  string
	}{{ScopeFailed, 0, "rerun"}, {ScopeAll, 0, "rerun-all"}, {ScopeJob, 7, "rerun-job"}} {
		gh, au := &fakeGH{attempt: 2}, &fakeAudit{}
		res, err := newSvc(gh, &fakeGrants{ready: true}, au).Rerun(ctx, auth.Principal{}, luis, 500, c.scope, c.job, true)
		if err != nil || res.Attempt != 2 || res.RunID != 500 {
			t.Fatalf("%s: %+v %v", c.scope, res, err)
		}
		if len(gh.calls) != 1 || gh.calls[0] != c.call || !gh.debug || gh.job != c.job {
			t.Fatalf("%s: calls %v debug %v job %d", c.scope, gh.calls, gh.debug, gh.job)
		}
		if len(au.rows) != 1 || au.rows[0].action != "run.rerun" {
			t.Fatalf("%s: audit %+v", c.scope, au.rows)
		}
	}
}

func TestRerunAttemptFallsBackToNextNumber(t *testing.T) {
	res, err := newSvc(&fakeGH{}, &fakeGrants{ready: true}, &fakeAudit{}).Rerun(context.Background(), auth.Principal{}, luis, 500, ScopeAll, 0, false)
	if err != nil || res.Attempt != 2 {
		t.Fatalf("%+v %v", res, err)
	}
}

func TestRerunRefusesBadRequests(t *testing.T) {
	ctx := context.Background()
	gh, au := &fakeGH{}, &fakeAudit{}
	svc := newSvc(gh, &fakeGrants{ready: true}, au)
	for name, call := range map[string]func() error{
		"scope":   func() error { _, err := svc.Rerun(ctx, auth.Principal{}, luis, 500, "some", 0, false); return err },
		"no job":  func() error { _, err := svc.Rerun(ctx, auth.Principal{}, luis, 500, ScopeJob, 0, false); return err },
		"foreign": func() error { _, err := svc.Rerun(ctx, auth.Principal{}, luis, 500, ScopeJob, 99, false); return err },
	} {
		if err := call(); !errors.Is(err, ErrInvalid) {
			t.Fatalf("%s: %v", name, err)
		}
	}
	if _, err := svc.Rerun(ctx, auth.Principal{}, luis, 1, ScopeAll, 0, false); !errors.Is(err, ErrNotFound) {
		t.Fatalf("unknown run: %v", err)
	}
	if len(gh.calls) != 0 || len(au.rows) != 0 {
		t.Fatalf("calls %v audit %v", gh.calls, au.rows)
	}
}

func TestForceCancelAuditAndPermission(t *testing.T) {
	ctx := context.Background()
	gh, au := &fakeGH{}, &fakeAudit{}
	if _, err := newSvc(gh, &fakeGrants{ready: true}, au).ForceCancelRun(ctx, auth.Principal{}, luis, 500); err != nil {
		t.Fatal(err)
	}
	if len(gh.calls) != 1 || gh.calls[0] != "force-cancel" || len(au.rows) != 1 || au.rows[0].action != "run.force_cancel" {
		t.Fatalf("calls %v audit %+v", gh.calls, au.rows)
	}
	gh2, au2 := &fakeGH{}, &fakeAudit{}
	var need *NeedsPermissionError
	if _, err := newSvc(gh2, &fakeGrants{}, au2).ForceCancelRun(ctx, auth.Principal{}, luis, 500); !errors.As(err, &need) || len(gh2.calls) != 0 || len(au2.rows) != 0 {
		t.Fatalf("%v %v %v", err, gh2.calls, au2.rows)
	}
	if _, err := newSvc(gh, &fakeGrants{ready: true}, au).ForceCancelRun(ctx, auth.Principal{}, luis, 1); !errors.Is(err, ErrNotFound) {
		t.Fatalf("unknown run: %v", err)
	}
}
