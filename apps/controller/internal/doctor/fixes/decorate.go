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
	{"machine.disk", CleanDisk, "Clean up now", manualDisk},
	{"machine.guard.disk", CleanDisk, "Clean up now", manualDisk},
	{"machine.floor.disk", CleanDisk, "Clean up now", manualDisk},
	{"machine.health.disk", CleanDisk, "Clean up now", manualDisk},
	{"machine.load.fresh", RestartAgent, "Restart the agent", manualAgent},
	{"machine.load.measured", RestartAgent, "Restart the agent", manualAgent},
	{"machine.drain", ResumeMachine, "Stop draining", manualResume},
	{"machine.gate", ResumeMachine, "Stop draining", manualResume},
	{"assign.capacity", "", "", manualAddMachine},
}

// Decorator adds the button and the steps by hand to a finding. A finding that
// is not ok and has a rule gets manual[] always; it gets the button only when
// the backend can do the action (supports), so a finding crsp cannot fix has
// action=nil and the console shows the manual steps first.
func Decorator(supports func(action string) bool) func(doctor.Finding) doctor.Finding {
	return func(f doctor.Finding) doctor.Finding {
		if f.Severity == doctor.OK || f.Severity == doctor.Info || f.Action != nil {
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
			if r.action != "" && (supports == nil || supports(r.action)) {
				f.Action = &doctor.Action{ID: r.action, Label: r.label}
			}
			return f
		}
		return f
	}
}
