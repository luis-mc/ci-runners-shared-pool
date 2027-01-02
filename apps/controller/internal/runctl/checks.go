package runctl

import (
	"context"
	"errors"
	"sort"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

// Check states (port P7).
const (
	CheckQueued    = "queued"
	CheckRunning   = "running"
	CheckPassed    = "passed"
	CheckFailed    = "failed"
	CheckCancelled = "cancelled"
	CheckSkipped   = "skipped"
)

// Optional App permissions that would show more of a commit.
const (
	PermChecksRead     = "checks_read"
	PermStatusesRead   = "statuses_read"
	PermAdminRead      = "administration_read"
	githubActionsSlug  = "github-actions"
	whereGitHub        = "GitHub"
	maxCommitCheckRows = 300
)

// Check is one check of a commit.
type Check struct {
	Name     string
	State    string
	Where    string
	Seconds  int
	Required bool
	External bool
	RunID    int64
	JobID    int64
	Note     string
	// FailedStep is the first step that failed, "" when unknown.
	FailedStep string
}

// CommitPullRequest is the pull request of a commit.
type CommitPullRequest struct {
	Number int
	Title  string
	URL    string
}

// CommitChecks is every check of a commit and what stops a merge.
type CommitChecks struct {
	SHA                string
	Repository         string
	Message            string
	Branch             string
	PullRequest        *CommitPullRequest
	Mergeable          *bool
	RequiredKnown      bool
	Items              []Check
	MissingPermissions []string
}

// ChecksReader is the part of the GitHub client the commit checks need: *github.REST.
type ChecksReader = github.CommitChecksReader

// Checks reads the checks of a commit. repository (owner/name) narrows the search when more than one holds the
// commit. A permission the App lacks is named in MissingPermissions and the answer still comes, from the jobs crsp
// stored (Q-R2). ErrNotFound when no stored run has the commit.
func (s *Service) Checks(ctx context.Context, sha, repository string) (CommitChecks, error) {
	cr, ok := jobsdata.As[jobsdata.CommitReader](s.Data)
	if !ok {
		return CommitChecks{}, ErrNotServed
	}
	runs, err := cr.RunsOfCommit(ctx, 0, strings.ToLower(sha))
	if err != nil {
		return CommitChecks{}, err
	}
	var mine []jobsdata.RunDetail
	for _, r := range runs {
		if repository == "" || strings.EqualFold(r.Repository, repository) {
			mine = append(mine, r)
		}
	}
	if len(mine) == 0 {
		return CommitChecks{}, ErrNotFound
	}
	first := mine[0]
	out := CommitChecks{SHA: first.HeadSHA, Repository: first.Repository, Branch: first.Branch, Items: []Check{}}
	if out.SHA == "" {
		out.SHA = strings.ToLower(sha)
	}
	if first.PullRequest > 0 {
		out.PullRequest = &CommitPullRequest{Number: first.PullRequest}
	}
	owner, name, okName := strings.Cut(first.Repository, "/")
	var gh github.CommitChecksReader
	var inst int64
	if r, isReader := s.GH.(github.CommitChecksReader); isReader && okName && s.Installation != nil {
		if id, ierr := s.Installation(ctx, first.RepositoryID); ierr == nil && id != 0 {
			gh, inst = r, id
		}
	}

	// An Actions check run has the id of its job; the name stands in when it does not.
	byName, byID := map[string]jobsdata.Job{}, map[int64]jobsdata.Job{}
	for _, r := range mine {
		for _, j := range r.Jobs {
			byName[j.Name], byID[j.ID] = j, j
		}
	}
	var checkRuns []github.CommitCheckRun
	haveRuns := false
	if gh != nil {
		var rerr error
		if checkRuns, rerr = gh.ListCheckRuns(ctx, inst, owner, name, out.SHA); rerr == nil {
			haveRuns = true
		} else if github.IsForbiddenOrMissing(rerr) {
			out.MissingPermissions = append(out.MissingPermissions, PermChecksRead)
		} else {
			return CommitChecks{}, rerr
		}
	}
	seen := map[string]bool{}
	if haveRuns {
		for _, c := range checkRuns {
			seen[c.Name] = true
			out.Items = append(out.Items, fromCheckRun(c, byName, byID))
		}
	} else {
		for _, r := range mine {
			for _, j := range r.Jobs {
				if seen[j.Name] {
					continue
				}
				seen[j.Name] = true
				out.Items = append(out.Items, fromJob(j))
			}
		}
	}
	if gh != nil {
		sts, serr := gh.ListCommitStatuses(ctx, inst, owner, name, out.SHA)
		switch {
		case serr == nil:
			for _, st := range sts {
				if !seen[st.Context] {
					seen[st.Context] = true
					out.Items = append(out.Items, fromStatus(st))
				}
			}
		case github.IsForbiddenOrMissing(serr):
			out.MissingPermissions = append(out.MissingPermissions, PermStatusesRead)
		default:
			return CommitChecks{}, serr
		}
		base := s.readPullRequest(ctx, gh, inst, owner, name, &out)
		s.readRules(ctx, gh, inst, owner, name, base, &out)
	}
	if len(out.Items) > maxCommitCheckRows {
		out.Items = out.Items[:maxCommitCheckRows]
	}
	sortChecks(out.Items)
	return out, nil
}

// readRules marks the checks a merge into base needs. RequiredKnown is true only when every rule was read, so an
// unmarked check is "not needed" then and unknown otherwise. Without a pull request the target is not known.
func (s *Service) readRules(ctx context.Context, gh github.CommitChecksReader, inst int64, owner, name, base string, out *CommitChecks) {
	if base == "" {
		return
	}
	req, err := gh.RequiredChecks(ctx, inst, owner, name, base)
	if errors.Is(err, github.ErrForbidden) {
		out.MissingPermissions = append(out.MissingPermissions, PermAdminRead)
	}
	out.RequiredKnown = err == nil
	need := map[string]bool{}
	for _, n := range req {
		need[n] = true
	}
	for i := range out.Items {
		out.Items[i].Required = need[out.Items[i].Name]
	}
}

// readPullRequest fills the pull request of the commit and returns the branch it merges into, "" when unknown.
func (s *Service) readPullRequest(ctx context.Context, gh github.CommitChecksReader, inst int64, owner, name string, out *CommitChecks) string {
	pr, err := gh.CommitPullRequest(ctx, inst, owner, name, out.SHA)
	if err != nil {
		return ""
	}
	out.Message = pr.Message
	out.Mergeable = pr.Mergeable
	if pr.Number > 0 {
		out.PullRequest = &CommitPullRequest{Number: pr.Number, Title: pr.Title, URL: pr.URL}
	}
	return pr.Base
}

func fromCheckRun(c github.CommitCheckRun, byName map[string]jobsdata.Job, byID map[int64]jobsdata.Job) Check {
	ch := Check{Name: c.Name, State: checkRunState(c.Status, c.Conclusion), External: c.App != githubActionsSlug, Where: whereGitHub}
	if !c.StartedAt.IsZero() && !c.CompletedAt.IsZero() && c.CompletedAt.After(c.StartedAt) {
		ch.Seconds = int(c.CompletedAt.Sub(c.StartedAt).Seconds())
	}
	if ch.State == CheckFailed {
		ch.Note = firstNonEmpty(c.Summary, c.Title)
	}
	j, ok := byID[c.ID]
	if !ok {
		j, ok = byName[c.Name]
	}
	if ok && !ch.External {
		ch.RunID, ch.JobID = j.RunID, j.ID
		ch.FailedStep = failedStep(ch.State, j)
		if j.MachineName != "" {
			ch.Where = j.MachineName
		}
		if ch.Seconds == 0 && !j.StartedAt.IsZero() && !j.CompletedAt.IsZero() {
			ch.Seconds = int(j.CompletedAt.Sub(j.StartedAt).Seconds())
		}
		if neverStarted(j) {
			ch.Seconds = 0
		}
	}
	return ch
}

func failedStep(state string, j jobsdata.Job) string {
	if state != CheckFailed || j.FailedStep == nil {
		return ""
	}
	return j.FailedStep.Name
}

// neverStarted is a job cancelled while it waited. GitHub still gives it a start time, so the times would count the
// wait as a run.
func neverStarted(j jobsdata.Job) bool {
	return j.Result == jobsdata.Cancelled && j.RunnerName == "" && j.MachineName == "" && j.StepsTotal == 0
}

func fromJob(j jobsdata.Job) Check {
	ch := Check{Name: j.Name, RunID: j.RunID, JobID: j.ID, Where: whereGitHub, State: jobState(j)}
	if j.MachineName != "" {
		ch.Where = j.MachineName
	}
	if !neverStarted(j) && !j.StartedAt.IsZero() && !j.CompletedAt.IsZero() {
		ch.Seconds = int(j.CompletedAt.Sub(j.StartedAt).Seconds())
	}
	ch.FailedStep = failedStep(ch.State, j)
	if ch.State == CheckQueued {
		ch.Note = j.WaitText
	}
	return ch
}

func jobState(j jobsdata.Job) string {
	switch j.State {
	case "running":
		return CheckRunning
	case "queued":
		return CheckQueued
	}
	switch string(j.Result) {
	case "success", "passed":
		return CheckPassed
	case "cancelled":
		return CheckCancelled
	case "skipped":
		return CheckSkipped
	case "":
		return CheckQueued
	}
	return CheckFailed
}

func fromStatus(s github.CommitStatus) Check {
	ch := Check{Name: s.Context, External: true}
	switch s.State {
	case "success":
		ch.State = CheckPassed
	case "failure", "error":
		ch.State = CheckFailed
		ch.Note = s.Description
	default:
		ch.State = CheckRunning
	}
	return ch
}

func checkRunState(status, conclusion string) string {
	switch status {
	case "queued", "waiting", "requested", "pending":
		return CheckQueued
	case "in_progress":
		return CheckRunning
	}
	switch conclusion {
	case "success", "neutral":
		return CheckPassed
	case "cancelled":
		return CheckCancelled
	case "skipped":
		return CheckSkipped
	}
	return CheckFailed
}

var stateOrder = map[string]int{CheckFailed: 0, CheckRunning: 2, CheckQueued: 3, CheckCancelled: 4, CheckSkipped: 5, CheckPassed: 6}

// sortChecks puts failed first, then waiting, running, queued, cancelled, skipped and passed (prototype order).
func sortChecks(items []Check) {
	rank := func(c Check) int {
		if c.State == CheckQueued {
			return 1
		}
		return stateOrder[c.State]
	}
	sort.SliceStable(items, func(i, j int) bool { return rank(items[i]) < rank(items[j]) })
}

func firstNonEmpty(a ...string) string {
	for _, s := range a {
		if strings.TrimSpace(s) != "" {
			return strings.TrimSpace(s)
		}
	}
	return ""
}
