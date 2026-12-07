package runners

import "context"

// Clean up now (runners R5.91, CRSP717). A runner the clean-up of its last job
// left unclean takes no new job. The owner can ask for the clean-up again from
// the Runners page: the agent ends what the job left running, removes its files
// with waits between the tries, and reports the result, which is the runner's
// unclean reason again ("" when it is clean).

// RequestCleanNow asks the agent of the runner's machine to clean up when the
// runner is idle. The flag lasts until the agent reports.
func (s *Service) RequestCleanNow(ctx context.Context, runnerID, actor string) (View, error) {
	r, err := s.find(ctx, runnerID)
	if err != nil {
		return View{}, err
	}
	if !r.KeepsState() {
		return View{}, refuse("runner %s is ephemeral: a fresh container for each job leaves nothing to clean up", r.Name)
	}
	ms, err := s.members(ctx, r)
	if err != nil {
		return View{}, err
	}
	for _, m := range ms {
		s.setCleanNow(m.MachineID, m.Name, true)
	}
	s.audit(ctx, actor, "runner.clean_now", r.MachineID, r.ID, r.Name)
	return s.GetView(ctx, r.ID)
}

// CleanNowPending is true while a Clean up now is asked and the agent has not
// reported yet.
func (s *Service) CleanNowPending(machineID, runnerName string) bool {
	s.hygMu.Lock()
	defer s.hygMu.Unlock()
	return s.cleanNow[hygieneKey(machineID, runnerName)]
}

func (s *Service) setCleanNow(machineID, name string, on bool) {
	s.hygMu.Lock()
	defer s.hygMu.Unlock()
	if s.cleanNow == nil {
		s.cleanNow = map[string]bool{}
	}
	if on {
		s.cleanNow[hygieneKey(machineID, name)] = true
		return
	}
	delete(s.cleanNow, hygieneKey(machineID, name))
}
