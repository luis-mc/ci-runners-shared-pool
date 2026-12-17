package runners

import (
	"context"
	"fmt"
	"time"
)

// Heal without a click (OPS126; runners R5.91). A registration of a pool runner
// that stays not clean is often one the pool container does not list (the
// container stopped or was made again), so no report carries an automatic
// clean-up for it. The controller sends Clean up now to the agent itself, with
// a growing wait, and when it is still not clean after the last try, removes
// the registration and makes it again.

// healTries is how many times Clean up now is sent before the registration is
// made again.
const healTries = 4

// healWaitMax caps the wait between two tries.
const healWaitMax = 8 * time.Minute

type healTry struct {
	tries int
	next  time.Time
}

// healWait is the wait after try n (1 based): 1, 2, 4, 8 minutes, capped.
func healWait(n int) time.Duration {
	d := time.Minute << (n - 1)
	if n < 1 || d > healWaitMax || d <= 0 {
		return healWaitMax
	}
	return d
}

// HealUnclean runs one pass of the heal: call it about once a minute. A
// registration that is clean again starts its count over.
func (s *Service) HealUnclean(ctx context.Context) {
	if s.PushCleanNow == nil {
		return
	}
	all, err := s.Store.ListRunners(ctx, Filter{})
	if err != nil {
		return
	}
	now := s.now()
	seen := map[string]bool{}
	var remake []Record
	for _, r := range all {
		if !IsRegistration(r) || !r.Managed || !r.KeepsState() || r.UncleanReason == "" || r.State == Removing || r.State == Draining {
			continue
		}
		seen[r.ID] = true
		if s.CleanNowPending(r.MachineID, r.Name) {
			continue
		}
		s.hygMu.Lock()
		if s.healing == nil {
			s.healing = map[string]*healTry{}
		}
		h := s.healing[r.ID]
		if h == nil {
			h = &healTry{next: now}
			s.healing[r.ID] = h
		}
		due, push := !now.Before(h.next), h.tries < healTries
		if due && push {
			h.tries++
			h.next = now.Add(healWait(h.tries))
		}
		s.hygMu.Unlock()
		switch {
		case due && push:
			s.PushCleanNow(r.MachineID, r.Name)
		case due:
			remake = append(remake, r)
		}
	}
	s.hygMu.Lock()
	for id := range s.healing {
		if !seen[id] {
			delete(s.healing, id)
		}
	}
	s.hygMu.Unlock()
	for _, r := range remake {
		s.healRemake(ctx, r)
	}
}

// healRemake removes a registration that stayed not clean after every try and
// makes it again through the pool reconcile, with one audit line.
func (s *Service) healRemake(ctx context.Context, r Record) {
	detail := fmt.Sprintf("%s: still not clean after %d clean-ups (%s); removed and made again", r.Name, healTries, r.UncleanReason)
	if err := s.removeRegistration(ctx, r, hygieneActor, "runner.heal_removed", false); err != nil {
		s.audit(ctx, hygieneActor, "runner.heal_failed", r.MachineID, r.ID, r.Name+": the remake did not run: "+err.Error())
		s.hygMu.Lock()
		if h := s.healing[r.ID]; h != nil {
			h.next = s.now().Add(healWaitMax)
		}
		s.hygMu.Unlock()
		return
	}
	s.hygMu.Lock()
	delete(s.healing, r.ID)
	s.hygMu.Unlock()
	if err := s.SyncPoolRegistrations(ctx, hygieneActor); err != nil {
		s.audit(ctx, hygieneActor, "runner.heal_failed", r.MachineID, r.ID, r.Name+": removed; making it again failed: "+err.Error())
		return
	}
	s.audit(ctx, hygieneActor, "runner.heal_recreated", r.MachineID, r.ID, detail)
}
