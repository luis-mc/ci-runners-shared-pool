package runners

import (
	"context"
	"fmt"
	"strings"
	"time"
)

// Clean up now (runners R5.91, CRSP717). A runner the clean-up of its last job
// left unclean takes no new job. The owner can ask for the clean-up again from
// the Runners page: the agent ends what the job left running, removes its files
// with waits between the tries, and reports the result, which is the runner's
// unclean reason again ("" when it is clean).

// DefaultCleanNowTimeout is how long a Clean up now may take before it ends as
// failed with a reason (CRSP798).
const DefaultCleanNowTimeout = 3 * time.Minute

// ActionCleanStep is the audit action of one step of a Clean up now; the
// runner's Events tab shows it (CRSP798).
const ActionCleanStep = "runner.clean_step"

// cleanAsk is one Clean up now: the runner the owner pressed it on and the
// machine|name keys of the runners it waits for (the runner and, for a pool
// runner, its registrations). It ends once, clean or failed.
type cleanAsk struct {
	subject string // id of the runner the owner asked
	name    string
	started time.Time
	waiting map[string]Record // key -> the runner record it waits for
	timer   *time.Timer
}

func (s *Service) cleanNowTimeout() time.Duration {
	if s.CleanNowTimeout > 0 {
		return s.CleanNowTimeout
	}
	return DefaultCleanNowTimeout
}

// cleanNote writes one event of a Clean up now on the runner's Events (the
// audit log carries the same row).
func (s *Service) cleanNote(ctx context.Context, actor string, r Record, text string) {
	s.audit(ctx, actor, ActionCleanStep, r.MachineID, r.ID, text)
}

// RequestCleanNow asks the agent of the runner's machine to clean up when the
// runner is idle. The ask always ends: the agent's report ends it, and when no
// report comes in CleanNowTimeout it ends as failed with one reason (CRSP798).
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
	if s.CleanNowPending(r.MachineID, r.Name) {
		return s.GetView(ctx, r.ID) // one clean-up at a time; the one running ends first
	}
	s.audit(ctx, actor, "runner.clean_now", r.MachineID, r.ID, r.Name)
	limit := s.cleanNowTimeout()
	ask := &cleanAsk{subject: r.ID, name: r.Name, started: s.now(), waiting: map[string]Record{}}
	for _, m := range ms {
		ask.waiting[hygieneKey(m.MachineID, m.Name)] = m
	}
	s.hygMu.Lock()
	if s.cleanNow == nil {
		s.cleanNow = map[string]*cleanAsk{}
	}
	for k := range ask.waiting {
		s.cleanNow[k] = ask
	}
	ask.timer = time.AfterFunc(limit+time.Second, func() { s.expireCleanNow(context.Background(), ask) })
	s.hygMu.Unlock()
	s.cleanNote(ctx, actor, r, fmt.Sprintf("clean-up started: the agent has %s to answer", limit))
	// The agent is told now, not with the answer to its next report: a stopped
	// pool container lists no runner, so no report would carry the ask (OPS126).
	if s.PushCleanNow != nil {
		for _, m := range ms {
			s.PushCleanNow(m.MachineID, m.Name)
		}
	}
	return s.GetView(ctx, r.ID)
}

// CleanNowPending is true while a Clean up now is asked and has not ended. A
// Clean up now that ran past its time limit ends here as failed.
func (s *Service) CleanNowPending(machineID, runnerName string) bool {
	s.hygMu.Lock()
	ask := s.cleanNow[hygieneKey(machineID, runnerName)]
	s.hygMu.Unlock()
	if ask == nil {
		return false
	}
	if s.now().Sub(ask.started) >= s.cleanNowTimeout() {
		s.expireCleanNow(context.Background(), ask)
		return false
	}
	return true
}

// expireCleanNow ends a Clean up now the agent did not answer in time: the
// flags go, each runner it waited for stays not clean with one reason, and one
// event says so. It does nothing when the ask already ended.
func (s *Service) expireCleanNow(ctx context.Context, ask *cleanAsk) {
	s.hygMu.Lock()
	var left []Record
	for k, m := range ask.waiting {
		if s.cleanNow[k] == ask {
			delete(s.cleanNow, k)
			left = append(left, m)
		}
	}
	ask.waiting = map[string]Record{}
	s.hygMu.Unlock()
	if len(left) == 0 {
		return
	}
	reason := s.cleanNowTimeoutReason(ctx, left[0].MachineID)
	for _, m := range left {
		h := Hygiene{KeepDependencies: m.KeepDependencies, DependencyCacheBytes: m.DependencyCacheBytes, UncleanReason: reason}
		if err := s.Store.SetRunnerHygiene(ctx, m.ID, h); err != nil {
			continue
		}
		_ = s.foldIntoPool(ctx, m)
	}
	s.cleanNote(ctx, hygieneActor, Record{ID: ask.subject, MachineID: left[0].MachineID}, "clean-up failed: "+reason)
}

// wedgeMarker starts the reason of a stuck pool container (the container
// backend's PoolWedgedMarker, OPS120); the runners package does not import it.
const wedgeMarker = "Docker is stuck"

// cleanNowTimeoutReason is the reason of a Clean up now that ran out of time.
// When a Linux pool runner of the machine already carries the reason of a stuck
// pool container, that reason (the fix) is the answer: a job does not hold it.
func (s *Service) cleanNowTimeoutReason(ctx context.Context, machineID string) string {
	if all, err := s.Store.ListRunners(ctx, Filter{MachineID: machineID}); err == nil {
		for _, k := range all {
			if k.OS != "linux" || !IsPoolRunner(k) && k.PoolRunnerID == "" {
				continue
			}
			for _, why := range []string{k.UncleanReason, k.Reason, k.FailedReason} {
				if strings.HasPrefix(strings.TrimSpace(why), wedgeMarker) {
					return strings.TrimSpace(why)
				}
			}
		}
	}
	return fmt.Sprintf("Clean up now did not finish in %s: a job may still run on it, or the agent of the machine did not answer", s.cleanNowTimeout())
}

// finishCleanNow ends the Clean up now of one runner with the agent's result
// and writes the event of it. It does nothing when none is pending.
func (s *Service) finishCleanNow(ctx context.Context, r Record, uncleanReason string) {
	key := hygieneKey(r.MachineID, r.Name)
	s.hygMu.Lock()
	ask := s.cleanNow[key]
	if ask == nil {
		s.hygMu.Unlock()
		return
	}
	delete(s.cleanNow, key)
	delete(ask.waiting, key)
	if len(ask.waiting) == 0 && ask.timer != nil {
		ask.timer.Stop()
	}
	s.hygMu.Unlock()
	text := "clean-up finished: " + r.Name + " is clean and takes jobs again"
	if uncleanReason != "" {
		text = "clean-up failed: " + uncleanReason
	}
	s.cleanNote(ctx, hygieneActor, Record{ID: ask.subject, MachineID: r.MachineID}, text)
}
