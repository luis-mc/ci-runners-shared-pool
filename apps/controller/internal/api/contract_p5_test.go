package api

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/events"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runfiles"
)

// Contract tests of port task P5 (LOOK157): the run words, the History search, the new groupings, the live event
// source and the annotations and artifacts routes.

type fakeRunFiles struct {
	ann  runfiles.Annotations
	art  runfiles.Artifacts
	url  string
	err  error
	asks []int64
}

func (f *fakeRunFiles) Annotations(_ context.Context, id int64) (runfiles.Annotations, error) {
	f.asks = append(f.asks, id)
	return f.ann, f.err
}

func (f *fakeRunFiles) Artifacts(_ context.Context, id int64) (runfiles.Artifacts, error) {
	f.asks = append(f.asks, id)
	return f.art, f.err
}

func (f *fakeRunFiles) DownloadURL(_ context.Context, _ auth.Principal, run, art int64) (string, error) {
	f.asks = append(f.asks, run, art)
	return f.url, f.err
}

func filesMux(f RunFilesService, role auth.Role) *http.ServeMux {
	mux := http.NewServeMux()
	Register(mux, Options{Version: "t", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), RunFiles: f, Authn: asRole(role), Now: func() time.Time { return testNow }})
	return mux
}

func TestP5AnnotationsAnswerAndSayNotAvailable(t *testing.T) {
	f := &fakeRunFiles{ann: runfiles.Annotations{Available: true, Items: []runfiles.Annotation{
		{Annotation: github.Annotation{Level: "error", Message: "boom", Path: "a.go", StartLine: 7}, JobID: 11, JobName: "build"}}}}
	mux := filesMux(f, auth.RoleViewer)
	list := decode[gen.RunAnnotationList](t, get(t, mux, "/api/v1/runs/500/annotations"))
	if !list.Available || len(list.Items) != 1 || list.Items[0].Level != gen.RunAnnotationLevelError || *list.Items[0].JobId != 11 ||
		*list.Items[0].StartLine != 7 || list.MissingPermission != nil || f.asks[0] != 500 {
		t.Fatalf("list %+v", list)
	}
	f.ann = runfiles.Annotations{Available: false, MissingPermission: runfiles.PermChecksRead, Items: []runfiles.Annotation{}}
	list = decode[gen.RunAnnotationList](t, get(t, mux, "/api/v1/runs/500/annotations"))
	if list.Available || list.MissingPermission == nil || *list.MissingPermission != "checks_read" || list.Items == nil {
		t.Fatalf("not available: %+v", list)
	}
}

func TestP5ArtifactsListWithDownloadLink(t *testing.T) {
	exp := testNow.Add(24 * time.Hour)
	f := &fakeRunFiles{art: runfiles.Artifacts{Available: true, Items: []github.RunArtifact{
		{ID: 9, Name: "report", SizeBytes: 2048, ExpiresAt: exp}, {ID: 10, Name: "old", SizeBytes: 1, Expired: true}}}}
	list := decode[gen.RunArtifactList](t, get(t, filesMux(f, auth.RoleViewer), "/api/v1/runs/500/artifacts"))
	if len(list.Items) != 2 || list.Items[0].Id != "9" || list.Items[0].SizeBytes != 2048 || list.Items[0].ExpiresAt == nil ||
		list.Items[0].DownloadUrl == nil || *list.Items[0].DownloadUrl != "/api/v1/runs/500/artifacts/9/download" {
		t.Fatalf("list %+v", list)
	}
	if !list.Items[1].Expired || list.Items[1].DownloadUrl != nil {
		t.Fatalf("an expired file has no link: %+v", list.Items[1])
	}
}

func TestP5DownloadRedirectsAndRefusals(t *testing.T) {
	f := &fakeRunFiles{url: "https://objects.example/zip?sig=1"}
	mux := filesMux(f, auth.RoleViewer)
	rec := get(t, mux, "/api/v1/runs/500/artifacts/9/download")
	if rec.Code != http.StatusFound || rec.Header().Get("Location") != f.url || f.asks[0] != 500 || f.asks[1] != 9 {
		t.Fatalf("status %d location %q asks %v", rec.Code, rec.Header().Get("Location"), f.asks)
	}
	f.err = runfiles.ErrNotFound
	if rec := get(t, mux, "/api/v1/runs/500/artifacts/9/download"); rec.Code != http.StatusNotFound {
		t.Fatalf("expired: %d", rec.Code)
	}
	f.err = &runfiles.NeedsPermissionError{Permission: "actions_write", Grant: repos.GrantView{}}
	rec = get(t, mux, "/api/v1/runs/500/artifacts/9/download")
	if rec.Code != http.StatusConflict {
		t.Fatalf("missing permission: %d %s", rec.Code, rec.Body)
	}
	var body gen.OptionalPermissionGrantError
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil || body.Error.Code != "needs_permission" {
		t.Fatalf("body %s", rec.Body)
	}
	if rec := get(t, mux, "/api/v1/runs/x/artifacts/9/download"); rec.Code != http.StatusBadRequest {
		t.Fatalf("bad id: %d", rec.Code)
	}
}

func TestP5RunFilesWithoutServiceAnswer501(t *testing.T) {
	m := http.NewServeMux()
	Register(m, Options{Version: "t", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Authn: asRole(auth.RoleViewer)})
	for _, p := range []string{"/api/v1/runs/1/annotations", "/api/v1/runs/1/artifacts", "/api/v1/runs/1/artifacts/2/download"} {
		if rec := get(t, m, p); rec.Code != http.StatusNotImplemented {
			t.Errorf("%s: %d", p, rec.Code)
		}
	}
}

func TestP5JobCarriesRunWordsAndSteps(t *testing.T) {
	j := aJob(1, "build", jobsdata.Done)
	j.Result = jobsdata.Failure
	j.RunTitle, j.Actor, j.PullRequestTitle = "Add import dates (#412)", "luis", "Add import dates"
	j.StepsTotal = 8
	j.FailedStep = &jobsdata.StepRef{Number: 5, Name: "Unit tests", Seconds: 72}
	run := aJob(2, "test", jobsdata.Running)
	run.StepsTotal, run.StepCurrent = 8, &jobsdata.StepRef{Number: 3, Name: "Install"}
	old := aJob(3, "lint", jobsdata.Done)
	old.Result = jobsdata.Success
	fd := &fakeData{jobs: []jobsdata.Job{old, run, j}}
	page := decode[gen.JobPage](t, get(t, dataMux(fd, auth.RoleViewer, nil), "/api/v1/jobs"))
	by := map[int64]gen.Job{}
	for _, it := range page.Items {
		by[it.Id] = it
	}
	a := by[1]
	if a.RunTitle == nil || *a.RunTitle != "Add import dates (#412)" || *a.Actor != "luis" || *a.PullRequestTitle != "Add import dates" ||
		*a.StepsTotal != 8 || a.FailedStep == nil || a.FailedStep.Number != 5 || a.FailedStep.Name != "Unit tests" || *a.FailedStep.Seconds != 72 {
		t.Fatalf("failed job %+v", a)
	}
	if a.FailureSummary == nil || *a.FailureSummary != "Failed at step 5 of 8, Unit tests" {
		t.Fatalf("summary %v", a.FailureSummary)
	}
	if b := by[2]; b.StepCurrent == nil || b.StepCurrent.Number != 3 || b.StepCurrent.Name != "Install" || b.FailedStep != nil {
		t.Fatalf("running job %+v", b)
	}
	c := by[3]
	if c.RunTitle != nil || c.Actor != nil || c.StepsTotal != nil || c.StepCurrent != nil || c.FailedStep != nil || c.FailureSummary != nil {
		t.Fatalf("an old row shows the fields empty: %+v", c)
	}
}

func TestP5RunItemAndJobsCarryTitleActorFailedStep(t *testing.T) {
	d := fileRun()
	d.Title, d.Actor, d.PullRequestTitle = "Add import dates (#412)", "luis", "Add import dates"
	d.WorkflowName, d.RunNumber = "CI", 777
	d.Jobs[1].Result = jobsdata.Failure
	d.Jobs[1].FailedStep = &jobsdata.StepRef{Number: 2, Name: "Run tests"}
	fd := &fakeData{runInfo: map[int64]jobsdata.RunDetail{500: d}}
	run := decode[gen.RunItem](t, get(t, dataMux(fd, auth.RoleViewer, nil), "/api/v1/runs/500"))
	if run.Title == nil || *run.Title != "Add import dates (#412)" || *run.Actor != "luis" || *run.PullRequestTitle != "Add import dates" {
		t.Fatalf("run words %+v", run)
	}
	var found bool
	for _, j := range run.Jobs {
		if j.Id == d.Jobs[1].ID {
			found = j.FailedStep != nil && j.FailedStep.Number == 2
		}
	}
	if !found {
		t.Fatalf("the failed job names its step: %+v", run.Jobs)
	}
	row := jobsdata.RunRow{Run: d.Run, State: jobsdata.Done}
	fd.runs = []jobsdata.RunRow{row}
	page := decode[gen.RunPage](t, get(t, dataMux(fd, auth.RoleViewer, nil), "/api/v1/runs"))
	if len(page.Items) != 1 || page.Items[0].Title == nil || *page.Items[0].Actor != "luis" {
		t.Fatalf("run list %+v", page.Items)
	}
	if it := page.Items[0]; it.WorkflowName == nil || *it.WorkflowName != "CI" || it.RunNumber == nil || *it.RunNumber != 777 {
		t.Fatalf("run list workflow name and run number: %+v", it)
	}
	if run.WorkflowName == nil || *run.WorkflowName != "CI" || run.RunNumber == nil || *run.RunNumber != 777 {
		t.Fatalf("run page workflow name and run number: %+v", run)
	}
	d.WorkflowName, d.RunNumber = "", 0
	fd.runs = []jobsdata.RunRow{{Run: d.Run, State: jobsdata.Done}}
	bare := decode[gen.RunPage](t, get(t, dataMux(fd, auth.RoleViewer, nil), "/api/v1/runs"))
	if bare.Items[0].WorkflowName != nil || bare.Items[0].RunNumber != nil {
		t.Fatalf("unknown workflow name and run number are absent: %+v", bare.Items[0])
	}
}

func TestP5WaitReasonsFromRunAndJobState(t *testing.T) {
	for reason, want := range map[string]gen.WaitReason{
		"fork_approval": gen.WaitReasonForkApproval, "reviewer": gen.WaitReasonReviewer, "concurrency": gen.WaitReasonConcurrency,
	} {
		q := aJob(1, "deploy", jobsdata.Queued)
		q.WaitReason = reason
		fd := &fakeData{jobs: []jobsdata.Job{q}}
		page := decode[gen.JobPage](t, get(t, dataMux(fd, auth.RoleViewer, nil), "/api/v1/jobs"))
		if got := page.Items[0].WaitReason; got == nil || *got != want {
			t.Errorf("%s: %v", reason, got)
		}
	}
}

func TestP5SearchAndLabelReachTheStoreAndTheExport(t *testing.T) {
	fd := &fakeData{jobs: []jobsdata.Job{aJob(1, "build", jobsdata.Done)}}
	mux := dataMux(fd, auth.RoleViewer, nil)
	if rec := get(t, mux, "/api/v1/jobs?q=repo:o/r%20importer&label=crsp-medium"); rec.Code != http.StatusOK {
		t.Fatalf("status %d %s", rec.Code, rec.Body)
	}
	if f := fd.jobQ[0]; f.Query != "repo:o/r importer" || f.Label != "crsp-medium" {
		t.Fatalf("filter %+v", f)
	}
	if rec := get(t, mux, "/api/v1/exports/jobs?q=build&label=self-hosted"); rec.Code != http.StatusOK {
		t.Fatalf("export status %d %s", rec.Code, rec.Body)
	}
	if f := fd.jobQ[len(fd.jobQ)-1]; f.Query != "build" || f.Label != "self-hosted" {
		t.Fatalf("export filter %+v", f)
	}
	if rec := get(t, mux, "/api/v1/jobs?q="+strings.Repeat("a", 201)); rec.Code != http.StatusBadRequest {
		t.Fatalf("a long search: %d", rec.Code)
	}
}

func TestP5GroupsByResultAndDay(t *testing.T) {
	fd := &fakeData{groups: []jobsdata.GroupRow{{Name: "2026-11-17", Filter: "from=a&to=b", Done: 2}, {Name: "2026-11-18", Filter: "from=c&to=d", Done: 1}}}
	mux := dataMux(fd, auth.RoleViewer, nil)
	for _, by := range []string{"result", "day"} {
		rec := get(t, mux, "/api/v1/jobs/groups?by="+by)
		if rec.Code != http.StatusOK || string(fd.by) != by {
			t.Fatalf("by %s: status %d, asked %q", by, rec.Code, fd.by)
		}
	}
	list := decode[gen.JobGroupList](t, get(t, mux, "/api/v1/jobs/groups?by=day"))
	if len(list.Items) != 2 || list.Items[0].Name != "2026-11-18" {
		t.Fatalf("the newest day first: %+v", list.Items)
	}
}

func TestP5LiveEventCarriesItsSource(t *testing.T) {
	e := events.Event{ID: 4, Type: events.JobStarted, At: testNow, Source: "runner", Data: []byte(`{"id":1}`)}
	var m map[string]any
	if err := json.Unmarshal(events.LiveEventJSON(e), &m); err != nil || m["source"] != "runner" {
		t.Fatalf("event %s", events.LiveEventJSON(e))
	}
	e.Source = "github"
	if err := json.Unmarshal(events.LiveEventJSON(e), &m); err != nil || m["source"] != "github" {
		t.Fatalf("event %s", events.LiveEventJSON(e))
	}
	e.Source = ""
	m = nil
	if err := json.Unmarshal(events.LiveEventJSON(e), &m); err != nil || m["source"] != nil {
		t.Fatalf("a non-job event has no source: %s", events.LiveEventJSON(e))
	}
}
