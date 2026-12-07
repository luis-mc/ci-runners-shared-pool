package repos

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

func TestRunsOnChangeDefaultsToCopyAndIsEditable(t *testing.T) { // CRSP607
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	v, err := e.svc.Get(ctx, adminP, 100)
	if err != nil || v.RunsOnChange != RunsOnChangeCopy || v.RunsOnPR != nil {
		t.Fatalf("default: %v %+v", err, v.RunsOnChange)
	}
	v, err = e.svc.SetRunsOnChange(ctx, adminP, 100, RunsOnChangePR)
	if err != nil || v.RunsOnChange != RunsOnChangePR {
		t.Fatalf("set: %v %+v", err, v.RunsOnChange)
	}
	if !e.audit.has("repository.runs_on_change") {
		t.Errorf("no audit row: %v", e.audit.events)
	}
	if v, _ = e.svc.Get(ctx, adminP, 100); v.RunsOnChange != RunsOnChangePR {
		t.Errorf("not kept: %s", v.RunsOnChange)
	}
	if v, _ = e.svc.Get(ctx, adminP, 101); v.RunsOnChange != RunsOnChangeCopy {
		t.Errorf("another repository changed: %s", v.RunsOnChange)
	}
}

func TestRunsOnChangeRefusals(t *testing.T) {
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	if _, err := e.svc.SetRunsOnChange(ctx, viewerP, 100, RunsOnChangePR); !errors.Is(err, auth.ErrForbidden) {
		t.Errorf("viewer: %v", err)
	}
	// alice is no GitHub admin of repository 102: the role alone is not enough.
	if _, err := e.svc.SetRunsOnChange(ctx, adminP, 102, RunsOnChangePR); !errors.Is(err, auth.ErrForbidden) {
		t.Errorf("not a GitHub admin: %v", err)
	}
	if _, err := e.svc.SetRunsOnChange(ctx, adminP, 100, "other"); !errors.As(err, new(*auth.InvalidError)) {
		t.Errorf("bad mode: %v", err)
	}
	if e.audit.has("repository.runs_on_change") {
		t.Error("a refused change was audited as done")
	}
}

func TestActionsSettingsStates(t *testing.T) { // CRSP607
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	get := func(id int64) *ActionsSettings {
		v, err := e.svc.Get(ctx, adminP, id)
		if err != nil {
			t.Fatal(err)
		}
		return v.ActionsSettings
	}
	if a := get(100); a == nil || a.State != ActionsOK || !a.SelfHostedAllowed {
		t.Errorf("ok: %+v", a)
	}
	e.fake.ActionsState["alice/secret"] = "off"
	if a := get(101); a == nil || a.State != ActionsNotAllowed || a.SelfHostedAllowed {
		t.Errorf("off: %+v", a)
	}
	e.fake.ActionsState["alice/other"] = "denied"
	if err := e.store.PutRunsOn(ctx, 102, RunsOnSettings{Mode: RunsOnChangeCopy}); err != nil {
		t.Fatal(err)
	}
	e.tokens.m[1] = github.UserToken{Value: e.tokens.m[1].Value}
	r, _ := e.store.GetRepository(ctx, 102)
	if a := e.svc.ActionsSettingsOf(ctx, r, true); a.State != ActionsCannotRead || a.MissingPermission != "administration" || a.SelfHostedAllowed {
		t.Errorf("denied: %+v", a)
	}
	// The answer is kept for a while: a change on GitHub shows after the time.
	e.fake.ActionsState["alice/secret"] = "on"
	if a := get(101); a.State != ActionsNotAllowed {
		t.Errorf("not cached: %+v", a)
	}
	e.advance(actionsTTL + 1)
	if a := get(101); a.State != ActionsOK {
		t.Errorf("not refreshed: %+v", a)
	}
}

func TestListNeverAsksGitHubForActionsSettings(t *testing.T) {
	e := newEnv(t)
	e.world()
	vs, err := e.svc.List(context.Background(), adminP, ListFilter{Limit: 50})
	if err != nil || len(vs) == 0 {
		t.Fatalf("%v", err)
	}
	for _, v := range vs {
		if v.ActionsSettings != nil {
			t.Errorf("%s: a list read the Actions settings", v.FullName)
		}
	}
}

// CRSP640: contents and pull requests at write are not enough; the pull request edits .github/workflows.
func TestRunsOnPRNeedsWorkflowsWrite(t *testing.T) {
	e, f := runsOnEnv(t, map[string][]byte{"ci.yml": []byte(routedWorkflow)})
	ctx := context.Background()
	e.fake.Installs[10].Perms["contents"] = "write"
	e.fake.Installs[10].Perms["pull_requests"] = "write"
	delete(e.fake.Installs[10].Perms, "workflows")
	_, err := e.svc.OpenRunsOnPR(ctx, adminP, RunsOnPRTarget{RepositoryID: 100})
	var need *ErrNeedsPermission
	if !errors.As(err, &need) {
		t.Fatalf("want ErrNeedsPermission, got %v", err)
	}
	if strings.Join(need.Permissions, ",") != "workflows_write" || need.Grant.Ready {
		t.Errorf("%+v", need)
	}
	if len(f.opened) != 0 {
		t.Error("a pull request was opened without workflows write")
	}
}

func TestRunsOnPRNeedsOptionalPermissions(t *testing.T) { // CRSP607
	e, f := runsOnEnv(t, map[string][]byte{"ci.yml": []byte(routedWorkflow)})
	ctx := context.Background()
	delete(e.fake.Installs[10].Perms, "contents")
	e.fake.Installs[10].Perms["contents"] = "read"
	delete(e.fake.Installs[10].Perms, "pull_requests")
	delete(e.fake.Installs[10].Perms, "workflows")
	_, err := e.svc.OpenRunsOnPR(ctx, adminP, RunsOnPRTarget{RepositoryID: 100})
	var need *ErrNeedsPermission
	if !errors.As(err, &need) {
		t.Fatalf("want ErrNeedsPermission, got %v", err)
	}
	if strings.Join(need.Permissions, ",") != "contents_write,pull_requests_write,workflows_write" || need.Grant.Ready || need.Grant.Next == "" {
		t.Errorf("%+v", need)
	}
	if len(f.opened) != 0 {
		t.Error("a pull request was opened without the permission")
	}
	// The owner accepts: the next call goes through, and nothing was ever shown as missing.
	e.fake.Installs[10].Perms["contents"] = "write"
	e.fake.Installs[10].Perms["pull_requests"] = "write"
	e.fake.Installs[10].Perms["workflows"] = "write"
	out, err := e.svc.OpenRunsOnPR(ctx, adminP, RunsOnPRTarget{RepositoryID: 100})
	if err != nil || out[0].State != PROpened {
		t.Fatalf("%v %+v", err, out)
	}
}

func TestOptionalPermissionsAreNeverMissing(t *testing.T) { // CRSP607
	have := map[string]string{}
	for k, v := range github.RequiredPermissions {
		have[k] = v
	}
	if m := github.MissingPermissions(have); len(m) != 0 {
		t.Fatalf("missing with only the required ones: %v", m)
	}
	for name := range github.OptionalPermissions {
		if _, ok := github.RequiredPermissions[name]; ok {
			t.Errorf("%s is required", name)
		}
	}
}

func TestRunsOnPRStateFollowsEventsAndPoll(t *testing.T) { // CRSP607
	e, _ := runsOnEnv(t, map[string][]byte{"ci.yml": []byte(routedWorkflow)})
	ctx := context.Background()
	if _, err := e.svc.OpenRunsOnPR(ctx, adminP, RunsOnPRTarget{RepositoryID: 100}); err != nil {
		t.Fatal(err)
	}
	pr := func() *RunsOnPRState { v, _ := e.svc.Get(ctx, adminP, 100); return v.RunsOnPR }
	st := pr()
	if st == nil || st.State != PRStateOpened || st.Number != 7 || len(st.Phases) != 4 {
		t.Fatalf("after open: %+v", st)
	}
	for _, ph := range st.Phases[:3] {
		if !ph.Done {
			t.Errorf("phase %s not done", ph.ID)
		}
	}
	if st.Phases[3].ID != PhaseMerge || st.Phases[3].Done {
		t.Errorf("merge phase: %+v", st.Phases[3])
	}
	// Another pull request of the repository is none of ours.
	_ = e.svc.PullRequestEvent(ctx, github.PullRequestEvent{Repository: "alice/web", Number: 99, Closed: true, Merged: true})
	if pr().State != PRStateOpened {
		t.Error("a foreign pull request changed the state")
	}
	if err := e.svc.PullRequestEvent(ctx, github.PullRequestEvent{Repository: "alice/web", Number: 7, Closed: true, Merged: true}); err != nil {
		t.Fatal(err)
	}
	if st = pr(); st.State != PRStateMerged || !st.Phases[3].Done {
		t.Errorf("merged: %+v", st)
	}
	if !e.audit.has("runs_on_pr.merged") {
		t.Errorf("audit: %v", e.audit.events)
	}
	// A repeat call does not open it again.
	out, _ := e.svc.OpenRunsOnPR(ctx, adminP, RunsOnPRTarget{RepositoryID: 100})
	if out[0].PR == nil || out[0].PR.State != PRStateMerged {
		t.Errorf("repeat: %+v", out[0])
	}
}

func TestRunsOnPRPollCatchesAMissedWebhook(t *testing.T) { // CRSP607
	e, _ := runsOnEnv(t, map[string][]byte{"ci.yml": []byte(routedWorkflow)})
	ctx := context.Background()
	if _, err := e.svc.OpenRunsOnPR(ctx, adminP, RunsOnPRTarget{RepositoryID: 100}); err != nil {
		t.Fatal(err)
	}
	// Make the pull request on the fake GitHub too, and point the stored state at it.
	e.fake.SetBranch("alice/web", "main", "sha-main")
	made, err := e.gh.OpenPullRequest(ctx, 10, "alice", "web", github.PullRequestRequest{Branch: "crsp/x", Base: "main", Title: "t", Message: "m",
		Files: []github.PullRequestFile{{Path: "ci.yml", Content: []byte("x")}}})
	if err != nil || made.Number != 1 {
		t.Fatalf("fake pull request: %+v %v", made, err)
	}
	st, _ := e.store.GetRunsOn(ctx, 100)
	st.PR.Number = made.Number
	_ = e.store.PutRunsOn(ctx, 100, st)
	if err := e.svc.PollRunsOnPRs(ctx); err != nil {
		t.Fatal(err)
	}
	if st, _ = e.store.GetRunsOn(ctx, 100); st.PR.State != PRStateOpened {
		t.Fatalf("an open pull request changed: %+v", st.PR)
	}
	e.fake.ClosePullRequest("alice/web", 1, false)
	if err := e.svc.PollRunsOnPRs(ctx); err != nil {
		t.Fatal(err)
	}
	if st, _ = e.store.GetRunsOn(ctx, 100); st.PR.State != PRStateClosed || st.PR.Phases[3].Done || st.PR.Phases[3].Message == "" {
		t.Errorf("closed: %+v", st.PR)
	}
}

// CRSP709: when the switch pull request crsp opened is merged (event or poll) or
// closed, the needs of that repository are read again at once, with no press of
// Scan again; a pull request that is none of ours changes nothing.
func TestRunsOnPRMergeRescansNeeds(t *testing.T) {
	const hosted = "name: ci\non: push\njobs:\n  unit:\n    runs-on: ubuntu-latest\n    steps:\n      - run: go test ./...\n"
	const routed = "name: ci\non: push\njobs:\n  unit:\n    runs-on: [self-hosted, linux]\n    steps:\n      - run: go test ./...\n"
	e, _ := runsOnEnv(t, map[string][]byte{"ci.yml": []byte(routedWorkflow)})
	ctx := context.Background()
	const path = ".github/workflows/ci.yml"
	e.fake.SetWorkflow("alice/web", path, hosted)
	if err := e.svc.ScanNeeds(ctx, 100); err != nil {
		t.Fatal(err)
	}
	hostedNeeds := func() bool {
		rep, err := e.svc.Needs(ctx, 100)
		if err != nil {
			t.Fatal(err)
		}
		for _, r := range rep.Results {
			if r.Action == "change_workflow" {
				return true
			}
		}
		return false
	}
	if !hostedNeeds() {
		t.Fatal("setup: the hosted job should ask for the switch")
	}
	if _, err := e.svc.OpenRunsOnPR(ctx, adminP, RunsOnPRTarget{RepositoryID: 100}); err != nil {
		t.Fatal(err)
	}
	// The pull request is merged on GitHub: the file changes there.
	e.fake.SetWorkflow("alice/web", path, routed)
	// Somebody else's pull request: no rescan, the page still shows the old needs.
	_ = e.svc.PullRequestEvent(ctx, github.PullRequestEvent{Repository: "alice/web", Number: 99, Closed: true, Merged: true})
	if !hostedNeeds() {
		t.Fatal("a foreign pull request caused a rescan")
	}
	before, _ := e.svc.Needs(ctx, 100)
	e.advance(2 * time.Minute)
	if err := e.svc.PullRequestEvent(ctx, github.PullRequestEvent{Repository: "alice/web", Number: 7, Closed: true, Merged: true}); err != nil {
		t.Fatal(err)
	}
	if hostedNeeds() {
		t.Error("the merged switch pull request did not rescan: the old needs stay")
	}
	after, _ := e.svc.Needs(ctx, 100)
	if !after.ScannedAt.After(before.ScannedAt) {
		t.Errorf("scanned_at did not move: %v then %v", before.ScannedAt, after.ScannedAt)
	}
}

func TestRunsOnPRClosedAndPollRescanNeeds(t *testing.T) {
	e, _ := runsOnEnv(t, map[string][]byte{"ci.yml": []byte(routedWorkflow)})
	ctx := context.Background()
	e.fake.SetWorkflow("alice/web", ".github/workflows/ci.yml", routedWorkflow)
	if _, err := e.svc.OpenRunsOnPR(ctx, adminP, RunsOnPRTarget{RepositoryID: 100}); err != nil {
		t.Fatal(err)
	}
	if _, ok, _ := e.store.GetNeeds(ctx, 100); ok {
		t.Fatal("setup: nothing scanned yet")
	}
	// Closed without a merge: crsp still reads the repository again.
	if err := e.svc.PullRequestEvent(ctx, github.PullRequestEvent{Repository: "alice/web", Number: 7, Closed: true}); err != nil {
		t.Fatal(err)
	}
	if rec, ok, _ := e.store.GetNeeds(ctx, 100); !ok || rec.ScannedAt.IsZero() {
		t.Errorf("a closed pull request did not rescan: %+v", rec)
	}
}
