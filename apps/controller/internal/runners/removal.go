package runners

import (
	"context"
	"errors"
	"fmt"
	"time"
)

// Defaults of a removal (CRSP797): how long it keeps asking when GitHub's list
// cannot be read, and how long one slow step (the agent, the container engine)
// may take before the row says why it did not finish.
const (
	DefaultErrorTimeout = 2 * time.Minute
	DefaultStepTimeout  = 3 * time.Minute
)

// ActionRemoveStep is the audit action of one step of a removal; the runner's
// Events tab shows it (CRSP797).
const ActionRemoveStep = "runner.remove_step"

// removal is the removal now running for one runner. A second Remove on the
// same row cancels it and takes over, so the newest asked check decides.
type removal struct {
	cancel context.CancelFunc
}

func (s *Service) errorTimeout() time.Duration {
	if s.ErrorTimeout > 0 {
		return s.ErrorTimeout
	}
	return DefaultErrorTimeout
}

func (s *Service) stepTimeout() time.Duration {
	if s.StepTimeout > 0 {
		return s.StepTimeout
	}
	return DefaultStepTimeout
}

// startRemoval registers the removal of runner id and cancels an older one that
// still runs (a Remove pressed again on a row in `finishing jobs`). The
// returned ctx ends when it is superseded. current says whether this removal is
// still the newest; a superseded removal writes no state, so it never undoes
// the newer one. end must be called once.
func (s *Service) startRemoval(ctx context.Context, id string) (rctx context.Context, current func() bool, end func()) {
	rctx, cancel := context.WithCancel(ctx)
	me := &removal{cancel: cancel}
	s.slotMu.Lock()
	if s.removals == nil {
		s.removals = map[string]*removal{}
	}
	if old := s.removals[id]; old != nil {
		old.cancel()
	}
	s.removals[id] = me
	s.slotMu.Unlock()
	current = func() bool {
		s.slotMu.Lock()
		defer s.slotMu.Unlock()
		return s.removals[id] == me
	}
	end = func() {
		s.slotMu.Lock()
		if s.removals[id] == me {
			delete(s.removals, id)
		}
		s.slotMu.Unlock()
		cancel()
	}
	return rctx, current, end
}

// step runs one slow step of a removal with its own deadline, so a container
// engine that does not answer ends the step with a reason instead of hanging.
func (s *Service) step(ctx context.Context, what string, f func(ctx context.Context) error) error {
	return s.stepWithin(ctx, s.stepTimeout(), what, f)
}

// EphemeralStepTimeout is how long the stop and the clean-up of an ephemeral runner may take (CRSP911). Its container
// ended with its job, so both steps only look for something that is already gone; waiting the full step time for a
// container engine that does not answer kept the row on step 3 and then step 4 for minutes before it said why.
const EphemeralStepTimeout = 45 * time.Second

// stepFor is step with the deadline that fits the runner: an ephemeral runner's machine-side steps are short.
func (s *Service) stepFor(ctx context.Context, r Record, what string, f func(ctx context.Context) error) error {
	return s.stepWithin(ctx, s.stepDeadline(r), what, f)
}

// stepDeadline is the time one machine-side step of a removal may take for this runner.
func (s *Service) stepDeadline(r Record) time.Duration {
	if d := s.stepTimeout(); r.Kind != "ephemeral" || d <= EphemeralStepTimeout {
		return d
	}
	return EphemeralStepTimeout
}

func (s *Service) stepWithin(ctx context.Context, d time.Duration, what string, f func(ctx context.Context) error) error {
	sctx, cancel := context.WithTimeout(ctx, d)
	defer cancel()
	err := f(sctx)
	if err != nil && errors.Is(sctx.Err(), context.DeadlineExceeded) && ctx.Err() == nil {
		return fmt.Errorf("%s did not answer in %s: %w", what, d, err)
	}
	return err
}

// removeNote writes one event of a removal on the runner's Events (the audit
// log carries the same row).
func (s *Service) removeNote(ctx context.Context, actor string, r Record, text string) {
	s.audit(ctx, actor, ActionRemoveStep, r.MachineID, r.ID, text)
}

// registrationsOf reads the registrations of a pool runner now.
func (s *Service) registrationsOf(ctx context.Context, parentID string) ([]Record, error) {
	all, err := s.Store.ListRunners(ctx, Filter{})
	if err != nil {
		return nil, err
	}
	var kids []Record
	for _, c := range all {
		if c.PoolRunnerID == parentID {
			kids = append(kids, c)
		}
	}
	return kids, nil
}
