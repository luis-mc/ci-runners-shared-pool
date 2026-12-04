// Package fixes is the Doctor fix engine (Part 4 port, CRSP608): the button of
// a finding. A FIXED allowlist of action ids; a fix runs only for a finding of
// the latest check, started by an admin, with a confirm for the destructive
// ones, one audit row per fix and a rate limit. After it ran, the engine
// checks the subject again so the finding turns green or says why not. No free
// text ever goes to a machine: an action id picks code the controller owns.
package fixes

import (
	"errors"
	"fmt"
	"strings"
)

// Action ids. The list is closed: an id not here is refused.
const (
	ResumeMachine         = "resume_machine"
	RestartAgent          = "restart_agent"
	ReconnectViaPeer      = "reconnect_via_peer"
	StartEngine           = "start_engine"
	CleanDisk             = "clean_disk"
	RerunJob              = "rerun_job"
	RemoveRunnerLeftovers = "remove_runner_leftovers"
	RemoveGitHubRunner    = "remove_github_runner"
	RemoveRunnerRecord    = "remove_runner_record"
)

// Audit actions, one per fix kind (sentences in internal/audit/words.go).
const (
	ActionAuditResume    = "doctor.fix_resume_machine"
	ActionAuditRestart   = "doctor.fix_restart_agent"
	ActionAuditReconnect = "doctor.fix_reconnect_via_peer"
	ActionAuditEngine    = "doctor.fix_start_engine"
	ActionAuditDisk      = "doctor.fix_clean_disk"
	ActionAuditRerun     = "doctor.fix_rerun_job"
	ActionAuditLeftovers = "doctor.fix_remove_runner_leftovers"
	ActionAuditGitHub    = "doctor.fix_remove_github_runner"
	ActionAuditRecord    = "doctor.fix_remove_runner_record"
	ActionAuditPool      = "doctor.leftovers_removed"
)

// spec is what the engine knows about one allowlisted action.
type spec struct {
	// destructive actions stop or remove something and need confirm.
	destructive bool
	audit       string
	// doing is the progress message, in words for people.
	doing string
	// checks are the check ids (prefix match) the action may be started for.
	checks []string
}

var allowlist = map[string]spec{
	ResumeMachine:    {audit: ActionAuditResume, doing: "Taking jobs again on %s", checks: []string{"machine.gate", "machine.drain"}},
	RestartAgent:     {destructive: true, audit: ActionAuditRestart, doing: "Restarting the agent on %s", checks: []string{"machine.load.fresh", "machine.load.measured", "machine.health"}},
	ReconnectViaPeer: {audit: ActionAuditReconnect, doing: "Reconnecting %s through another machine", checks: []string{"machine.online"}},
	StartEngine:      {audit: ActionAuditEngine, doing: "Starting the container engine on %s", checks: []string{"machine.engine"}},
	CleanDisk:        {destructive: true, audit: ActionAuditDisk, doing: "Cleaning up %s", checks: []string{"machine.disk", "machine.guard.disk", "machine.floor.disk", "machine.health.disk"}},
	RerunJob:         {audit: ActionAuditRerun, doing: "Re-running %s", checks: []string{"job."}},
	RemoveRunnerLeftovers: {destructive: true, audit: ActionAuditLeftovers, doing: "Removing leftovers on %s",
		checks: []string{"machine.runner_leftovers", "runner.light_leftover"}},
	RemoveGitHubRunner: {destructive: true, audit: ActionAuditGitHub, doing: "Removing the GitHub runner %s", checks: []string{"runner.registrations", "runner.orphan"}},
	RemoveRunnerRecord: {destructive: true, audit: ActionAuditRecord, doing: "Removing the runner record %s", checks: []string{"runner.registrations", "runner.orphan"}},
}

// Allowed says whether id is on the allowlist.
func Allowed(id string) bool { _, ok := allowlist[id]; return ok }

// IDs lists the allowlist.
func IDs() []string {
	return []string{ResumeMachine, RestartAgent, ReconnectViaPeer, StartEngine, CleanDisk, RerunJob,
		RemoveRunnerLeftovers, RemoveGitHubRunner, RemoveRunnerRecord}
}

func (s spec) coversCheck(check string) bool {
	for _, p := range s.checks {
		if check == p || strings.HasPrefix(check, strings.TrimSuffix(p, ".")+".") {
			return true
		}
	}
	return false
}

// Errors the API maps to statuses.
var (
	// ErrNotAllowed: the action id is not on the allowlist, or the finding does not offer it.
	ErrNotAllowed = errors.New("this action is not offered for that finding")
	// ErrNotLatest: the finding is not part of the latest check any more.
	ErrNotLatest = errors.New("that finding is not in the latest check; run the check again")
	// ErrFixNotFound: no such fix id.
	ErrFixNotFound = errors.New("no such fix")
	// ErrNotSupported: the machine's agent cannot do it; the manual steps remain.
	ErrNotSupported = errors.New("not supported by that machine")
	// ErrRateLimited: too many fixes of one person or one subject in a short time.
	ErrRateLimited = errors.New("too many fixes in a short time")
	// ErrInvalid: the request is malformed.
	ErrInvalid = errors.New("invalid request")
)

// NeedsConfirmationError says what the fix stops or removes; the API answers 409 needs_confirmation.
type NeedsConfirmationError struct {
	Message string
	Names   []string
}

func (e *NeedsConfirmationError) Error() string { return e.Message }

func needConfirm(action, subject string) *NeedsConfirmationError {
	what := map[string]string{
		RestartAgent:          "Restarting the agent on %s stops the jobs it is running.",
		CleanDisk:             "Cleaning up %s removes old workspaces, caches and unused images.",
		RemoveRunnerLeftovers: "This removes the leftovers listed for %s.",
		RemoveGitHubRunner:    "This removes the runner %s from GitHub.",
		RemoveRunnerRecord:    "This removes the runner record %s.",
	}[action]
	if what == "" {
		what = "This changes %s."
	}
	return &NeedsConfirmationError{Message: fmt.Sprintf(what, subject), Names: []string{subject}}
}
