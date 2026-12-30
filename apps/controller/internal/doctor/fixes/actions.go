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
	FixContainerDNS       = "fix_container_dns"
	RestartRunnerServices = "restart_runner_services"
	CleanDisk             = "clean_disk"
	RerunJob              = "rerun_job"
	SendTestWebhook       = "send_test_webhook"
	RemoveRunnerLeftovers = "remove_runner_leftovers"
	RemoveGitHubRunner    = "remove_github_runner"
	RemoveRunnerRecord    = "remove_runner_record"
)

// StaleWords is what the person sees for ErrStale.
const StaleWords = "Run the check again; this finding is old."

// Audit actions, one per fix kind (sentences in internal/audit/words.go).
const (
	ActionAuditResume    = "doctor.fix_resume_machine"
	ActionAuditRestart   = "doctor.fix_restart_agent"
	ActionAuditReconnect = "doctor.fix_reconnect_via_peer"
	ActionAuditEngine    = "doctor.fix_start_engine"
	ActionAuditDNS       = "doctor.fix_container_dns"
	ActionAuditServices  = "doctor.fix_restart_runner_services"
	ActionAuditDisk      = "doctor.fix_clean_disk"
	ActionAuditRerun     = "doctor.fix_rerun_job"
	ActionAuditWebhook   = "doctor.fix_send_test_webhook"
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
	// kinds are the subject kinds a finding of this action may have.
	kinds []string
	// noRecheck: the action cannot change what the check reads (a test delivery adds no delivery at
	// GitHub), so the engine does not run the check again and says what the result means.
	noRecheck bool
	// done is the message of a fix that worked and is not re-checked.
	done string
	// refresh: a finding that is old is read again by one run of its check, and the fix goes on with the
	// result, instead of being refused as old (CRSP838).
	refresh bool
}

var allowlist = map[string]spec{
	ResumeMachine:         {audit: ActionAuditResume, doing: "Taking jobs again on %s", checks: []string{"machine.gate", "machine.drain"}, kinds: []string{"machine"}},
	RestartAgent:          {destructive: true, audit: ActionAuditRestart, doing: "Restarting the agent on %s", checks: []string{"machine.load.fresh", "machine.load.measured", "machine.health"}, kinds: []string{"machine"}},
	ReconnectViaPeer:      {audit: ActionAuditReconnect, doing: "Reconnecting %s through another machine", checks: []string{"machine.online"}, kinds: []string{"machine"}},
	StartEngine:           {audit: ActionAuditEngine, doing: "Starting the container engine on %s", checks: []string{"machine.engine"}, kinds: []string{"machine"}},
	FixContainerDNS:       {audit: ActionAuditDNS, doing: "Making the pool containers on %s again with working DNS", checks: []string{"machine.container.dns"}, kinds: []string{"machine"}},
	RestartRunnerServices: {audit: ActionAuditServices, doing: "Starting the runner services on %s again", checks: []string{"machine.runner.oldlimit"}, kinds: []string{"machine"}, refresh: true},
	CleanDisk:             {destructive: true, audit: ActionAuditDisk, doing: "Cleaning up %s", checks: []string{"machine.disk", "machine.guard.disk", "machine.floor.disk", "machine.health.disk"}, kinds: []string{"machine"}},
	SendTestWebhook: {audit: ActionAuditWebhook, doing: "Sending a test delivery to GitHub's webhook address%.0s", checks: []string{"github.webhook"}, kinds: []string{"controller"},
		noRecheck: true, done: "The test delivery reached the controller and it accepted the signature. The finding stays until GitHub's next delivery arrives."},
	RerunJob: {audit: ActionAuditRerun, doing: "Re-running %s", checks: []string{"job."}, kinds: []string{"job"}},
	RemoveRunnerLeftovers: {destructive: true, audit: ActionAuditLeftovers, doing: "Removing leftovers on %s",
		checks: []string{"machine.runner_leftovers", "runner.light_leftover"}, kinds: []string{"machine", "runner"}},
	RemoveGitHubRunner: {destructive: true, audit: ActionAuditGitHub, doing: "Removing the GitHub runner %s", checks: []string{"runner.registrations", "runner.orphan"}, kinds: []string{"machine", "github_runner"}},
	RemoveRunnerRecord: {destructive: true, audit: ActionAuditRecord, doing: "Removing the runner record %s", checks: []string{"runner.registrations", "runner.orphan"}, kinds: []string{"machine", "runner", "github_runner"}},
}

// Allowed says whether id is on the allowlist.
func Allowed(id string) bool { _, ok := allowlist[id]; return ok }

// IDs lists the allowlist.
func IDs() []string {
	return []string{ResumeMachine, RestartAgent, ReconnectViaPeer, StartEngine, FixContainerDNS, RestartRunnerServices, CleanDisk, RerunJob, SendTestWebhook,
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

// DoneNote is what a backend returns as the error of a fix that worked and has something to say, such as the
// result of each service it started again (CRSP838). The engine counts it as success and adds Text to the
// message the person reads.
type DoneNote struct{ Text string }

func (d DoneNote) Error() string { return d.Text }

// Errors the API maps to statuses.
var (
	// ErrNotAllowed: the action id is not on the allowlist, or the finding does not offer it.
	ErrNotAllowed = errors.New("this action is not offered for that finding")
	// ErrNotLatest: the finding is not part of the latest check any more.
	ErrNotLatest = errors.New("that finding is not in the latest check; run the check again")
	// ErrStale: the latest run that covered the check did not report the finding, or it is over an hour old.
	// The API answers it with StaleWords.
	ErrStale = errors.New("that finding is old; run the check again")
	// ErrFixNotFound: no such fix id.
	ErrFixNotFound = errors.New("no such fix")
	// ErrNotSupported: the machine's agent cannot do it; the manual steps remain.
	ErrNotSupported = errors.New("not supported by that machine")
	// ErrRateLimited: too many fixes of one person or one subject in a short time.
	ErrRateLimited = errors.New("too many fixes in a short time")
	// ErrBusy: another fix already runs on that machine; the API answers 409.
	ErrBusy = errors.New("another fix is running on that machine; wait for it to end")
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

// notSupportedError is ErrNotSupported with the reason the machine gave.
type notSupportedError struct{ reason string }

func (e notSupportedError) Error() string        { return e.reason }
func (e notSupportedError) Is(target error) bool { return target == ErrNotSupported }

// NotSupportedBecause is ErrNotSupported that carries the machine's own plain reason (errors.Is still matches).
// An empty reason gives plain ErrNotSupported.
func NotSupportedBecause(reason string) error {
	if strings.TrimSpace(reason) == "" {
		return ErrNotSupported
	}
	return notSupportedError{reason: strings.TrimSpace(reason)}
}

// NotSupportedReason is the reason inside err, or "".
func NotSupportedReason(err error) string {
	var ns notSupportedError
	if errors.As(err, &ns) {
		return ns.reason
	}
	return ""
}
