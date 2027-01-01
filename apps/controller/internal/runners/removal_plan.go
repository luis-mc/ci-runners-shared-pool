package runners

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"
)

// A runner removal is one job with a fixed plan decided at start (CRSP810): the
// list of steps, each with a state and a reason, so the console can draw it as
// a wizard. Step k of n has an n that never shrinks while the job runs. Every
// step is idempotent (a service or registration that is already gone is done),
// no step is ever undone, and a removal that cannot finish ends as failed with
// the step and its reason. A retry resumes the same plan.

// RemovalState is where a whole removal stands.
type RemovalState string

// States of a removal.
const (
	RemovalRunning  RemovalState = "running"
	RemovalStopping RemovalState = "stopping" // Stop after the current step was asked
	RemovalStopped  RemovalState = "stopped"  // the owner stopped it between two steps
	RemovalFailed   RemovalState = "failed"
	RemovalDone     RemovalState = "done"
)

// RemovalStepState is where one step stands.
type RemovalStepState string

// States of a step.
const (
	StepWaiting RemovalStepState = "waiting"
	StepRunning RemovalStepState = "running"
	StepDone    RemovalStepState = "done"
	StepFailed  RemovalStepState = "failed"
	StepSkipped RemovalStepState = "skipped"
)

// RemovalStepKind is what a step does.
type RemovalStepKind string

// Kinds of step, in the order each target runs them.
const (
	StepWait       RemovalStepKind = "wait"       // wait for the job on GitHub, bounded
	StepUnregister RemovalStepKind = "unregister" // take the registration off GitHub
	StepStop       RemovalStepKind = "stop"       // stop the service
	StepFiles      RemovalStepKind = "files"      // delete the service, account and folder
	StepRecord     RemovalStepKind = "record"     // delete the runner record
)

// RemovalStep is one step of a removal plan.
type RemovalStep struct {
	ID       string
	Kind     RemovalStepKind
	TargetID string
	// Target is the name of the registration or runner the step works on.
	Target     string
	State      RemovalStepState
	Reason     string
	StartedAt  time.Time
	FinishedAt time.Time
}

// RemovalPlan is the whole removal of one runner: its steps are fixed when it
// starts. It stays readable for RemovalKeep after the record is gone.
type RemovalPlan struct {
	RunnerID   string
	RunnerName string
	MachineID  string
	State      RemovalState
	// Reason is the one sentence of a failed or stopped removal: the step and why.
	Reason string
	Steps  []RemovalStep
	// Current is the 1-based number of the step that runs, or that failed; 0 when none.
	Current int
	// Total is the number of steps; it does not shrink while the removal runs.
	Total int
	// RecordGone is true once the runner record is deleted.
	RecordGone bool
	// Attempt counts the starts of this plan; a retry resumes it.
	Attempt    int
	StartedAt  time.Time
	UpdatedAt  time.Time
	FinishedAt time.Time
}

// CanStop is true while the removal runs: it can be stopped after the current step.
func (p RemovalPlan) CanStop() bool { return p.State == RemovalRunning }

// CanRetry is true when a failed or stopped removal can be started again.
func (p RemovalPlan) CanRetry() bool { return p.State == RemovalFailed || p.State == RemovalStopped }

// RemovalKeep is how long a finished plan stays readable after the record is gone.
const RemovalKeep = 10 * time.Minute

const neverRanReason = "it never ran a job"

const (
	poolWedgedMarker = "Docker is stuck"
	// stuckWords is said in place of "a job may still run on it" when the pool container is stuck.
	stuckWords = poolWedgedMarker + ": restart Docker Desktop"
)

type removalEntry struct {
	plan RemovalPlan
	gen  int
	stop bool
}

// removalBook holds the plans in memory. The zero value is ready.
type removalBook struct {
	mu    sync.Mutex
	plans map[string]*removalEntry
}

func clonePlan(p RemovalPlan) RemovalPlan {
	p.Steps = append([]RemovalStep(nil), p.Steps...)
	return p
}

// RemovalPlanOf returns the removal plan of a runner: the live one, or the one
// of a runner that is gone, for RemovalKeep. ErrNotFound when there is none.
func (s *Service) RemovalPlanOf(_ context.Context, id string) (RemovalPlan, error) {
	b := &s.rm
	b.mu.Lock()
	defer b.mu.Unlock()
	b.prune(s.now())
	e := b.plans[id]
	if e == nil {
		return RemovalPlan{}, ErrNotFound
	}
	return clonePlan(e.plan), nil
}

func (b *removalBook) prune(now time.Time) {
	for id, e := range b.plans {
		if e.plan.RecordGone && !e.plan.FinishedAt.IsZero() && now.Sub(e.plan.FinishedAt) > RemovalKeep {
			delete(b.plans, id)
		}
	}
}

// StopRemoval asks a running removal to stop after the step it is on (Stop after
// the current step). Nothing done is undone; a retry resumes the plan.
func (s *Service) StopRemoval(ctx context.Context, id, actor string) (RemovalPlan, error) {
	b := &s.rm
	b.mu.Lock()
	e := b.plans[id]
	if e == nil {
		b.mu.Unlock()
		return RemovalPlan{}, ErrNotFound
	}
	if e.plan.State != RemovalRunning {
		p := clonePlan(e.plan)
		b.mu.Unlock()
		return p, refuse("the removal of %s is %s; there is nothing to stop", e.plan.RunnerName, e.plan.State)
	}
	e.stop = true
	e.plan.State = RemovalStopping
	e.plan.UpdatedAt = s.now()
	p := clonePlan(e.plan)
	b.mu.Unlock()
	s.audit(ctx, actor, "runner.remove_stop_asked", p.MachineID, id, p.RunnerName)
	return p, nil
}

// planTarget is one record a removal takes away.
type planTarget struct {
	rec Record
	// registration is true for the hidden registration of a pool runner.
	registration bool
}

func stepsFor(t planTarget, neverRan bool) []RemovalStep {
	mk := func(k RemovalStepKind) RemovalStep {
		return RemovalStep{ID: t.rec.ID + ":" + string(k), Kind: k, TargetID: t.rec.ID, Target: t.rec.Name, State: StepWaiting}
	}
	if IsPoolRunner(t.rec) {
		// A pool runner has no registration, service or folder of its own: its
		// registrations are the targets before it.
		return []RemovalStep{mk(StepRecord)}
	}
	out := []RemovalStep{mk(StepWait), mk(StepUnregister), mk(StepStop), mk(StepFiles), mk(StepRecord)}
	if neverRan {
		out[0].State, out[0].Reason = StepSkipped, neverRanReason
	}
	return out
}

// beginPlan makes the plan of a removal, or resumes the one that is there: the
// steps already done stay done; running, failed, stopped and skipped steps wait
// again. A target the old plan did not know (a registration made after it) is
// added at its end. It returns the entry and its new generation; an older run
// that still writes is ignored.
func (s *Service) beginPlan(r Record, targets []planTarget, neverRan bool) (*removalEntry, int) {
	b := &s.rm
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.plans == nil {
		b.plans = map[string]*removalEntry{}
	}
	now := s.now()
	e := b.plans[r.ID]
	if e == nil || e.plan.RecordGone || e.plan.State == RemovalDone {
		e = &removalEntry{plan: RemovalPlan{RunnerID: r.ID, RunnerName: r.Name, MachineID: r.MachineID, StartedAt: now}}
		for _, t := range targets {
			e.plan.Steps = append(e.plan.Steps, stepsFor(t, neverRan && t.rec.ID == r.ID)...)
		}
		b.plans[r.ID] = e
	} else {
		known := map[string]bool{}
		for i := range e.plan.Steps {
			st := &e.plan.Steps[i]
			known[st.TargetID] = true
			if st.State != StepDone && (st.State != StepSkipped || st.Reason != neverRanReason) {
				st.State, st.Reason = StepWaiting, ""
				st.StartedAt, st.FinishedAt = time.Time{}, time.Time{}
			}
		}
		for _, t := range targets {
			if !known[t.rec.ID] {
				e.plan.Steps = append(e.plan.Steps, stepsFor(t, false)...)
			}
		}
		// A wait that came before an unregister that is not done is asked again:
		// the idle check must be right before the act, not older.
		for i := range e.plan.Steps {
			st := &e.plan.Steps[i]
			if st.Kind != StepWait || st.State != StepDone {
				continue
			}
			for _, o := range e.plan.Steps {
				if o.TargetID == st.TargetID && o.Kind == StepUnregister && o.State != StepDone {
					st.State, st.Reason = StepWaiting, ""
				}
			}
		}
	}
	e.gen++
	e.stop = false
	if e.plan.State != RemovalRunning || e.plan.Attempt == 0 {
		e.plan.Attempt++
	}
	e.plan.State, e.plan.Reason, e.plan.Current = RemovalRunning, "", 0
	e.plan.Total = len(e.plan.Steps)
	e.plan.FinishedAt = time.Time{}
	e.plan.UpdatedAt = now
	return e, e.gen
}

// edit changes the plan if gen is still the newest run.
func (s *Service) edit(e *removalEntry, gen int, f func(p *RemovalPlan)) bool {
	b := &s.rm
	b.mu.Lock()
	defer b.mu.Unlock()
	if e.gen != gen {
		return false
	}
	f(&e.plan)
	e.plan.UpdatedAt = s.now()
	return true
}

func (s *Service) stopAskedFor(e *removalEntry, gen int) bool {
	b := &s.rm
	b.mu.Lock()
	defer b.mu.Unlock()
	return e.gen == gen && e.stop
}

// remover runs one plan.
type remover struct {
	s      *Service
	e      *removalEntry
	gen    int
	actor  string
	parent Record
	prev   State
	pool   bool
	// neverRan is true for a failed runner: it never started, so it has no job to wait for.
	neverRan bool
	// unreachable names, by machine, why the agent of that machine is not asked again in this run.
	unreachable map[string]string
	// changed counts what was done to each target; one that is zero is left as it was.
	changed map[string]bool
	errs    []error
	n       int
	failed  string // "step k (kind target): reason" of the first failure
}

func (x *remover) idx(tid string, k RemovalStepKind) int {
	for i, st := range x.e.plan.Steps {
		if st.TargetID == tid && st.Kind == k {
			return i
		}
	}
	return -1
}

func (x *remover) state(i int) RemovalStepState {
	x.s.rm.mu.Lock()
	defer x.s.rm.mu.Unlock()
	return x.e.plan.Steps[i].State
}

func (x *remover) mark(i int, to RemovalStepState, reason string) {
	now := x.s.now()
	x.s.edit(x.e, x.gen, func(p *RemovalPlan) {
		st := &p.Steps[i]
		st.State, st.Reason = to, reason
		switch to {
		case StepRunning:
			st.StartedAt = now
			p.Current = i + 1
		case StepDone, StepFailed, StepSkipped:
			st.FinishedAt = now
		}
	})
}

// run does one step: done at once when it already is, skipped by an earlier
// failure of its target, otherwise run and recorded. It returns the step's
// error; a step that fails never stops the other targets.
func (x *remover) run(ctx context.Context, tid string, k RemovalStepKind, f func(context.Context) (string, error)) error {
	i := x.idx(tid, k)
	if i < 0 || x.state(i) == StepDone || x.state(i) == StepSkipped {
		return nil
	}
	x.mark(i, StepRunning, "")
	reason, err := f(ctx)
	if err != nil {
		x.mark(i, StepFailed, err.Error())
		if x.failed == "" {
			st := x.snapshot(i)
			x.failed = fmt.Sprintf("step %d of %d (%s %s): %s", i+1, x.n, st.Kind, st.Target, err.Error())
		}
		return err
	}
	x.mark(i, StepDone, reason)
	return nil
}

func (x *remover) snapshot(i int) RemovalStep {
	x.s.rm.mu.Lock()
	defer x.s.rm.mu.Unlock()
	return x.e.plan.Steps[i]
}

// skipRest marks the steps of a target after step from as skipped.
func (x *remover) skipRest(tid string, from RemovalStepKind, why string) {
	skipping := from == ""
	for _, k := range []RemovalStepKind{StepWait, StepUnregister, StepStop, StepFiles, StepRecord} {
		if k == from {
			skipping = true
			continue
		}
		if !skipping {
			continue
		}
		if i := x.idx(tid, k); i >= 0 && x.state(i) == StepWaiting {
			x.mark(i, StepSkipped, why)
		}
	}
}

var removalOrder = []RemovalStepKind{StepWait, StepUnregister, StepStop, StepFiles, StepRecord}

// executeRemoval runs the plan to its end and writes the outcome on the runner.
func (s *Service) executeRemoval(ctx context.Context, e *removalEntry, gen int, r Record, prev State, actor string, current func() bool) error {
	x := &remover{s: s, e: e, gen: gen, actor: actor, parent: r, prev: prev, pool: IsPoolRunner(r),
		neverRan: prev == Failed && !IsPoolRunner(r), unreachable: map[string]string{}, changed: map[string]bool{}}
	x.n = len(x.snapshotAll())
	// Registrations first, the runner itself last.
	var order []string
	for _, id := range x.targetIDs() {
		if id != r.ID {
			order = append(order, id)
		}
	}
	order = append(order, r.ID)
	stopped := false
	for _, tid := range order {
		if ctx.Err() != nil {
			break
		}
		if s.stopAskedFor(e, gen) {
			stopped = true
			break
		}
		if tid == r.ID && len(x.errs) > 0 {
			x.skipRest(tid, "", "a registration did not finish")
			break
		}
		x.target(ctx, tid)
	}
	if ctx.Err() != nil && !current() {
		return ctx.Err() // a newer Remove took over and owns the row
	}
	return x.finish(ctx, stopped, current)
}

// target runs the steps of one registration or runner.
func (x *remover) target(ctx context.Context, tid string) {
	s := x.s
	rec, err := s.Store.GetRunner(ctx, tid)
	if errors.Is(err, ErrNotFound) {
		for _, k := range removalOrder {
			if i := x.idx(tid, k); i >= 0 && x.state(i) != StepDone {
				x.mark(i, StepDone, "already gone")
			}
		}
		return
	}
	if err != nil {
		x.fail(tid, StepWait, err)
		return
	}
	registration := rec.ID != x.parent.ID
	if s.Pauser != nil && s.isPaused(rec.ID) { // a paused service must run to deregister
		_ = s.step(ctx, "the service of "+rec.Name, func(ctx context.Context) error {
			return s.Pauser.ResumeService(ctx, rec.MachineID, rec.ServiceName)
		})
		s.setPaused(rec.ID, false)
	}
	// The wait and the unregister are one act: the idle check runs right before
	// the unregister, so a job that starts in between is never cut (runners R6.4).
	waited := false
	if i := x.idx(tid, StepWait); i >= 0 && x.state(i) != StepWaiting {
		waited = true
	}
	unreg := func(ctx context.Context) error {
		if err := x.run(ctx, tid, StepUnregister, func(ctx context.Context) (string, error) { return x.unregister(ctx, rec) }); err != nil {
			return err
		}
		return nil
	}
	if waited {
		if err := unreg(ctx); err != nil {
			x.fail(tid, StepUnregister, err)
			return
		}
	} else {
		var actErr error
		acted := false
		werr := x.run(ctx, tid, StepWait, func(ctx context.Context) (string, error) {
			d := s.drainFor(rec)
			d.ErrorTimeout = s.errorTimeout()
			derr := d.Act(ctx, func(ctx context.Context) error {
				acted = true
				i := x.idx(tid, StepWait)
				x.mark(i, StepDone, "no job runs on it")
				actErr = unreg(ctx)
				return actErr
			})
			if acted {
				return "no job runs on it", nil // the wait is done; the unregister has its own state
			}
			return "", derr
		})
		switch {
		case werr != nil:
			x.fail(tid, StepWait, werr)
			return
		case actErr != nil:
			x.fail(tid, StepUnregister, actErr)
			return
		}
	}
	steps := []struct {
		k RemovalStepKind
		f func(context.Context) (string, error)
	}{
		{StepStop, func(ctx context.Context) (string, error) { return x.stop(ctx, rec) }},
		{StepFiles, func(ctx context.Context) (string, error) { return x.files(ctx, rec) }},
		{StepRecord, func(ctx context.Context) (string, error) { return x.record(ctx, rec, registration) }},
	}
	for _, st := range steps {
		if s.stopAskedFor(x.e, x.gen) {
			return
		}
		if err := x.run(ctx, tid, st.k, st.f); err != nil {
			x.fail(tid, st.k, err)
			return
		}
	}
}

// fail records that a target did not finish and skips its later steps.
func (x *remover) fail(tid string, at RemovalStepKind, err error) {
	x.errs = append(x.errs, err)
	x.skipRest(tid, at, "an earlier step of "+x.nameOf(tid)+" failed")
	// Rest of the target waits for a retry; its failed step keeps the reason.
}

func (x *remover) nameOf(tid string) string {
	for _, st := range x.e.plan.Steps {
		if st.TargetID == tid {
			return st.Target
		}
	}
	return tid
}

// unregister takes the registration off GitHub: the agent first (it deregisters
// with the remove token and ends the listener), then the controller's own
// installation token for what GitHub still lists. An agent that does not answer
// does not hold the removal: the registration is deleted on GitHub and the
// machine side fails with its reason (Docker stuck or not answering).
func (x *remover) unregister(ctx context.Context, r Record) (string, error) {
	s := x.s
	t, err := s.Resolver.Resolve(ctx, r.Scope)
	if err != nil {
		return "", fmt.Errorf("resolve scope: %w", err)
	}
	note := "the registration is gone from GitHub"
	if !x.neverRanTarget(r) {
		if why := x.unreachable[r.MachineID]; why != "" {
			note = why + "; the registration was deleted on GitHub with the controller's own access"
		} else {
			token, err := s.GitHub.CreateRemoveToken(ctx, t.InstallationID, t.Scope)
			if err != nil {
				return "", fmt.Errorf("remove token: %w", err)
			}
			aerr := s.step(ctx, "the container engine or agent of "+r.Name, func(ctx context.Context) error {
				return s.Agent.RemoveRunner(ctx, r.MachineID, RemoveRequest{RunnerID: r.ID, ServiceName: r.ServiceName, RemoveToken: token, KeepFiles: true})
			})
			switch {
			case aerr == nil, isGoneText(errText(aerr)):
				// done, or the machine side is already gone
			case isUnansweredText(aerr.Error()):
				why := unansweredWhy(r, aerr)
				x.unreachable[r.MachineID] = why
				note = why + "; the registration was deleted on GitHub with the controller's own access"
			default:
				return "", fmt.Errorf("removal failed, the runner is left as it was: %w", aerr)
			}
		}
	}
	if err := s.deleteLeftRegistration(ctx, t, r); err != nil {
		return "", err
	}
	x.changed[r.ID] = true
	return note, nil
}

func (x *remover) neverRanTarget(r Record) bool { return x.neverRan && r.ID == x.parent.ID }

func (x *remover) agentReady(r Record) error {
	if why := x.unreachable[r.MachineID]; why != "" {
		return errors.New(why)
	}
	return nil
}

// stop stops the service of the registration. A service that is gone is done.
func (x *remover) stop(ctx context.Context, r Record) (string, error) {
	if r.ServiceName == "" {
		return "it has no service", nil
	}
	if x.neverRanTarget(r) {
		return "it never started", nil
	}
	if err := x.agentReady(r); err != nil {
		return "", err
	}
	err := x.s.stepFor(ctx, r, "the agent of "+r.Name, func(ctx context.Context) error {
		return x.s.Agent.StopService(ctx, r.MachineID, r.ServiceName)
	})
	if err != nil {
		switch {
		case isGoneText(err.Error()) || strings.Contains(strings.ToLower(err.Error()), "not running"):
			return "the service is already gone", nil
		case isUnansweredText(err.Error()):
			why := unansweredWhy(r, err)
			x.unreachable[r.MachineID] = why
			return "", errors.New(why)
		}
		return "", fmt.Errorf("stop %s: %w", r.ServiceName, err)
	}
	x.changed[r.ID] = true
	return "", nil
}

// files deletes the service entry, the account and the folder.
func (x *remover) files(ctx context.Context, r Record) (string, error) {
	s := x.s
	service := r.ServiceName
	if service == "" && s.Services != nil {
		if found, err := s.Services(ctx, r.MachineID); err == nil {
			for _, f := range found {
				if f.Name == r.Name {
					service = f.ServiceName
				}
			}
		}
	}
	if service == "" {
		return "it has no service or folder", nil
	}
	if err := x.agentReady(r); err != nil {
		return "", err
	}
	err := s.stepFor(ctx, r, "the agent of "+r.Name, func(ctx context.Context) error {
		return s.Agent.CleanUp(ctx, r.MachineID, service)
	})
	if err != nil {
		switch {
		case isGoneText(err.Error()):
			return "the service and folder are already gone", nil
		case isUnansweredText(err.Error()):
			why := unansweredWhy(r, err)
			x.unreachable[r.MachineID] = why
			return "", errors.New(why)
		}
		return "", fmt.Errorf("clean up the service %s: %w", service, err)
	}
	x.changed[r.ID] = true
	return "", nil
}

// record deletes the runner record.
func (x *remover) record(ctx context.Context, r Record, registration bool) (string, error) {
	if err := x.s.Store.DeleteRunner(ctx, r.ID); err != nil && !errors.Is(err, ErrNotFound) {
		return "", err
	}
	x.changed[r.ID] = true
	switch {
	case registration:
		x.s.audit(ctx, x.actor, "runner.pool_registration_removed", r.MachineID, r.ID, r.Name)
		x.s.removeNote(ctx, x.actor, x.parent, "registration "+r.Name+" deleted from GitHub and its container side taken away")
	case r.ID == x.parent.ID && x.pool:
		x.s.removeNote(ctx, x.actor, x.parent, "the runner row is removed")
		x.s.audit(ctx, x.actor, "runner.pool_remove", r.MachineID, r.ID, r.Name)
	default:
		x.s.audit(ctx, x.actor, "runner.remove", r.MachineID, r.ID, r.Name)
	}
	return "", nil
}

// finish writes the outcome: done, stopped or failed.
func (x *remover) finish(ctx context.Context, stopped bool, current func() bool) error {
	s := x.s
	now := s.now()
	left := 0
	for _, st := range x.snapshotAll() {
		if st.State != StepDone && (st.State != StepSkipped || st.Reason != neverRanReason) {
			left++
		}
	}
	if len(x.errs) == 0 && !stopped && left == 0 {
		s.edit(x.e, x.gen, func(p *RemovalPlan) {
			p.State, p.Reason, p.Current, p.RecordGone, p.FinishedAt = RemovalDone, "", 0, true, now
		})
		return nil
	}
	if !current() {
		return joinUnique(x.errs)
	}
	reason := x.failed
	state := RemovalFailed
	if len(x.errs) == 0 && stopped {
		state = RemovalStopped
		reason = "stopped after the step you asked for; Retry finishes the removal"
	}
	if reason == "" {
		reason = "the removal did not finish"
	}
	s.edit(x.e, x.gen, func(p *RemovalPlan) { p.State, p.Reason, p.FinishedAt = state, reason, now })
	s.removeNote(ctx, x.actor, x.parent, "the removal "+string(state)+": "+reason)
	text := plainRemoveErrors(x.errs)
	if text == "" {
		text = reason
	}
	// Each target that did nothing is put back as it was; one that lost a step stays failed, with the reason.
	x.settleRows(ctx, text, reason)
	if len(x.errs) == 0 {
		return errors.New(reason)
	}
	err := joinUnique(x.errs)
	if !x.anyChanged() {
		return err
	}
	return fmt.Errorf("removal failed, what was done stays and Retry finishes it: %w", err)
}

func (x *remover) snapshotAll() []RemovalStep {
	x.s.rm.mu.Lock()
	defer x.s.rm.mu.Unlock()
	return append([]RemovalStep(nil), x.e.plan.Steps...)
}

func (x *remover) anyChanged() bool {
	for _, c := range x.changed {
		if c {
			return true
		}
	}
	return false
}

// settleRows leaves each remaining row with a state that says the truth.
func (x *remover) settleRows(ctx context.Context, text, reason string) {
	s := x.s
	for _, tid := range x.targetIDs() {
		rec, err := s.Store.GetRunner(ctx, tid)
		if err != nil {
			continue
		}
		switch {
		case x.pool && tid == x.parent.ID:
			_ = s.Store.SetRunnerState(ctx, tid, Idle, RemoveFailedPrefix+text)
		case x.changed[tid]:
			_ = s.Store.SetRunnerState(ctx, tid, Failed, "removal stopped at a step, Retry finishes it: "+text)
		default:
			_ = s.Store.SetRunnerState(ctx, tid, restoreState(rec.State), text)
		}
	}
	_ = reason
}

func (x *remover) targetIDs() []string {
	var out []string
	seen := map[string]bool{}
	for _, st := range x.snapshotAll() {
		if !seen[st.TargetID] {
			seen[st.TargetID] = true
			out = append(out, st.TargetID)
		}
	}
	return out
}

// stateGoneMarker is what the pool container says when a registration's state
// folder (/state/NAME) is gone: nothing is left on the machine to deregister
// with, so the controller deletes it on GitHub with its own access (OPS126).
// An older agent says it with the shell's "can't cd to /state/NAME".
const stateGoneMarker = "runner state is gone"

// isGoneText says an error means the thing is already gone.
func isGoneText(s string) bool {
	l := strings.ToLower(s)
	for _, w := range []string{"cannot find any service", "no such service", "no such container", "no such runner", "does not exist", "already gone", "not installed", "service not found", "runner not found", stateGoneMarker, "can't cd to /state/"} {
		if strings.Contains(l, w) {
			return true
		}
	}
	return false
}

// isUnansweredText says the machine, or the container engine on it, gave no answer in time.
func isUnansweredText(s string) bool {
	return strings.Contains(s, "did not answer in") || strings.Contains(s, poolWedgedMarker) ||
		strings.Contains(s, "context deadline exceeded")
}

// unansweredWhy is the one reason of a machine that does not answer. A stuck
// pool container says so and names the one fix, in place of "a job may still
// run on it".
func unansweredWhy(r Record, err error) string {
	if strings.Contains(err.Error(), poolWedgedMarker) {
		return stuckWords + " (" + r.Name + " does not answer)"
	}
	return err.Error()
}

func errText(err error) string {
	if err == nil {
		return ""
	}
	return err.Error()
}

// joinUnique joins errors that say different things; the same message is said once.
func joinUnique(errs []error) error {
	seen := map[string]bool{}
	var out []error
	for _, e := range errs {
		if m := e.Error(); !seen[m] {
			seen[m] = true
			out = append(out, e)
		}
	}
	if len(out) == 1 {
		return out[0]
	}
	return errors.Join(out...)
}

// beingRemoved is true while a removal of the runner runs, failed or was
// stopped: nothing starts, restarts or offers Start for it (CRSP810).
func (s *Service) beingRemoved(id string) bool {
	b := &s.rm
	b.mu.Lock()
	defer b.mu.Unlock()
	e := b.plans[id]
	return e != nil && e.plan.State != RemovalDone
}

// InterruptedRemovalReason is the reason of a removal that no run drives any more.
const InterruptedRemovalReason = "the removal was interrupted before it finished; Retry finishes it"

// SettleStuckRemovals ends a removal that no run drives any more (the
// controller stopped in the middle of it, or the run never started): a runner
// in draining or removing that nothing works on for `after` is failed with one
// reason, and a plan that says running becomes failed. It never leaves an
// endless "removing" (CRSP810, runners R5.4). Run it in the reconcile loop.
func (s *Service) SettleStuckRemovals(ctx context.Context, after time.Duration, actor string) ([]string, error) {
	recs, err := s.Store.ListRunners(ctx, Filter{})
	if err != nil {
		return nil, err
	}
	now := s.now()
	s.slotMu.Lock()
	if s.stuckSeen == nil {
		s.stuckSeen = map[string]time.Time{}
	}
	var candidates []Record
	live := map[string]bool{}
	for _, r := range recs {
		if r.State != Draining && r.State != Removing {
			continue
		}
		if s.removals[r.ID] != nil || s.draining[r.ID] {
			continue
		}
		live[r.ID] = true
		first, ok := s.stuckSeen[r.ID]
		if !ok {
			s.stuckSeen[r.ID] = now
			continue
		}
		if now.Sub(first) >= after {
			candidates = append(candidates, r)
		}
	}
	for id := range s.stuckSeen {
		if !live[id] {
			delete(s.stuckSeen, id)
		}
	}
	s.slotMu.Unlock()
	var settled []string
	for _, r := range candidates {
		if IsPoolRunner(r) {
			_ = s.Store.SetRunnerState(ctx, r.ID, Idle, RemoveFailedPrefix+InterruptedRemovalReason)
		} else if err := s.Store.SetRunnerState(ctx, r.ID, Failed, InterruptedRemovalReason); err != nil {
			continue
		}
		s.failPlanIfRunning(r.ID, InterruptedRemovalReason)
		s.audit(ctx, actor, "runner.removal_settled", r.MachineID, r.ID, r.Name+": "+InterruptedRemovalReason)
		settled = append(settled, r.Name)
	}
	return settled, nil
}

func (s *Service) failPlanIfRunning(id, reason string) {
	b := &s.rm
	b.mu.Lock()
	defer b.mu.Unlock()
	e := b.plans[id]
	if e == nil || (e.plan.State != RemovalRunning && e.plan.State != RemovalStopping) {
		return
	}
	e.gen++
	e.plan.State, e.plan.Reason, e.plan.FinishedAt = RemovalFailed, reason, s.now()
	for i := range e.plan.Steps {
		if e.plan.Steps[i].State == StepRunning {
			e.plan.Steps[i].State, e.plan.Steps[i].Reason = StepFailed, reason
		}
	}
}
