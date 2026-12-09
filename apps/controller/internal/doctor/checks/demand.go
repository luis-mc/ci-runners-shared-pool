package checks

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// demandQuiet: a pool repository has jobs queued on GitHub for the pool, but
// the demand source has seen no demand for it for the allowed time (10 minutes
// by default). The controller's watchdog restarts the demand loop once when it
// first sees this; the check reads what the watchdog found. New check.
func demandQuiet(ctx context.Context, env doctor.Env) []doctor.Finding {
	repos, out := poolRepos(ctx, env, "demand.quiet")
	if len(out) > 0 || len(repos) == 0 {
		return out
	}
	if env.Demand == nil {
		return []doctor.Finding{skip("demand.quiet", controllerSubject, "The demand source is not running", "Nothing starts runners for queued jobs, so it was not checked.")}
	}
	quiet, err := env.Demand.QuietDemand(ctx)
	if err != nil {
		return []doctor.Finding{skipFor("demand.quiet", controllerSubject, "The demand source", err)}
	}
	for _, r := range repos {
		f := doctor.Finding{Check: "demand.quiet", Subject: repoSubject(r)}
		var q *doctor.QuietDemand
		for i := range quiet {
			if strings.EqualFold(quiet[i].Repository, r.FullName) {
				q = &quiet[i]
				break
			}
		}
		if q == nil {
			f.Severity, f.Title = doctor.OK, "The demand source sees the queued jobs of "+r.FullName
			out = append(out, f)
			continue
		}
		f.Severity = doctor.Warn
		f.Title = fmt.Sprintf("%s has %s queued for the pool and the demand source has seen none", r.FullName, plural(q.Queued, "job"))
		f.Saw = fmt.Sprintf("%s queued, none seen by the demand source since %s.", plural(q.Queued, "job"), clock(q.Since))
		if q.Restarted {
			f.Detail = fmt.Sprintf("Quiet since %s. The controller restarted the demand loop once, at %s, and it is still quiet.", clock(q.Since), clock(q.RestartedAt))
			f.Fix = doctor.Fix{Text: "Restart the controller service. If it stays quiet, check that GitHub is reachable and the App can read Actions (github.app.permissions), then read the controller log for \"poll queued jobs\".", Link: appLink}
		} else {
			f.Detail = fmt.Sprintf("Quiet since %s.", clock(q.Since))
			f.Fix = doctor.Fix{Text: "The controller restarts the demand loop once by itself. Run the doctor again in a minute.", Link: appLink}
		}
		out = append(out, f)
	}
	return out
}

func clock(t time.Time) string { return t.UTC().Format("2006-01-02 15:04 MST") }

func plural(n int, word string) string {
	if n == 1 {
		return "1 " + word
	}
	return fmt.Sprintf("%d %ss", n, word)
}

// DeliveryLister is the optional part of the GitHub adapter that lists the
// webhook deliveries of the App.
type DeliveryLister interface {
	ListHookDeliveries(ctx context.Context) ([]github.HookDelivery, error)
}

// OpenJobsLister is the optional part of the GitHub adapter that lists the
// open jobs of a repository.
type OpenJobsLister interface {
	ListOpenJobs(ctx context.Context, installationID int64, owner, repo string) ([]github.Job, error)
}

// webhookWindow is how far back deliveries count.
const webhookWindow = 24 * time.Hour

// githubWebhook: recent webhook deliveries failed, or none arrived in 24 hours
// while jobs were open. Deliveries come from GitHub's list for the App. When
// the polling fallback is in use this says so (doctor R5.16).
func githubWebhook(ctx context.Context, env doctor.Env) []doctor.Finding {
	const id = "github.webhook"
	if env.GitHub == nil {
		return []doctor.Finding{skip(id, controllerSubject, "GitHub is not connected", "The GitHub App is not set up yet.")}
	}
	dl, ok := env.GitHub.(DeliveryLister)
	if !ok {
		return []doctor.Finding{skip(id, controllerSubject, "Webhook deliveries are not listed", "This GitHub adapter cannot list them, so they were not checked.")}
	}
	all, err := dl.ListHookDeliveries(ctx)
	if err != nil {
		return []doctor.Finding{skipFor(id, controllerSubject, "The webhook deliveries", err)}
	}
	var recent []github.HookDelivery
	for _, d := range all {
		if env.Now.Sub(d.DeliveredAt) <= webhookWindow {
			recent = append(recent, d)
		}
	}
	f := doctor.Finding{Check: id, Subject: controllerSubject}
	fix := doctor.Fix{Text: "Check that GitHub can reach the controller (the webhook address in the App settings). The polling fallback is in use meanwhile.", Link: appLink}
	if len(recent) == 0 {
		jobs, err := openJobCount(ctx, env, id)
		if err != nil {
			return []doctor.Finding{skipFor(id, controllerSubject, "The open jobs", err)}
		}
		if jobs == 0 {
			f.Severity, f.Title = doctor.OK, "No webhook delivery in 24 hours, and no job is open"
			return []doctor.Finding{f}
		}
		f.Severity, f.Fix = doctor.Warn, fix
		f.Title = "No webhook delivery arrived in 24 hours while jobs are open"
		f.Saw = fmt.Sprintf("0 webhook deliveries in 24 hours, %s open (%s).", plural(jobs, "job"), clock(env.Now))
		f.Detail = fmt.Sprintf("%s open now. The controller finds jobs by polling instead.", plural(jobs, "job"))
		return []doctor.Finding{f}
	}
	failed := 0
	for _, d := range recent {
		if !d.OK() {
			failed++
		}
	}
	newest := recent[0]
	for _, d := range recent {
		if d.DeliveredAt.After(newest.DeliveredAt) {
			newest = d
		}
	}
	if !newest.OK() || failed*2 >= len(recent) {
		f.Severity, f.Fix = doctor.Warn, fix
		f.Title = fmt.Sprintf("%d of %d recent webhook deliveries failed", failed, len(recent))
		f.Saw = fmt.Sprintf("%d of %d webhook deliveries in 24 hours failed; the newest was %s.", failed, len(recent), newest.Status)
		f.Detail = "The newest was " + newest.Event + " at " + clock(newest.DeliveredAt) + ": " + newest.Status + "."
		return []doctor.Finding{f}
	}
	f.Severity = doctor.OK
	f.Title = fmt.Sprintf("Webhook deliveries arrive (%d in 24 hours, %d failed)", len(recent), failed)
	return []doctor.Finding{f}
}

// openJobCount counts the open jobs of the pool repositories in scope.
func openJobCount(ctx context.Context, env doctor.Env, check string) (int, error) {
	lister, ok := env.GitHub.(OpenJobsLister)
	if !ok {
		return 0, doctor.ErrUnreachable
	}
	repos, out := poolRepos(ctx, env, check)
	if len(out) > 0 {
		return 0, doctor.ErrUnreachable
	}
	n := 0
	for _, r := range repos {
		jobs, err := lister.ListOpenJobs(github.Background(ctx), r.InstallationID, r.Owner, r.Name)
		if err != nil {
			return 0, err
		}
		n += len(jobs)
	}
	return n, nil
}

// ingestStale is how long the job poller may go without a good round before jobs.ingest warns. The poller
// backs off to five minutes while nothing changes, so a healthy poller is never silent for longer.
const ingestStale = 10 * time.Minute

// jobsIngest: the poller that tells the Jobs section and the Overview about new runs and queued jobs has had a
// good round lately. It matters most with webhooks off, when polling is the only way a job is learned (CRSP663).
// It says when the last good round was.
func jobsIngest(ctx context.Context, env doctor.Env) []doctor.Finding {
	const id = "jobs.ingest"
	repos, out := poolRepos(ctx, env, id)
	if len(out) > 0 || len(repos) == 0 {
		return out
	}
	src, ok := env.Demand.(doctor.IngestSource)
	if !ok {
		return []doctor.Finding{skip(id, controllerSubject, "The job poller is not running", "New jobs reach the console only through it, so it was not checked.")}
	}
	h, err := src.IngestHealth(ctx)
	if err != nil {
		return []doctor.Finding{skipFor(id, controllerSubject, "The job poller", err)}
	}
	f := doctor.Finding{Check: id, Subject: controllerSubject}
	switch {
	case !h.WaitUntil.IsZero() && h.WaitUntil.After(env.Now):
		f.Severity = doctor.Warn
		f.Title = "The job poller waits for the GitHub rate limit to reset"
		f.Saw = "GitHub rate limit reached; the poller waits until " + clock(h.WaitUntil) + "."
		f.Detail = "New jobs appear again at " + clock(h.WaitUntil) + "."
		if !h.LastSuccess.IsZero() {
			f.Detail += " The last good round was at " + clock(h.LastSuccess) + "."
		}
		f.Fix = doctor.Fix{Text: "Nothing to do: the poller resumes by itself when GitHub resets the limit.", Link: appLink}
	case h.LastRound.IsZero() && env.Now.Sub(h.Started) < ingestStale:
		f.Severity, f.Title = doctor.OK, "The job poller has just started"
	case !h.LastSuccess.IsZero() && env.Now.Sub(h.LastSuccess) < ingestStale:
		f.Severity, f.Title = doctor.OK, "The job poller read GitHub at "+clock(h.LastSuccess)
	default:
		f.Severity = doctor.Warn
		f.Title = "The job poller has not read GitHub for " + env.Now.Sub(sinceOr(h.LastSuccess, h.Started)).Round(time.Minute).String()
		if h.LastSuccess.IsZero() {
			f.Saw = "No good poll round since the poller started at " + clock(h.Started) + "."
		} else {
			f.Saw = "The last good poll round was at " + clock(h.LastSuccess) + ", " + env.Now.Sub(h.LastSuccess).Round(time.Minute).String() + " ago."
		}
		if h.LastSuccess.IsZero() {
			f.Detail = "It has had no good round since it started at " + clock(h.Started) + "."
		} else {
			f.Detail = "The last good round was at " + clock(h.LastSuccess) + "."
		}
		if h.LastError != "" {
			f.Detail += " The last error, at " + clock(h.LastErrorAt) + ": " + h.LastError + "."
		}
		f.Detail += " New runs and queued jobs do not appear in the console meanwhile."
		f.Fix = doctor.Fix{Text: "Check that GitHub is reachable and the App can read Actions (github.app.permissions), then restart the controller service and run the doctor again.", Link: appLink}
	}
	return []doctor.Finding{f}
}

func sinceOr(t, fallback time.Time) time.Time {
	if t.IsZero() {
		return fallback
	}
	return t
}
