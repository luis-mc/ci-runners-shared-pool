// Package consolepath holds every console address the server sends: a notice link, a Doctor fix link, a tray page, the
// page GitHub returns to after an install. CRSP731 (owner decision D320): the console has no redirects, so each sender
// names the address of the screen today and no other. The list of screens is the route table in
// docs/work/CRSP724/crsp724-port-plan.md (section 2a); consolepath_test.go checks each address built here against it.
// Keep every console path in this file; a Go string that names a console path anywhere else is a bug.
package consolepath

import (
	"net/url"
	"strconv"
)

// Fixed screens.
const (
	// Overview is CRSP, the first menu entry and the console's home.
	Overview = "/"
	// Runs is the root of the run page (/runs/<run>); PoolTimeline is the Pool tab that lists the live runs, and Jobs is the
	// same tab showing jobs (LOOK350: /runs, /jobs and /overview are gone).
	Runs         = "/runs"
	PoolTimeline = "/pool/timeline"
	Jobs         = PoolTimeline + "?show=jobs"
	// PoolRepositories, PoolConfiguration, PoolMachines, PoolRunners are the Setup pages under /pool; PoolGithub, PoolImages and PoolCloud are the tabs of Pool configuration (LOOK357, D596: /pool/shared is gone).
	PoolRepositories  = "/pool/repositories"
	PoolConfiguration = "/pool/configuration"
	PoolMachines      = "/pool/machines"
	PoolRunners       = "/pool/runners"
	PoolGithub        = PoolConfiguration + "/github"
	PoolImages        = PoolConfiguration + "/images"
	PoolCloud         = PoolConfiguration + "/cloud"
	// AddRepository, AddMachine and AddRunner are the wizards of Setup.
	AddRepository = PoolRepositories + "/add"
	AddMachine    = PoolMachines + "/add"
	AddRunner     = PoolRunners + "/add"
	// FirstRun is the first-run entry; it stays at /setup.
	FirstRun = "/setup"
	// Doctor, Settings, SettingsUpdates and Notices keep their addresses.
	Doctor          = "/doctor"
	Settings        = "/settings"
	SettingsUpdates = "/settings/updates"
	SettingsAudit   = "/settings/audit"
	SettingsGitHub  = "/settings/github"
	SettingsNotify  = "/settings/notifications"
	Notices         = "/notices"
	// Update is the compact update window of the tray.
	Update = "/update"
	// TrayLink is the one-time sign-in link of the tray.
	TrayLink = "/tray/link"
)

// Run is the page of one run.
func Run(id int64) string { return Runs + "/" + strconv.FormatInt(id, 10) }

// Job is the page of one job: the job panel of its run.
func Job(runID, id int64) string {
	return Run(runID) + "/jobs/" + strconv.FormatInt(id, 10)
}

// Machine is the page of one machine.
func Machine(id string) string { return PoolMachines + "/" + url.PathEscape(id) }

// Runner is the page of one runner, by its id.
func Runner(id string) string { return PoolRunners + "/" + url.PathEscape(id) }

// Repository is the Setup page of one repository, by owner and name. A name without a slash gets the list.
func Repository(fullName string) string {
	owner, name := split(fullName)
	if name == "" {
		return PoolRepositories
	}
	return PoolRepositories + "/" + url.PathEscape(owner) + "/" + url.PathEscape(name)
}

func split(full string) (string, string) {
	for i := 0; i < len(full); i++ {
		if full[i] == '/' {
			return full[:i], full[i+1:]
		}
	}
	return full, ""
}
