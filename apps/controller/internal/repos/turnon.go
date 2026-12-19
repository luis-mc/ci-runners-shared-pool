package repos

// LOOK433 (console port T7; D781, D807, R3-4): crsp places and sizes the runners of Turn on itself. The plan of a
// repository whose Windows or macOS jobs go to a machine with no runner yet gets one add_runner step per machine; its
// apply records the machine, and the runners are made the moment that machine is Ready.

import (
	"context"
	"fmt"
)

// ActAddRunner sets up the runners of one machine for Turn on (the OpenAPI PlanStep enum add_runner).
const ActAddRunner = "add_runner"

// TurnOnRunner is a machine Turn on sets up runners on: its Review line is kept_ready and new.
type TurnOnRunner struct {
	MachineID, MachineName, OS string
}

// TurnOnPlacer is the placement of Turn on: the machines a repository's plan sets up runners on, and the record that
// makes them when the machine is Ready. The wiring gives it over the Review of the machines API.
type TurnOnPlacer interface {
	NewRunners(ctx context.Context, r Repository) ([]TurnOnRunner, error)
	PlanRunners(ctx context.Context, r Repository, machineID, by string) error
}

// SetTurnOn sets the placement of Turn on; nil plans no runner step.
func (s *Service) SetTurnOn(p TurnOnPlacer) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.turnOn = p
}

func (s *Service) turnOnPlacer() TurnOnPlacer {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.turnOn
}

// systemWord is the system's name in a step text.
func systemWord(os string) string {
	switch os {
	case "windows":
		return "Windows"
	case "macos":
		return "macOS"
	}
	return "Linux"
}

// turnOnSteps is the add_runner steps of a repository's Turn on. A placement that cannot be read plans no step: the
// runner is then set up from the machine page, and Turn on still works.
func (s *Service) turnOnSteps(ctx context.Context, r Repository) []Step {
	p := s.turnOnPlacer()
	if p == nil {
		return nil
	}
	rs, err := p.NewRunners(ctx, r)
	if err != nil {
		return nil
	}
	steps := make([]Step, 0, len(rs))
	for _, m := range rs {
		steps = append(steps, Step{Action: ActAddRunner, Target: m.MachineID, RepositoryID: r.ID,
			Text: fmt.Sprintf("Set up a %s runner on %s, sized by crsp", systemWord(m.OS), m.MachineName)})
	}
	return steps
}

// runTurnOnStep records the machine of an add_runner step; its runners are made when it is Ready.
func (s *Service) runTurnOnStep(ctx context.Context, r Repository, by string, st Step) error {
	p := s.turnOnPlacer()
	if p == nil {
		return fmt.Errorf("unknown step %q", st.Action)
	}
	return p.PlanRunners(ctx, r, st.Target, by)
}
