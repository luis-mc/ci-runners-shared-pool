package machines

import (
	"context"
	"fmt"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// Port P8: what the machine table shows without a call per machine.

// StateSince is when the machine entered the state the table shows, and
// whether that is known. An offline machine is offline since its last
// heartbeat; a draining one since its change began. Nothing is guessed.
func (v View) StateSince() (time.Time, bool) {
	if !v.Machine.Online && !v.Machine.LastSeen.IsZero() {
		return v.Machine.LastSeen, true
	}
	if v.PendingChange != nil && !v.PendingChange.StartedAt.IsZero() {
		return v.PendingChange.StartedAt, true
	}
	return time.Time{}, false
}

// StateReason says in plain words why the machine is in its state. A planned
// restart or update is named as one (Q-M8): only then may a page say the
// machine is expected back. An empty string means nothing is known.
func (v View) StateReason() string {
	if c := v.PendingChange; c != nil && (c.State == ChangeWaiting || c.State == ChangeNeedsYou) {
		switch c.Kind {
		case KindAgentUpdate, KindRunnerUpdate:
			return "rebooting for an update"
		case KindServiceRestart:
			return "restarting the crsp service"
		case KindDrain:
			return "drained by the owner"
		}
	}
	if !v.Machine.Online {
		return "no heartbeat"
	}
	return ""
}

// PlannedRestart says the state comes from a restart or update the owner or
// crsp planned, the only case where "expected back" may be shown (Q-M8).
func (v View) PlannedRestart() bool {
	c := v.PendingChange
	if c == nil {
		return false
	}
	switch c.Kind {
	case KindAgentUpdate, KindRunnerUpdate, KindServiceRestart:
		return c.State == ChangeWaiting || c.State == ChangeNeedsYou
	}
	return false
}

// PausedUntil is the end of a timed pause that still runs at now.
func (v View) PausedUntil(now time.Time) (time.Time, bool) {
	for _, t := range []time.Time{v.Settings.PauseUntil, v.Policy.PauseUntil} {
		if t.After(now) {
			return t, true
		}
	}
	return time.Time{}, false
}

// ExtendDrain moves the end of a drain later by the machine's drain timeout so
// the jobs on it can finish ("Wait longer"). Nothing is stopped. It answers
// ErrConflict when no drain waits on the machine. One audit row.
func (s *Service) ExtendDrain(ctx context.Context, actor, id string) (Change, error) {
	m, err := s.o.Repo.GetMachine(ctx, id)
	if err != nil {
		return Change{}, err
	}
	if !m.RemovedAt.IsZero() {
		return Change{}, ErrNotFound
	}
	c, open, err := s.o.Repo.OpenChange(ctx, id)
	if err != nil {
		return Change{}, err
	}
	if !open || (c.State != ChangeWaiting && c.State != ChangeNeedsYou) {
		return Change{}, fmt.Errorf("%w: the machine is not draining", ErrConflict)
	}
	set, err := s.o.Repo.GetSettings(ctx, id)
	if err != nil {
		return Change{}, err
	}
	minutes := set.DrainTimeoutMinutes
	if minutes <= 0 {
		minutes = DefaultSettings().DrainTimeoutMinutes
	}
	now := s.now()
	base := c.Deadline
	if base.Before(now) {
		base = now
	}
	c.State, c.Deadline = ChangeWaiting, base.Add(time.Duration(minutes)*time.Minute)
	c.Detail.OverdueSince = time.Time{}
	if err := s.o.Repo.UpdateChange(ctx, c); err != nil {
		return Change{}, err
	}
	_ = s.o.Repo.Audit(ctx, actor, "machine.drain.extend", id, fmt.Sprintf("%d minutes", minutes))
	_ = s.sendDrain(c, int(time.Until(c.Deadline).Minutes())+1)
	s.notifyMachine(id)
	return c, nil
}

// ReachResult is what "Try to reach it again" found.
type ReachResult struct {
	Reached bool
	Message string
}

// Reach asks the machine to answer now: through its open agent link, else
// through a peer when Options.Reach is set. It never guesses: Reached is true
// only when the ask went out. One audit row.
func (s *Service) Reach(ctx context.Context, actor, id string) (ReachResult, error) {
	m, err := s.o.Repo.GetMachine(ctx, id)
	if err != nil {
		return ReachResult{}, err
	}
	if !m.RemovedAt.IsZero() {
		return ReachResult{}, ErrNotFound
	}
	res := ReachResult{}
	if s.sessions.Connected(id) {
		if err := s.sessions.send(id, &agentv1.SessionResponse{Message: &agentv1.SessionResponse_Redetect{Redetect: &agentv1.Redetect{CommandId: newID("cmd_")}}}); err == nil {
			res = ReachResult{Reached: true, Message: "Asked the machine to answer now."}
		}
	}
	if !res.Reached && s.o.Reach != nil {
		if err := s.o.Reach(ctx, actor, id); err == nil {
			res = ReachResult{Reached: true, Message: "Asked another machine to reach it."}
		}
	}
	if !res.Reached {
		res.Message = "The machine did not answer. Nothing could reach it yet."
	}
	_ = s.o.Repo.Audit(ctx, actor, "machine.reach", id, res.Message)
	return res, nil
}
