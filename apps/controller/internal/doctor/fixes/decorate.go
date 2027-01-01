package fixes

import (
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// rule says which button and which manual steps a check's finding gets.
type rule struct {
	prefix string
	action string
	label  string
	manual func() []doctor.ManualSteps
}

var rules = []rule{
	{"machine.online", ReconnectViaPeer, "Reconnect it", manualAgent},
	{"machine.engine", StartEngine, "Start Docker", manualEngine},
	{"machine.container.dns", FixContainerDNS, "Fix container DNS", nil},
	{"machine.runner.oldlimit", RestartRunnerServices, "Start runners again", nil},
	{"machine.disk", CleanDisk, "Clean up now", manualDisk},
	{"machine.guard.disk", CleanDisk, "Clean up now", manualDisk},
	{"machine.floor.disk", CleanDisk, "Clean up now", manualDisk},
	{"machine.health.disk", CleanDisk, "Clean up now", manualDisk},
	{"machine.load.fresh", RestartAgent, "Restart the agent", manualAgent},
	{"machine.load.measured", RestartAgent, "Restart the agent", manualAgent},
	{"machine.drain", ResumeMachine, "Stop draining", manualResume},
	{"machine.gate", ResumeMachine, "Stop draining", manualResume},
	{"github.webhook", SendTestWebhook, "Send a test delivery", manualWebhook},
	{"assign.capacity", "", "", manualAddMachine},
}

// Label is the button words of an action ("Fix container DNS"), or the action id when it has none.
func Label(action string) string {
	for _, r := range rules {
		if r.action == action && r.label != "" {
			return r.label
		}
	}
	return action
}

// Decorator adds the button and the steps by hand to a finding. A finding that
// is not ok and has a rule gets manual[] always; it gets the button only when
// the backend can do the action (supports), so a finding crsp cannot fix has
// action=nil and the console shows the manual steps first.
func Decorator(supports func(action string) bool) func(doctor.Finding) doctor.Finding {
	if supports == nil {
		return DecoratorFor(nil)
	}
	return DecoratorFor(func(action string, _ doctor.Finding) bool { return supports(action) })
}

// DecoratorFor is Decorator for a backend that can say, per finding, whether it can do the action:
// an agent that lacks a fix gets no button for it, and its steps by hand come first instead.
func DecoratorFor(can func(action string, f doctor.Finding) bool) func(doctor.Finding) doctor.Finding {
	return func(f doctor.Finding) doctor.Finding {
		if f.Severity == doctor.OK || f.Severity == doctor.Info || f.Action != nil || f.NoAction {
			return f
		}
		for _, r := range rules {
			if f.Check != r.prefix && !strings.HasPrefix(f.Check, r.prefix+".") {
				continue
			}
			if f.Subject.Kind == "check" {
				return f
			}
			if r.manual != nil && len(f.Manual) == 0 {
				f.Manual = r.manual()
			}
			// Start runners again does nothing on the controller PC (CRSP908): its finding names the page to open
			// (Fix.Button) instead of a button that fixes it here.
			own := r.action == RestartRunnerServices && f.Fix.Button != ""
			if r.action != "" && !own && (can == nil || can(r.action, f)) {
				f.Action = &doctor.Action{ID: r.action, Label: r.label}
			}
			return f
		}
		return f
	}
}
