package repos

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// StuckRunLimit is how old a run may be and still be offered again (CRSP505).
const StuckRunLimit = 24 * time.Hour

// RunRestarter is what the GitHub client needs to find the runs of a
// repository that waited for a runner label and to run them again. The REST
// adapter implements it; a client without it offers and restarts nothing.
type RunRestarter interface {
	RecentRuns(ctx context.Context, installationID int64, owner, repo string, since time.Time) ([]github.RecentRun, error)
	CancelWorkflowRun(ctx context.Context, installationID int64, owner, repo string, runID int64) error
	RunStatus(ctx context.Context, installationID int64, owner, repo string, runID int64) (string, error)
	RerunWorkflowRun(ctx context.Context, installationID int64, owner, repo string, runID int64) error
}

// Results of one run in RerunStuckRuns.
const (
	RerunStarted         = "started"
	RerunNotOffered      = "not_offered"      // the run no longer waits for these labels
	RerunNotStopped      = "not_stopped"      // GitHub did not stop the waiting run in time
	RerunRefused         = "refused"          // GitHub did not accept the re-run
	RerunNeedsPermission = "needs_permission" // the App may not run workflows again
)

// StuckRun is one run that waited for, or failed to find, a runner with labels
// no runner of the pool carries.
type StuckRun struct {
	ID        int64
	Workflow  string
	Branch    string
	CreatedAt time.Time
	URL       string
	// Waiting says the run has not ended: it is stopped before it runs again.
	Waiting bool
}

// StuckRuns is the answer of StuckRuns.
type StuckRuns struct {
	Runs  []StuckRun
	Limit time.Duration
}

// RunResult is what one run of RerunStuckRuns came to.
type RunResult struct {
	RunID  int64
	Result string
}

// RerunResult is the answer of RerunStuckRuns.
type RerunResult struct {
	Runs []RunResult
	// Permission is the GitHub permission the App lacks (actions), when it is.
	Permission string
}

func githubHostedLabel(l string) bool {
	l = strings.ToLower(l)
	for _, p := range []string{"ubuntu-", "windows-", "macos-"} {
		if strings.HasPrefix(l, p) {
			return true
		}
	}
	return false
}

// genericLabel is a label every self-hosted runner of an OS carries; it never
// says a job waits for the wrong label.
func genericLabel(l string) bool {
	switch strings.ToLower(l) {
	case "self-hosted", "linux", "windows", "macos", "x64", "arm64":
		return true
	}
	return false
}

// servable says some runner of the pool, whatever its state, carries every
// label the job asks for besides the generic ones; a job that asks for nothing
// else is not waiting for a label.
func servable(labels []string, runners [][]string) bool {
	labels = slices.DeleteFunc(slices.Clone(labels), genericLabel)
	if len(labels) == 0 {
		return true
	}
	for _, have := range runners {
		ok := true
		for _, l := range labels {
			if !slices.ContainsFunc(have, func(h string) bool { return strings.EqualFold(h, l) }) {
				ok = false
				break
			}
		}
		if ok {
			return true
		}
	}
	return false
}

// labelStuck says the run's wait or failure is explained by its labels: a job
// of it asks for labels no runner of the pool carries and either still waits
// or ended without any runner having taken it. A run that failed on its own
// (its jobs ran) and a run on GitHub-hosted labels are never labelled stuck.
func labelStuck(run github.RecentRun, runners [][]string) bool {
	waiting := run.Status != "completed"
	for _, j := range run.Jobs {
		if len(j.Labels) == 0 || slices.ContainsFunc(j.Labels, githubHostedLabel) || servable(j.Labels, runners) {
			continue
		}
		if (waiting && j.Status != "completed") || (!waiting && !j.Ran) {
			return true
		}
	}
	return false
}

func (s *Service) runClient() (RunRestarter, bool) {
	rr, ok := s.cfg.GitHub.(RunRestarter)
	return rr, ok
}

// StuckRuns lists the runs of one repository, younger than StuckRunLimit, that
// waited for a runner label the pool does not carry, or failed because none was
// found. It reads GitHub and the pool and changes nothing. Offered only after
// the label was fixed, the labels it compares are the pool's own (CRSP505).
func (s *Service) StuckRuns(ctx context.Context, p auth.Principal, repoID int64) (StuckRuns, error) {
	if err := auth.Require(p, auth.RoleAdmin); err != nil {
		return StuckRuns{}, err
	}
	r, err := s.cfg.Store.GetRepository(ctx, repoID)
	if err != nil {
		return StuckRuns{}, err
	}
	out := StuckRuns{Runs: []StuckRun{}, Limit: StuckRunLimit}
	rr, ok := s.runClient()
	if !ok {
		return out, nil
	}
	pool, err := s.needsPool(ctx, r)
	if err != nil {
		return StuckRuns{}, err
	}
	var runners [][]string
	for _, n := range pool.Runners {
		if n.ForRepo {
			runners = append(runners, n.Labels)
		}
	}
	runs, err := rr.RecentRuns(github.Background(ctx), r.InstallationID, r.Owner, r.Name, s.cfg.Now().Add(-StuckRunLimit))
	if err != nil {
		return StuckRuns{}, err
	}
	for _, run := range runs {
		if labelStuck(run, runners) {
			out.Runs = append(out.Runs, StuckRun{ID: run.ID, Workflow: run.Workflow, Branch: run.Branch,
				CreatedAt: run.CreatedAt, URL: run.HTMLURL, Waiting: run.Status != "completed"})
		}
	}
	slices.SortFunc(out.Runs, func(a, b StuckRun) int { return a.CreatedAt.Compare(b.CreatedAt) })
	return out, nil
}

// restartTries bounds the wait for a cancelled run to complete before its re-run.
const restartTries = 10

// restartWait waits between two reads of a cancelled run; false when ctx ended.
var restartWait = func(ctx context.Context) bool {
	t := time.NewTimer(500 * time.Millisecond)
	defer t.Stop()
	select {
	case <-ctx.Done():
		return false
	case <-t.C:
		return true
	}
}

// RerunStuckRuns runs again the runs the owner pressed for. It never takes the
// owner's list on trust: each id must be in the repository's StuckRuns now, and
// one that is not comes back not_offered and is not touched. A run that waits is
// cancelled and run again once it stopped; a run that ended is run again
// directly (GitHub allows a re-run only of a run that ended). The first refusal
// for want of the Actions permission ends the call; the runs after it come back
// needs_permission, untouched.
func (s *Service) RerunStuckRuns(ctx context.Context, p auth.Principal, repoID int64, ids []int64) (RerunResult, error) {
	list, err := s.StuckRuns(ctx, p, repoID)
	if err != nil {
		return RerunResult{}, err
	}
	r, err := s.cfg.Store.GetRepository(ctx, repoID)
	if err != nil {
		return RerunResult{}, err
	}
	rr, _ := s.runClient()
	offered := map[int64]StuckRun{}
	for _, run := range list.Runs {
		offered[run.ID] = run
	}
	gctx := github.Background(ctx)
	out := RerunResult{Runs: []RunResult{}}
	started := 0
	seen := map[int64]bool{}
	for _, id := range ids {
		if seen[id] {
			continue
		}
		seen[id] = true
		run, ok := offered[id]
		switch {
		case !ok || rr == nil:
			out.Runs = append(out.Runs, RunResult{id, RerunNotOffered})
		case out.Permission != "":
			out.Runs = append(out.Runs, RunResult{id, RerunNeedsPermission})
		default:
			res, perm := s.rerunOne(gctx, rr, r, run)
			out.Runs = append(out.Runs, RunResult{id, res})
			if perm {
				out.Permission = PermActions
			}
			if res == RerunStarted {
				started++
			}
		}
	}
	s.cfg.Audit.Audit(ctx, p, "repository.runs_rerun", "repository", r.FullName,
		fmt.Sprintf("started again %d of %d runs that waited for the old labels", started, len(out.Runs)))
	return out, nil
}

// rerunOne runs one offered run again; perm is true when the App may not.
func (s *Service) rerunOne(ctx context.Context, rr RunRestarter, r Repository, run StuckRun) (res string, perm bool) {
	if run.Waiting {
		if err := rr.CancelWorkflowRun(ctx, r.InstallationID, r.Owner, r.Name, run.ID); err != nil {
			if errors.Is(err, github.ErrCancelNeedsWrite) {
				return RerunNeedsPermission, true
			}
			return RerunNotStopped, false
		}
		if !waitCompleted(ctx, rr, r, run.ID) {
			return RerunNotStopped, false
		}
	}
	if err := rr.RerunWorkflowRun(ctx, r.InstallationID, r.Owner, r.Name, run.ID); err != nil {
		if errors.Is(err, github.ErrRerunNeedsWrite) {
			return RerunNeedsPermission, true
		}
		return RerunRefused, false
	}
	return RerunStarted, false
}

func waitCompleted(ctx context.Context, rr RunRestarter, r Repository, id int64) bool {
	for try := 0; try < restartTries; try++ {
		st, err := rr.RunStatus(ctx, r.InstallationID, r.Owner, r.Name, id)
		if err != nil {
			return false
		}
		if st == "completed" {
			return true
		}
		if !restartWait(ctx) {
			return false
		}
	}
	return false
}
