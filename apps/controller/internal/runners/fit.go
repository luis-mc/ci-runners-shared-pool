package runners

import (
	"context"
	"errors"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerfit"
)

// FitFacts is what the fit answer reads that the runner records do not hold:
// the saved size table, the machine's budget for runners and the job history
// of the pool for one system (CRSP812).
type FitFacts struct {
	Table  []runnerfit.Class
	Budget runnerfit.Budget
	Jobs   runnerfit.History
}

// FitSource gives the facts of a machine for the system asked for. The
// machines and jobs areas implement it.
type FitSource interface {
	FitFacts(ctx context.Context, m Machine, os string) (FitFacts, error)
}

// FitError is the refusal of an add, or a size change, that does not fit the
// machine. It carries the numbers.
type FitError struct{ *runnerfit.DoesNotFit }

// ErrFitUnavailable says no fit source is wired.
var ErrFitUnavailable = &RefusalError{Reason: "the machine's room for runners cannot be read here"}

func osKey(os string) string { return strings.ToLower(os) }

// fitInputs builds the inputs of the fit answer for a machine, a system, a
// kind and a size ("" is the default size).
func (s *Service) fitInputs(ctx context.Context, m Machine, os, kind, size string) (runnerfit.Inputs, error) {
	if s.RoomSource == nil {
		return runnerfit.Inputs{}, ErrFitUnavailable
	}
	if os == "" {
		os = m.OS
	}
	if kind == "" {
		kind = "persistent"
	}
	class, err := ParseSize(size)
	if err != nil {
		return runnerfit.Inputs{}, refuse("%v", err)
	}
	if kind != "persistent" && kind != "ephemeral" {
		return runnerfit.Inputs{}, refuse("kind must be persistent or ephemeral")
	}
	facts, err := s.RoomSource.FitFacts(ctx, m, os)
	if err != nil {
		return runnerfit.Inputs{}, err
	}
	rs, err := s.Store.ListRunners(ctx, Filter{MachineID: m.ID})
	if err != nil {
		return runnerfit.Inputs{}, err
	}
	in := runnerfit.Inputs{MachineName: m.Name, HostOS: osKey(m.OS), OS: osKey(os), Kind: kind, Class: string(class),
		Table: facts.Table, Budget: facts.Budget, Jobs: facts.Jobs}
	for _, r := range rs {
		in.Runners = append(in.Runners, runnerfit.Runner{Class: string(SizeOf(r)), OS: osKey(r.OS), Ephemeral: r.Kind == "ephemeral",
			Skip: IsRegistration(r) || r.State == Failed})
	}
	return in, nil
}

// Fit answers how much one runner of the size needs, what the machine already
// holds, how many more fit, and the recommended count (CRSP812).
func (s *Service) Fit(ctx context.Context, machineID, os, kind, size string) (runnerfit.Answer, error) {
	m, err := s.Machines.GetMachine(ctx, machineID)
	if err != nil {
		return runnerfit.Answer{}, err
	}
	in, err := s.fitInputs(ctx, m, os, kind, size)
	if err != nil {
		return runnerfit.Answer{}, err
	}
	return runnerfit.Compute(in), nil
}

// checkFit refuses an add above what still fits. Without a source, or while
// the machine's budget is not known, nothing is checked; a source that fails
// stops the add rather than letting it through unchecked.
func (s *Service) checkFit(ctx context.Context, m Machine, req AddRequest) error {
	if s.RoomSource == nil || (req.Kind != "persistent" && req.Kind != "ephemeral") {
		return nil
	}
	in, err := s.fitInputs(ctx, m, req.OS, req.Kind, req.Size)
	if err != nil {
		return err
	}
	if err := runnerfit.Check(in, req.Count); err != nil {
		var dn *runnerfit.DoesNotFit
		if errors.As(err, &dn) {
			return &FitError{dn}
		}
		return err
	}
	return nil
}

// CheckSizeChange checks a runner moving to another size: the same check as an
// add, with the runner's old size given back first.
func (s *Service) CheckSizeChange(ctx context.Context, runnerID, to string) error {
	r, err := s.Store.GetRunner(ctx, runnerID)
	if err != nil {
		return err
	}
	m, err := s.Machines.GetMachine(ctx, r.MachineID)
	if err != nil {
		return err
	}
	if s.RoomSource == nil {
		return nil
	}
	in, err := s.fitInputs(ctx, m, r.OS, r.Kind, to)
	if err != nil {
		return err
	}
	if err := runnerfit.CheckResize(in, string(SizeOf(r)), in.Class); err != nil {
		var dn *runnerfit.DoesNotFit
		if errors.As(err, &dn) {
			return &FitError{dn}
		}
		return err
	}
	return nil
}

// BudgetOver reports whether the runners of a machine reserve more than its
// budget holds, as a budget that shrank would leave them. It only reports;
// no runner is removed or stopped.
func (s *Service) BudgetOver(ctx context.Context, machineID string) (runnerfit.Overage, bool, error) {
	m, err := s.Machines.GetMachine(ctx, machineID)
	if err != nil {
		return runnerfit.Overage{}, false, err
	}
	in, err := s.fitInputs(ctx, m, m.OS, "persistent", "")
	if err != nil {
		return runnerfit.Overage{}, false, err
	}
	o, over := runnerfit.Over(in)
	return o, over, nil
}
