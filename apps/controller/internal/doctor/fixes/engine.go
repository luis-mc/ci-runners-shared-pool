package fixes

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"log/slog"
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

// ContainerDNSBackend is the optional part of a Backend that makes the pool containers of a machine again
// with working DNS (CRSP719). It never stops a running job. A Backend without it cannot do fix_container_dns.
type ContainerDNSBackend interface {
	FixContainerDNS(ctx context.Context, actor, machineID string) error
}

// RunnerServicesBackend is the optional part of a Backend that starts crsp's own runner services again, the ones
// in an old Windows job (CRSP832). It never touches another program or a service with a job running. A Backend
// without it cannot do restart_runner_services.
type RunnerServicesBackend interface {
	RestartRunnerServices(ctx context.Context, actor, machineID string) error
}

// WebhookBackend is the optional part of a Backend that sends the test delivery of the github.webhook
// finding. A Backend without it cannot do send_test_webhook (ErrNotSupported).
type WebhookBackend interface {
	// SendTestWebhook sends a signed test delivery to the webhook address the controller keeps and
	// answers why it did not arrive (the words are for people).
	SendTestWebhook(ctx context.Context, actor string) error
}

// Findings is the doctor as the fix engine uses it.
type Findings interface {
	// Latest returns the latest finding of a check, subject kind and subject; ErrStale when the latest run that covered the check did not report it.
	Latest(ctx context.Context, check, kind, subjectID string) (doctor.Finding, bool, error)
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
	// Timeout raises how long one fix may run above the per-action least (clean disk 30 minutes,
	// reconnect 12, others 3: never less than the agent's own wait).
	Timeout time.Duration
	// ActionTimeout replaces the per-action least; tests only.
	ActionTimeout func(action string) time.Duration

	mu    sync.Mutex
	fixes map[string]*Fix
	wg    sync.WaitGroup
	hits  map[string][]time.Time
	// running holds the subject ids that have a fix in flight: one fix per machine at a time (CRSP619).
	// A hold ends when its fix ends, or when its time is over (CRSP909): a fix that hangs never locks the machine.
	running map[string]Hold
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

// auditTimeout bounds the audit write of a fix.
const auditTimeout = 10 * time.Second

// maxFindingAge is how old a finding may be and still get a fix.
const maxFindingAge = time.Hour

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
	var f doctor.Finding
	var found bool
	for _, kind := range sp.kinds {
		var err error
		if f, found, err = e.Findings.Latest(ctx, check, kind, subjectID); err != nil {
			if sp.refresh && errors.Is(err, ErrStale) {
				return e.refreshed(ctx, actor, req, sp)
			}
			return Fix{}, err
		}
		if found {
			break
		}
	}
	if !found || f.Severity == doctor.OK {
		return Fix{}, ErrNotLatest
	}
	if e.now().Sub(f.CheckedAt) > maxFindingAge {
		if sp.refresh {
			return e.refreshed(ctx, actor, req, sp)
		}
		return Fix{}, ErrStale
	}
	return e.begin(ctx, actor, req, sp, f)
}

// begin checks the finding offers the action, claims the subject and starts the fix.
func (e *Engine) begin(ctx context.Context, actor audit.Actor, req Request, sp spec, f doctor.Finding) (Fix, error) {
	// The finding must offer exactly this action; a registered check alone is not enough.
	if f.Action == nil || f.Action.ID != req.ActionID || !sp.coversCheck(f.Check) {
		return Fix{}, ErrNotAllowed
	}
	if sp.destructive && !req.Confirm {
		return Fix{}, needConfirm(req.ActionID, f.Subject.Name)
	}
	// One running fix per subject: checked before the rate limit so a refused start costs no budget.
	fixID := newID()
	if h, ok := e.claim(f.Subject.ID, fixID, req.ActionID, e.timeoutOf(req.ActionID)+holdSlack); !ok {
		return Fix{}, &BusyError{Machine: f.Subject.Name, Hold: h, Now: e.now()}
	}
	started := false
	defer func() {
		if !started {
			e.release(f.Subject.ID, fixID)
		}
	}()
	perActor, perSubject := e.limits()
	if e.limited("actor:"+actor.Login, perActor) || e.limited("subject:"+f.Subject.ID, perSubject) {
		return Fix{}, ErrRateLimited
	}
	fx := &Fix{ID: fixID, State: Queued, Total: 1, Message: fmt.Sprintf(sp.doing, f.Subject.Name), Started: e.now()}
	e.mu.Lock()
	if e.fixes == nil {
		e.fixes = map[string]*Fix{}
	}
	e.prune()
	e.fixes[fx.ID] = fx
	snap := *fx
	e.mu.Unlock()

	started = true
	e.wg.Add(1)
	go func() {
		defer e.wg.Done()
		defer e.release(f.Subject.ID, fixID)
		e.run(context.WithoutCancel(ctx), actor, fx, sp, f)
	}()
	return snap, nil
}

// refreshed is Start for an action that reads the machine again when its finding is old (CRSP838): the check
// runs once for that subject, and the fix goes on with what it finds now. A finding the check no longer
// reports needs no fix (ErrNotLatest). A second old answer is refused as old.
func (e *Engine) refreshed(ctx context.Context, actor audit.Actor, req Request, sp spec) (Fix, error) {
	check, subjectID, _ := doctor.SplitFindingID(req.FindingID)
	var old doctor.Finding
	for _, kind := range sp.kinds {
		old = doctor.Finding{Check: check, Subject: doctor.Subject{Kind: kind, ID: subjectID}}
		nf, still, err := e.Findings.Recheck(ctx, old)
		if err != nil {
			return Fix{}, err
		}
		if !still || nf.Severity == doctor.OK || nf.Severity == doctor.Info {
			continue
		}
		if e.now().Sub(nf.CheckedAt) > maxFindingAge {
			return Fix{}, ErrStale
		}
		if nf.Action == nil || nf.Action.ID != req.ActionID || !sp.coversCheck(nf.Check) {
			return Fix{}, ErrNotAllowed
		}
		return e.begin(ctx, actor, req, sp, nf)
	}
	return Fix{}, ErrNotLatest
}

// Hold is the fix that holds a subject: which action, since when, and until when it may hold it.
type Hold struct {
	Token  string
	Action string
	Since  time.Time
	Until  time.Time
}

// holdSlack is how long a hold outlives the fix's own time limit before another fix may take it over.
const holdSlack = time.Minute

// claim holds the subject for the fix `token`. It fails, and says who holds the subject, while another fix holds it
// inside its time. A hold past its time is stale (the fix hung or its goroutine never came back) and is taken over.
func (e *Engine) claim(id, token, action string, limit time.Duration) (Hold, bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	now := e.now()
	if h, held := e.running[id]; held && now.Before(h.Until) {
		return h, false
	}
	if e.running == nil {
		e.running = map[string]Hold{}
	}
	e.running[id] = Hold{Token: token, Action: action, Since: now, Until: now.Add(limit)}
	return Hold{}, true
}

// release frees the subject, only when the fix `token` still holds it (a stale hold taken over by a later fix stays).
func (e *Engine) release(id, token string) {
	e.mu.Lock()
	if h, ok := e.running[id]; ok && h.Token == token {
		delete(e.running, id)
	}
	e.mu.Unlock()
}

// BusyError is ErrBusy with the fix that holds the machine: which one, and since when (CRSP909).
type BusyError struct {
	Machine string
	Hold    Hold
	Now     time.Time
}

func (e *BusyError) Unwrap() error { return ErrBusy }

func (e *BusyError) Error() string {
	name := e.Machine
	if name == "" {
		name = "that machine"
	}
	return fmt.Sprintf("another fix is running on %s: %s, started %s. Wait for it to end.", name, Label(e.Hold.Action), Ago(e.Now.Sub(e.Hold.Since)))
}

// Ago says how long ago in words a person reads: "just now", "5 minutes ago".
func Ago(d time.Duration) string {
	switch {
	case d < time.Minute:
		return "just now"
	case d < 2*time.Minute:
		return "1 minute ago"
	case d < time.Hour:
		return fmt.Sprintf("%d minutes ago", int(d.Minutes()))
	}
	return fmt.Sprintf("%d hours ago", int(d.Hours()))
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

// The agent waits of agentlink/fixes.go; a test holds them equal (this package must not import agentlink: import cycle through logs).
const (
	cleanDiskLeast  = 30 * time.Minute
	reconnectLeast  = 12 * time.Minute
	restartLeast    = 10 * time.Minute
	defaultFixLeast = 3 * time.Minute
)

// fixTimeout is the least time an action may run: the agent's own wait for it (agentlink/fixes.go).
func fixTimeout(action string) time.Duration {
	switch action {
	case CleanDisk:
		return cleanDiskLeast
	case ReconnectViaPeer:
		return reconnectLeast
	case RestartRunnerServices:
		return restartLeast
	}
	return defaultFixLeast
}

// errStopped is a fix that panicked or was given up at its deadline.
var errStopped = errors.New("the fix stopped on an error")

// timeoutOf is how long the fix of an action may run.
func (e *Engine) timeoutOf(action string) time.Duration {
	to := fixTimeout(action)
	if e.ActionTimeout != nil {
		to = e.ActionTimeout(action)
	}
	if e.Timeout > to {
		to = e.Timeout
	}
	return to
}

// bounded runs f and gives up at the deadline of ctx: a backend that does not look at its context cannot hold the
// fix, and with it the machine, for ever (CRSP909). A panic of f is an error of the fix. The abandoned call ends on its own.
func bounded[T any](ctx context.Context, f func() T, onPanic T) T {
	ch := make(chan T, 1)
	go func() {
		defer func() {
			if recover() != nil {
				ch <- onPanic
			}
		}()
		ch <- f()
	}()
	select {
	case v := <-ch:
		return v
	case <-ctx.Done():
		return onPanic
	}
}

func (e *Engine) run(ctx context.Context, actor audit.Actor, fx *Fix, sp spec, f doctor.Finding) {
	to := e.timeoutOf(f.Action.ID)
	ctx, cancel := context.WithTimeout(ctx, to)
	defer cancel()
	e.update(fx, func(x *Fix) { x.State = Running })

	// The engine writes the one audit row of the fix; the services it calls skip their own (D201).
	err := bounded(ctx, func() error { return e.do(audit.WithCovered(ctx), actor.Login, f) }, errStopped)
	if errors.Is(err, errStopped) && ctx.Err() != nil {
		err = ctx.Err()
	}
	note := ""
	var dn DoneNote
	if errors.As(err, &dn) {
		note, err = dn.Text, nil
	}
	msg, state, manual := "", Done, false
	switch {
	case err == nil && sp.noRecheck:
		msg = ""
	case err == nil:
		msg = bounded(ctx, func() string { return e.recheck(ctx, f) }, "It ran, but the check did not answer in time.")
		if msg != "" {
			state = Failed
		}
	case errors.Is(err, ErrNotSupported):
		state, manual = Failed, true
		if why := NotSupportedReason(err); why != "" {
			msg = f.Subject.Name + ": " + why + ". The steps by hand are under \"I'll do it myself\"."
		} else {
			msg = f.Subject.Name + " cannot do this from here. The steps by hand are under \"I'll do it myself\"."
		}
	case errors.Is(err, context.DeadlineExceeded):
		state = Failed
		msg = fmt.Sprintf("It did not finish in %s. Docker or the machine did not answer: restart Docker Desktop, then try again.", to)
	default:
		state = Failed
		msg = "It did not work: " + err.Error()
	}
	if state == Done {
		msg = "Done. " + f.Subject.Name + " is fine now."
		if sp.done != "" {
			msg = sp.done
		}
		if note != "" {
			msg += " " + note
		}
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
	case FixContainerDNS:
		db, ok := b.(ContainerDNSBackend)
		if !ok {
			return ErrNotSupported
		}
		return db.FixContainerDNS(ctx, actor, id)
	case RestartRunnerServices:
		rb, ok := b.(RunnerServicesBackend)
		if !ok {
			return ErrNotSupported
		}
		return rb.RestartRunnerServices(ctx, actor, id)
	case CleanDisk:
		return b.CleanDisk(ctx, actor, id)
	case RerunJob:
		return b.RerunJob(ctx, actor, id)
	case SendTestWebhook:
		wb, ok := b.(WebhookBackend)
		if !ok {
			return ErrNotSupported
		}
		return wb.SendTestWebhook(ctx, actor)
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
	details := map[string]any{"finding_id": doctor.FindingID(f.Check, f.Subject.ID), "check": f.Check, "subject": f.Subject.Name, "note": note, "summary": note}
	// The row must survive a fix that timed out or was cancelled: its own context, its own 10 s.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), auditTimeout)
	defer cancel()
	var err error
	if result == audit.ResultRefused {
		err = e.Audit.RecordRefused(ctx, actor, sp.audit, target, details)
	} else {
		err = e.Audit.Record(ctx, actor, sp.audit, target, details)
	}
	if err != nil {
		slog.ErrorContext(ctx, "doctor fix: the audit row was not written", "action", sp.audit, "subject", f.Subject.ID, "err", err)
	}
}
