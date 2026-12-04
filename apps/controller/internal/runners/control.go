package runners

import (
	"context"
	"errors"
	"strings"
)

// ListenerController starts, stops and reads the listener of a persistent
// runner on its machine through the agent's ListenerControl command (runners
// R5.134). action is start, stop or status; the answer is the listener state
// the agent saw: offline, online or busy.
type ListenerController interface {
	ControlListener(ctx context.Context, machineID, action, serviceName string, jobAssigned, maintenance bool) (string, error)
}

// Reasons shown on a held runner (UX-19).
const (
	PausedReason   = "Paused: it takes no new job until you resume it"
	DrainingReason = "Draining: it finishes its job, then takes no new job"
)

// Audit actions of the runner hold.
const (
	ActionPaused   = "runner.paused"
	ActionResumed  = "runner.resumed"
	ActionDraining = "runner.draining"
)

// PauseRunner makes a persistent runner take no new job: its listener stops
// and a job it runs finishes first (the stop never cuts a job). The state is
// `paused` at once; EnforceHolds stops the listener when the job ends. One
// audit row.
func (s *Service) PauseRunner(ctx context.Context, id, actor string) (View, error) {
	return s.hold(ctx, id, actor, Paused, PausedReason, ActionPaused)
}

// DrainRunner makes a persistent runner finish its running job and then take
// no new job. State `draining`. One audit row.
func (s *Service) DrainRunner(ctx context.Context, id, actor string) (View, error) {
	return s.hold(ctx, id, actor, Draining, DrainingReason, ActionDraining)
}

// ResumeRunner returns a paused or draining runner to work: the listener
// starts and the state is read from GitHub and the agent again. One audit row.
func (s *Service) ResumeRunner(ctx context.Context, id, actor string) (View, error) {
	r, err := s.find(ctx, id)
	if err != nil {
		return View{}, err
	}
	if r.State != Paused && r.State != Draining {
		return View{}, refuse("runner %s is not paused or draining", r.Name)
	}
	members, lc, err := s.holdMembers(ctx, r)
	if err != nil {
		return View{}, err
	}
	var errs []string
	for _, k := range members {
		if _, err := lc.ControlListener(ctx, k.MachineID, "start", k.ServiceName, false, true); err != nil {
			errs = append(errs, k.Name+": "+err.Error())
			continue
		}
		_ = s.Store.SetRunnerState(ctx, k.ID, Idle, "")
	}
	if len(errs) > 0 {
		return View{}, refuse("%s", strings.Join(errs, "; "))
	}
	if IsPoolRunner(r) {
		_ = s.Store.SetRunnerState(ctx, r.ID, Idle, "")
	}
	s.audit(ctx, actor, ActionResumed, r.MachineID, r.ID, r.Name+": takes jobs again")
	return s.GetView(ctx, r.ID)
}

func (s *Service) hold(ctx context.Context, id, actor string, to State, reason, action string) (View, error) {
	r, err := s.find(ctx, id)
	if err != nil {
		return View{}, err
	}
	switch r.State {
	case Creating, Updating, Removing, Failed:
		return View{}, refuse("runner %s is %s and cannot be held now", r.Name, r.State)
	case to:
		return View{}, refuse("runner %s is already %s", r.Name, to)
	case Draining:
		return View{}, refuse("runner %s is draining; resume it first", r.Name)
	}
	members, lc, err := s.holdMembers(ctx, r)
	if err != nil {
		return View{}, err
	}
	// The state first: a runner that is held takes no new job even while its
	// job runs, and a stop that waits for the job is finished by EnforceHolds.
	for _, k := range append([]Record{r}, members...) {
		if err := s.Store.SetRunnerState(ctx, k.ID, to, reason); err != nil {
			return View{}, err
		}
	}
	var errs []string
	for _, k := range members {
		if err := stopListener(ctx, lc, k); err != nil {
			errs = append(errs, k.Name+": "+err.Error())
		}
	}
	s.audit(ctx, actor, action, r.MachineID, r.ID, r.Name+": "+strings.ToLower(reason[:1])+reason[1:])
	if len(errs) > 0 {
		return View{}, refuse("%s is %s, but its listener could not be stopped yet: %s", r.Name, to, strings.Join(errs, "; "))
	}
	return s.GetView(ctx, r.ID)
}

// holdMembers returns the records whose listener is controlled (a pool runner
// has one per hidden registration) and the agent's controller. Only a
// persistent runner CRSP made has a listener of its own.
func (s *Service) holdMembers(ctx context.Context, r Record) ([]Record, ListenerController, error) {
	if !r.Managed {
		return nil, nil, refuse("runner %s was not made by CRSP; crsp does not hold it", r.Name)
	}
	if r.Kind != "persistent" {
		return nil, nil, refuse("runner %s is made for one job; a container ends with its job", r.Name)
	}
	lc, ok := s.Agent.(ListenerController)
	if !ok || s.Agent == nil {
		return nil, nil, refuse("this machine cannot stop the listener of runner %s from here", r.Name)
	}
	ms, err := s.members(ctx, r)
	if err != nil {
		return nil, nil, err
	}
	var out []Record
	for _, k := range ms {
		if IsPoolRunner(k) || k.ServiceName == "" || isContainerRef(k.ServiceName) {
			continue
		}
		out = append(out, k)
	}
	if len(out) == 0 {
		return nil, nil, refuse("runner %s has no service of its own; a container runner is kept by the pool", r.Name)
	}
	return out, lc, nil
}

// stopListener stops one listener unless a job runs: a stop the job blocks is
// not a failure, EnforceHolds repeats it.
func stopListener(ctx context.Context, lc ListenerController, k Record) error {
	st, err := lc.ControlListener(ctx, k.MachineID, "status", k.ServiceName, false, false)
	if err != nil {
		return err
	}
	if st == "offline" {
		return nil
	}
	if st == "busy" {
		return nil // the job finishes first; EnforceHolds stops it after
	}
	_, err = lc.ControlListener(ctx, k.MachineID, "stop", k.ServiceName, false, false)
	if err != nil && strings.Contains(err.Error(), "a job is assigned") {
		return nil
	}
	return err
}

// EnforceHolds stops the listener of every paused or draining runner whose
// job has ended, so a pause or drain asked during a job takes hold when the
// job is done. It never cuts a job: a busy listener is left alone.
func (s *Service) EnforceHolds(ctx context.Context) error {
	recs, err := s.Store.ListRunners(ctx, Filter{})
	if err != nil {
		return err
	}
	lc, ok := s.Agent.(ListenerController)
	if !ok || s.Agent == nil {
		return nil
	}
	var errs []error
	for _, k := range recs {
		if (k.State != Paused && k.State != Draining) || k.ServiceName == "" || isContainerRef(k.ServiceName) || IsPoolRunner(k) {
			continue
		}
		if err := stopListener(ctx, lc, k); err != nil {
			errs = append(errs, errors.New(k.Name+": "+err.Error()))
		}
	}
	return errors.Join(errs...)
}
