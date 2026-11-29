package machines

import (
	"context"
	"fmt"
	"sync"
	"time"
)

// A drain never waits on one lost message (CRSP409, R5.31 to R5.33).
const (
	// DrainResendAfter is how long a waiting change goes without an answer of
	// the agent before the controller sends the Drain again.
	DrainResendAfter = 30 * time.Second
	// DrainNoAnswerTries is how many Drains go out unanswered before the change
	// says the machine does not answer.
	DrainNoAnswerTries = 3
)

// LocalHold is the drain check of the controller's own machine, taken in the
// controller: it keeps new jobs out of the built-in agent and, in the same
// step, says whether a job still runs (R5.32). runners empty is the whole
// machine. It is the same call the agent makes for a Drain.
type LocalHold func(runners []string) (idle bool, waitingFor []JobRef)

// localHold is set once, before the link serves.
type localHoldBox struct {
	mu sync.Mutex
	f  LocalHold
}

// SetLocalHold gives the service the hold of the built-in agent of the
// controller's own machine. With it, a change on that machine never depends on
// a message of the agent: the controller checks idle itself (CRSP409).
func (s *Service) SetLocalHold(f LocalHold) {
	s.lh.mu.Lock()
	s.lh.f = f
	s.lh.mu.Unlock()
}

func (s *Service) localHold() LocalHold {
	s.lh.mu.Lock()
	defer s.lh.mu.Unlock()
	return s.lh.f
}

// tickDrain looks after one waiting change in the tick: on the controller's own
// machine it checks idle directly; on any machine it sends the Drain again when
// the agent has not answered for DrainResendAfter, and after
// DrainNoAnswerTries it records since when the machine does not answer.
func (s *Service) tickDrain(ctx context.Context, c Change, now time.Time) error {
	if c.State != ChangeWaiting {
		return nil
	}
	m, err := s.o.Repo.GetMachine(ctx, c.MachineID)
	if err != nil {
		return nil //nolint:nilerr // a machine removed meanwhile has nothing to drain
	}
	if hold := s.localHold(); hold != nil && m.IsController {
		idle, waiting := hold(c.Detail.RunnerNames)
		jobs := JobsOn(waiting, c.Detail.RunnerNames)
		if idle && len(jobs) == 0 {
			c.Detail.WaitingFor = nil
			c.Detail.AnsweredAt, c.Detail.NoAnswerSince, c.Detail.Resends = now, time.Time{}, 0
			if len(c.Detail.RunnerNames) == 0 {
				s.SetRunning(c.MachineID, nil, nil) // the hold is the truth, see HandleDrainStatus
			}
			return s.execute(ctx, c)
		}
		if !sameJobs(c.Detail.WaitingFor, jobs) || !c.Detail.NoAnswerSince.IsZero() {
			c.Detail.WaitingFor = jobs
			c.Detail.AnsweredAt, c.Detail.NoAnswerSince, c.Detail.Resends = now, time.Time{}, 0
			s.refreshHolder(ctx, &c)
			if err := s.o.Repo.UpdateChange(ctx, c); err != nil {
				return err
			}
			s.notifyMachine(c.MachineID)
		}
		return nil
	}
	last := c.StartedAt
	for _, t := range []time.Time{c.Detail.DrainSentAt, c.Detail.AnsweredAt} {
		if t.After(last) {
			last = t
		}
	}
	if now.Sub(last) < DrainResendAfter {
		return nil
	}
	mins := int(time.Until(c.Deadline).Minutes())
	if mins < 1 {
		mins = 1
	}
	sendErr := s.sendDrain(c, mins)
	c.Detail.DrainSentAt = now
	c.Detail.Resends++
	notice := false
	if c.Detail.Resends >= DrainNoAnswerTries && c.Detail.NoAnswerSince.IsZero() {
		since := c.StartedAt
		if c.Detail.AnsweredAt.After(since) {
			since = c.Detail.AnsweredAt
		}
		c.Detail.NoAnswerSince = since
		notice = true
	}
	if err := s.o.Repo.UpdateChange(ctx, c); err != nil {
		return err
	}
	if notice {
		why := "the machine did not answer the drain; it is asked again every 30 seconds"
		if sendErr != nil {
			why = "the machine is not connected; the drain goes out again when it connects"
		}
		_ = s.o.Repo.Audit(ctx, "system", "machine.drain.no_answer", c.MachineID, fmt.Sprintf("%s: %s", c.Kind, why))
		s.notifyMachine(c.MachineID)
	}
	return nil
}

func sameJobs(a, b []JobRef) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i].Repository != b[i].Repository || a[i].RunID != b[i].RunID || a[i].Job != b[i].Job {
			return false
		}
	}
	return true
}

// claim moves a waiting change to running. Only one caller wins: the agent's
// answer and the tick may both find the change idle at once, and the change
// must run once (CRSP409).
func (s *Service) claim(ctx context.Context, c *Change) (bool, error) {
	s.claimMu.Lock()
	defer s.claimMu.Unlock()
	cur, err := s.o.Repo.GetChange(ctx, c.MachineID, c.ID)
	if err != nil {
		return false, err
	}
	if cur.State != ChangeWaiting && cur.State != ChangeNeedsYou {
		return false, nil
	}
	c.State = ChangeRunning
	return true, s.o.Repo.UpdateChange(ctx, *c)
}
