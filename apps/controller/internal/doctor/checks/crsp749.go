package checks

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/consolepath"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// webhookLateAfter is how old the newest webhook delivery may be while jobs are
// open before the Doctor says GitHub is late.
const webhookLateAfter = time.Hour

// githubWebhookLate: the newest webhook delivery is older than an hour while
// jobs are open. Unknown when deliveries or open jobs cannot be read (CRSP749).
func githubWebhookLate(ctx context.Context, env doctor.Env) []doctor.Finding {
	const id = "github.webhook_late"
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
	if len(all) == 0 {
		return []doctor.Finding{skip(id, controllerSubject, "No webhook delivery is on record", "GitHub lists none, so its age is not known.")}
	}
	newest := all[0].DeliveredAt
	for _, d := range all {
		if d.DeliveredAt.After(newest) {
			newest = d.DeliveredAt
		}
	}
	age := env.Now.Sub(newest)
	f := doctor.Finding{Check: id, Subject: controllerSubject}
	if age <= webhookLateAfter {
		f.Severity, f.Title = doctor.OK, "The last webhook delivery is recent ("+ageText(age)+" ago)"
		return []doctor.Finding{f}
	}
	jobs, err := openJobCount(ctx, env, id)
	if err != nil {
		return []doctor.Finding{skipFor(id, controllerSubject, "The open jobs", err)}
	}
	if jobs == 0 {
		f.Severity, f.Title = doctor.OK, "The last webhook delivery was "+ageText(age)+" ago, and no job is open"
		return []doctor.Finding{f}
	}
	f.Severity = doctor.Warn
	f.Title = "GitHub does not answer the webhook: last delivery " + ageText(age) + " ago"
	f.Detail = fmt.Sprintf("%s open now. New jobs are found by polling meanwhile, so they start a little late.", plural(jobs, "job"))
	f.Saw = fmt.Sprintf("Newest webhook delivery %s ago, %s open (%s).", ageText(age), plural(jobs, "job"), env.Now.UTC().Format("15:04 MST"))
	f.Fix = doctor.Fix{
		Text: "Check that GitHub can reach the controller (the webhook address in the App settings).",
		What: "Shows where the webhook address of the App points and whether GitHub reaches it.", Target: "Webhook", Link: appLink,
	}
	return []doctor.Finding{f}
}

func ageText(d time.Duration) string {
	if d < 2*time.Hour {
		return fmt.Sprintf("%d min", int(d.Minutes()))
	}
	return fmt.Sprintf("%d h", int(d.Hours()))
}

// osLabels maps the system label a job asks for to the OS a machine reports.
var osLabels = map[string]string{"linux": "linux", "macos": "macos", "windows": "windows"}

// assignUnservable: queued self-hosted jobs that ask for a system no machine of
// the pool has, such as macOS jobs with no Mac. It reads only the system label,
// so it never blames a job for a label the pool can still make.
func assignUnservable(ctx context.Context, env doctor.Env) []doctor.Finding {
	const id = "assign.unservable"
	repos, out := poolRepos(ctx, env, id)
	if len(out) > 0 || len(repos) == 0 {
		return out
	}
	lister, ok := env.GitHub.(OpenJobsLister)
	if !ok {
		return []doctor.Finding{skip(id, controllerSubject, "Open jobs are not listed", "This GitHub adapter cannot list them, so they were not checked.")}
	}
	ms, err := env.Fleet.Machines(ctx)
	if err != nil {
		return []doctor.Finding{skipFor(id, controllerSubject, "The machines", err)}
	}
	have := map[string]bool{}
	for _, m := range ms {
		if m.State != "removing" {
			have[systemOf(strings.ToLower(m.OS))] = true
		}
	}
	waiting := map[string]int{}
	for _, r := range repos {
		jobs, err := lister.ListOpenJobs(github.Background(ctx), r.InstallationID, r.Owner, r.Name)
		if err != nil {
			return []doctor.Finding{skipFor(id, repoSubject(r), "The open jobs of "+r.FullName, err)}
		}
		for _, j := range jobs {
			if j.Status != "queued" {
				continue
			}
			self, sys := false, ""
			for _, l := range j.Labels {
				l = strings.ToLower(l)
				self = self || l == "self-hosted"
				if o, ok := osLabels[l]; ok {
					sys = o
				}
			}
			if self && sys != "" && !have[sys] {
				waiting[sys]++
			}
		}
	}
	systems := make([]string, 0, len(waiting))
	for s := range waiting {
		systems = append(systems, s)
	}
	sort.Strings(systems)
	for _, s := range systems {
		n, name := waiting[s], systemNames[s]
		out = append(out, doctor.Finding{
			Check: id, Subject: doctor.Subject{Kind: "system", ID: s, Name: name}, Severity: doctor.Warn,
			Saw:    fmt.Sprintf("%s queued, and no %s machine is in the pool.", plural(n, name+" job"), name),
			Title:  fmt.Sprintf("%s wait for a %s machine, and the pool has none", plural(n, name+" job"), name),
			Detail: "These jobs stay queued until a " + name + " machine joins the pool. crsp cannot add a machine for you.",
			Fix: doctor.Fix{Text: "Add a " + name + " machine in Setup > Add a machine.", Link: consolepath.AddMachine,
				What: "Opens the wizard that adds a " + name + " machine to the pool.", Target: name + " machine"},
			CapacityHint: &doctor.CapacityHint{WaitingJobs: n, Text: fmt.Sprintf("%d jobs wait for a %s machine", n, name)},
		})
	}
	return out
}

// machineCPUCap: the agent could not set the CPU cap chosen for the machine.
// Unknown while the machine is offline or has not reported.
func machineCPUCap(ctx context.Context, env doctor.Env) []doctor.Finding {
	const id = "machine.cpucap"
	ms, out := scopedMachines(ctx, env, id)
	for _, m := range ms {
		if !isOnline(env, m) {
			out = append(out, offlineSkip(id, m))
			continue
		}
		c := m.CPUCap
		f := doctor.Finding{Check: id, Subject: machineSubject(m)}
		switch {
		case c == nil:
			out = append(out, skip(id, machineSubject(m), m.Name+" has not reported its CPU cap", "Its agent has not said whether the cap applies, so it was not checked."))
			continue
		case c.State == "failed":
			f.Severity, f.Title = doctor.Warn, "The CPU cap did not apply on "+m.Name
			f.Detail = fmt.Sprintf("The cap is %d%%, but the machine kept its own limit, so jobs may use more of the processor. %s", c.WantedPct, c.Detail)
			f.Detail = strings.TrimSpace(f.Detail)
			f.Saw = fmt.Sprintf("The agent on %s reports the %d%% CPU cap as failed (%s).", m.Name, c.WantedPct, env.Now.UTC().Format("15:04 MST"))
			f.Fix = doctor.Fix{Text: "Set the CPU cap again on " + m.Name + ".", Link: machineLink(m),
				What: fmt.Sprintf("Sets the %d%% CPU cap on the runner processes again and checks that the machine kept it.", c.WantedPct), Target: m.Name}
		case c.State == "not_supported":
			f.Severity, f.Title = doctor.Info, "The CPU cap is not supported on "+m.Name
			f.Detail = c.Detail
			f.Saw = fmt.Sprintf("The agent on %s reports the CPU cap as not supported (wanted %d%%).", m.Name, c.WantedPct)
		default:
			f.Severity, f.Title = doctor.OK, fmt.Sprintf("The CPU cap on %s is %d%%", m.Name, c.WantedPct)
		}
		out = append(out, f)
	}
	return out
}

// githubRepoPermission: the App cannot read a pool repository (not shared with
// it, or a permission missing). Unknown when GitHub does not answer.
func githubRepoPermission(ctx context.Context, env doctor.Env) []doctor.Finding {
	const id = "github.app.repo_permission"
	repos, out := poolRepos(ctx, env, id)
	for _, r := range repos {
		s := repoSubject(r)
		_, err := repoVariables(ctx, env, r)
		f := doctor.Finding{Check: id, Subject: s}
		switch {
		case err == nil:
			f.Severity, f.Title = doctor.OK, "The App can read the settings of "+r.FullName
		case errors.Is(err, github.ErrForbidden), errors.Is(err, github.ErrNotFound):
			f.Severity, f.Title = doctor.Fail, "crsp cannot read the Actions settings of "+r.Name
			f.Detail = "GitHub refuses the App on " + r.FullName + ". It has no permission there, or the repository is no longer shared with it."
			f.Saw = "GitHub answered the read of the Actions variables of " + r.FullName + " with " + refusal(err) + " (" + env.Now.UTC().Format("15:04 MST") + ")."
			f.Fix = doctor.Fix{Text: "Share " + r.FullName + " with the App and accept its permissions on GitHub.", Link: appLink,
				What: "Opens the App settings on GitHub, where you give the App access to " + r.Name + ".", Target: r.FullName}
		default:
			out = append(out, skipFor(id, s, "The settings of "+r.FullName, err))
			continue
		}
		out = append(out, f)
	}
	return out
}

func refusal(err error) string {
	if errors.Is(err, github.ErrNotFound) {
		return "not found"
	}
	return "forbidden"
}
