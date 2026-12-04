package fixes

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/leftovers"
)

// Backend does the work of each action. Every method gets only ids the engine
// took from a finding of the latest check; none takes free text. A backend
// whose machine cannot do an action returns ErrNotSupported and the engine
// says so with the manual fallback.
type Backend interface {
	// Supports says whether the action can be done at all, so a finding without a way gets no button.
	Supports(action string) bool
	Resume(ctx context.Context, actor, machineID string) error
	RestartAgent(ctx context.Context, actor, machineID string) error
	ReconnectViaPeer(ctx context.Context, actor, machineID string) error
	StartEngine(ctx context.Context, actor, machineID string) error
	CleanDisk(ctx context.Context, actor, machineID string) error
	RerunJob(ctx context.Context, actor, jobID string) error
	RemoveLeftovers(ctx context.Context, actor, machineID string, refs []leftovers.Ref) ([]leftovers.Result, error)
	RemoveGitHubRunner(ctx context.Context, actor string, args doctor.ActionArgs) error
	RemoveRunnerRecord(ctx context.Context, actor, runnerID string) error
}

// Findings is the doctor as the fix engine uses it.
type Findings interface {
	// Latest returns the latest finding of a check and subject.
	Latest(ctx context.Context, check, subjectID string) (doctor.Finding, bool, error)
	// Recheck runs the finding's check again for its subject and returns the new finding;
	// ok is false when the check no longer reports it (the problem is gone).
	Recheck(ctx context.Context, f doctor.Finding) (doctor.Finding, bool, error)
}

// State of a fix.
type State string

// States.
const (
	Queued  State = "queued"
	Running State = "running"
	Done    State = "done"
	Failed  State = "failed"
)

// Fix is one started fix, as GET /api/v1/doctor/fixes/{id} shows it.
type Fix struct {
	ID       string
	State    State
	Done     int
	Total    int
	Message  string
	Started  time.Time
	Finished time.Time
	// Manual says the message ends with "do it by hand"; the finding still carries the steps.
	Manual bool
}

// Request starts one fix.
type Request struct {
	FindingID string
	ActionID  string
	Confirm   bool
}

// Engine starts and tracks fixes.
type Engine struct {
	Findings Findings
	Backend  Backend
	Audit    audit.Recorder
	// Now is the clock; nil means time.Now.
	Now func() time.Time
	// Limit is how many fixes one actor may start per Window and how many one subject may take per Window;
	// zero means 30 and 5 per minute.
	PerActor, PerSubject int
	Window               time.Duration
	// Timeout is how long one fix may run; zero means 3 minutes.
	Timeout time.Duration

	mu    sync.Mutex
	fixes map[string]*Fix
	wg    sync.WaitGroup
	hits  map[string][]time.Time
}

func (e *Engine) now() time.Time {
	if e.Now != nil {
		return e.Now().UTC()
	}
	return time.Now().UTC()
}

func newID() string {
	var b [10]byte
	_, _ = rand.Read(b[:])
	return "fx_" + hex.EncodeToString(b[:])
}

// limited records one hit for key and says whether the key is over its budget.
func (e *Engine) limited(key string, max int) bool {
	win := e.Window
	if win <= 0 {
		win = time.Minute
	}
	now := e.now()
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.hits == nil {
		e.hits = map[string][]time.Time{}
	}
	keep := e.hits[key][:0:0]
	for _, t := range e.hits[key] {
		if now.Sub(t) < win {
			keep = append(keep, t)
		}
	}
	if len(keep) >= max {
		e.hits[key] = keep
		return true
	}
	e.hits[key] = append(keep, now)
	return false
}

func (e *Engine) limits() (int, int) {
	a, s := e.PerActor, e.PerSubject
	if a <= 0 {
		a = 30
	}
	if s <= 0 {
		s = 5
	}
	return a, s
}

// Start checks the request and starts the fix in the background. The caller
// has checked that the user is an admin (the API's auth layer does).
func (e *Engine) Start(ctx context.Context, actor audit.Actor, req Request) (Fix, error) {
	sp, ok := allowlist[req.ActionID]
	if !ok {
		return Fix{}, fmt.Errorf("%w: unknown action", ErrInvalid)
	}
	check, subjectID, ok := doctor.SplitFindingID(req.FindingID)
	if !ok {
		return Fix{}, fmt.Errorf("%w: finding id", ErrInvalid)
	}
	f, found, err := e.Findings.Latest(ctx, check, subjectID)
	if err != nil {
		return Fix{}, err
	}
	if !found || f.Severity == doctor.OK {
		return Fix{}, ErrNotLatest
	}
	// The finding must offer exactly this action; a registered check alone is not enough.
	if f.Action == nil || f.Action.ID != req.ActionID || !sp.coversCheck(f.Check) {
		return Fix{}, ErrNotAllowed
	}
	if sp.destructive && !req.Confirm {
		return Fix{}, needConfirm(req.ActionID, f.Subject.Name)
	}
	perActor, perSubject := e.limits()
	if e.limited("actor:"+actor.Login, perActor) || e.limited("subject:"+f.Subject.ID, perSubject) {
		return Fix{}, ErrRateLimited
	}
	fx := &Fix{ID: newID(), State: Queued, Total: 1, Message: fmt.Sprintf(sp.doing, f.Subject.Name), Started: e.now()}
	e.mu.Lock()
	if e.fixes == nil {
		e.fixes = map[string]*Fix{}
	}
	e.prune()
	e.fixes[fx.ID] = fx
	snap := *fx
	e.mu.Unlock()

	e.wg.Add(1)
	go func() {
		defer e.wg.Done()
		e.run(context.WithoutCancel(ctx), actor, fx, sp, f)
	}()
	return snap, nil
}

// Wait blocks until every started fix has ended (tests, shutdown).
func (e *Engine) Wait() { e.wg.Wait() }

// Get returns a fix as it is now.
func (e *Engine) Get(id string) (Fix, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	fx, ok := e.fixes[id]
	if !ok {
		return Fix{}, ErrFixNotFound
	}
	return *fx, nil
}

func (e *Engine) prune() {
	for id, fx := range e.fixes {
		if (fx.State == Done || fx.State == Failed) && e.now().Sub(fx.Finished) > time.Hour {
			delete(e.fixes, id)
		}
	}
}

func (e *Engine) update(fx *Fix, f func(*Fix)) {
	e.mu.Lock()
	f(fx)
	e.mu.Unlock()
}

func (e *Engine) run(ctx context.Context, actor audit.Actor, fx *Fix, sp spec, f doctor.Finding) {
	to := e.Timeout
	if to <= 0 {
		to = 3 * time.Minute
	}
	ctx, cancel := context.WithTimeout(ctx, to)
	defer cancel()
	e.update(fx, func(x *Fix) { x.State = Running })

	err := e.do(ctx, actor.Login, f)
	msg, state, manual := "", Done, false
	switch {
	case err == nil:
		msg = e.recheck(ctx, f)
		if msg != "" {
			state = Failed
		}
	case errors.Is(err, ErrNotSupported):
		state, manual = Failed, true
		msg = f.Subject.Name + " cannot do this from here. The steps by hand are under \"I'll do it myself\"."
	default:
		state = Failed
		msg = "It did not work: " + err.Error()
	}
	if state == Done {
		msg = "Done. " + f.Subject.Name + " is fine now."
	}
	result := audit.ResultDone
	if state == Failed {
		result = audit.ResultRefused
	}
	e.audit(ctx, actor, sp, f, result, msg)
	e.update(fx, func(x *Fix) {
		x.State, x.Message, x.Manual, x.Finished = state, msg, manual, e.now()
		if state == Done {
			x.Done = x.Total
		}
	})
}

// do calls the one backend method of the action.
func (e *Engine) do(ctx context.Context, actor string, f doctor.Finding) error {
	b, id := e.Backend, f.Subject.ID
	switch f.Action.ID {
	case ResumeMachine:
		return b.Resume(ctx, actor, id)
	case RestartAgent:
		return b.RestartAgent(ctx, actor, id)
	case ReconnectViaPeer:
		return b.ReconnectViaPeer(ctx, actor, id)
	case StartEngine:
		return b.StartEngine(ctx, actor, id)
	case CleanDisk:
		return b.CleanDisk(ctx, actor, id)
	case RerunJob:
		return b.RerunJob(ctx, actor, id)
	case RemoveRunnerLeftovers:
		refs := make([]leftovers.Ref, 0, len(f.Items))
		for _, it := range f.Items {
			refs = append(refs, leftovers.Ref{Kind: leftovers.Kind(it.Kind), Name: it.Name})
		}
		res, err := b.RemoveLeftovers(ctx, actor, id, refs)
		if err != nil {
			return err
		}
		for _, r := range res {
			if r.Outcome == "failed" || r.Outcome == "refused" {
				return fmt.Errorf("%s: %s", r.Name, r.Error)
			}
		}
		return nil
	case RemoveGitHubRunner:
		if f.Action.Args == nil {
			return ErrInvalid
		}
		return b.RemoveGitHubRunner(ctx, actor, *f.Action.Args)
	case RemoveRunnerRecord:
		if f.Action.Args == nil {
			return ErrInvalid
		}
		return b.RemoveRunnerRecord(ctx, actor, f.Action.Args.RunnerID)
	}
	return ErrNotAllowed
}

// recheck asks the doctor again about the subject. It returns "" when the
// finding is gone or ok, else the words saying why it is not.
func (e *Engine) recheck(ctx context.Context, f doctor.Finding) string {
	nf, still, err := e.Findings.Recheck(ctx, f)
	switch {
	case err != nil:
		return "It ran, but the check could not run again: " + err.Error()
	case !still || nf.Severity == doctor.OK || nf.Severity == doctor.Info:
		return ""
	}
	why := nf.Title
	if nf.Detail != "" {
		why += ". " + nf.Detail
	}
	return "It ran, but the check still finds a problem: " + why
}

func (e *Engine) audit(ctx context.Context, actor audit.Actor, sp spec, f doctor.Finding, result, note string) {
	if e.Audit == nil {
		return
	}
	target := audit.Target{Type: f.Subject.Kind, ID: f.Subject.ID}
	details := map[string]any{"finding_id": doctor.FindingID(f.Check, f.Subject.ID), "check": f.Check, "subject": f.Subject.Name, "note": note}
	var err error
	if result == audit.ResultRefused {
		err = e.Audit.RecordRefused(ctx, actor, sp.audit, target, details)
	} else {
		err = e.Audit.Record(ctx, actor, sp.audit, target, details)
	}
	_ = err // the fix is done either way; a lost audit row is the audit log's own alert
}
