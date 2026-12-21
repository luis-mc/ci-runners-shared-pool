package doctor

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"runtime/debug"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/events"
)

// Check timeouts (R6.1).
const (
	DefaultCheckTimeout = 10 * time.Second
	MaxCheckTimeout     = 60 * time.Second
	maxParallel         = 8
)

// EnvFunc builds the Env of one run.
type EnvFunc func(ctx context.Context) (Env, error)

// Engine runs checks and keeps the results. One engine per controller.
type Engine struct {
	Registry *Registry
	Store    Store
	// Env gives each run its sources.
	Env EnvFunc
	// Events gets doctor.progress events; may be nil.
	Events events.Publisher
	Logger *slog.Logger
	// CheckTimeout is the deadline of each check; zero means DefaultCheckTimeout, above MaxCheckTimeout is lowered.
	CheckTimeout time.Duration
	// Now is the clock; nil means time.Now.
	Now func() time.Time
	// Decorate adds what a finding offers beyond its check: the one button, the steps by hand (CRSP608). May be nil.
	Decorate func(Finding) Finding

	mu      sync.Mutex
	active  map[string]string // scope key -> run id
	waiters map[string]chan struct{}
	live    map[string]*liveRun
	// recent keeps the last stopped runs, which the store holds as done (LOOK492).
	recent      map[string]Run
	recentOrder []string
}

// liveRun is a run that is going: its plan, its findings so far and how to stop it.
type liveRun struct {
	mu        sync.Mutex
	run       Run
	started   map[string]time.Time
	cancel    context.CancelFunc
	cancelled bool
}

// snapshot is the run as it is now, with its plan and the findings that ended.
func (l *liveRun) snapshot(now time.Time) Run {
	l.mu.Lock()
	defer l.mu.Unlock()
	r := l.run
	r.Findings = append([]Finding(nil), l.run.Findings...)
	r.Plan = append([]PlanCheck(nil), l.run.Plan...)
	for i := range r.Plan {
		if r.Plan[i].State == "running" {
			if t, ok := l.started[r.Plan[i].ID]; ok {
				r.Plan[i].RunningMS = now.Sub(t).Milliseconds()
			}
		}
	}
	return r
}

func (l *liveRun) setState(id, state string, at time.Time) {
	l.mu.Lock()
	defer l.mu.Unlock()
	for i := range l.run.Plan {
		if l.run.Plan[i].ID == id {
			l.run.Plan[i].State = state
		}
	}
	if state == "running" {
		l.started[id] = at
	}
}

// View is a run as the API shows it: a run that is going with its plan, a stopped run, or the stored run.
func (e *Engine) View(ctx context.Context, id string) (Run, bool, error) {
	e.mu.Lock()
	l := e.live[id]
	rec, stopped := e.recent[id]
	e.mu.Unlock()
	if l != nil {
		return l.snapshot(time.Now()), true, nil
	}
	if stopped {
		return rec, true, nil
	}
	return e.Store.GetRun(ctx, id)
}

// Cancel stops a run that is going (LOOK492): the checks that ended keep their result, the others are not run. It reports
// whether the run was going.
func (e *Engine) Cancel(id string) bool {
	e.mu.Lock()
	l := e.live[id]
	e.mu.Unlock()
	if l == nil {
		return false
	}
	l.mu.Lock()
	l.cancelled = true
	l.mu.Unlock()
	l.cancel()
	return true
}

func (e *Engine) now() time.Time {
	if e.Now != nil {
		return e.Now().UTC()
	}
	return time.Now().UTC()
}

func (e *Engine) timeout() time.Duration {
	switch {
	case e.CheckTimeout <= 0:
		return DefaultCheckTimeout
	case e.CheckTimeout > MaxCheckTimeout:
		return MaxCheckTimeout
	}
	return e.CheckTimeout
}

func (e *Engine) log() *slog.Logger {
	if e.Logger != nil {
		return e.Logger
	}
	return slog.Default()
}

func newRunID() string {
	var b [10]byte
	_, _ = rand.Read(b[:])
	return "dr_" + hex.EncodeToString(b[:])
}

// Start begins a run and returns at once with its ID. A run of the same scope
// that is still going is joined: its ID comes back with joined true (R5.8). The
// run goes on after ctx ends; use Wait to block for it.
func (e *Engine) Start(ctx context.Context, scope Scope, trig Trigger, by string) (id string, joined bool, err error) {
	key := scope.Key()
	e.mu.Lock()
	if e.active == nil {
		e.active = map[string]string{}
		e.waiters = map[string]chan struct{}{}
	}
	if cur, ok := e.active[key]; ok {
		e.mu.Unlock()
		return cur, true, nil
	}
	id = newRunID()
	done := make(chan struct{})
	e.active[key] = id
	e.waiters[id] = done
	e.mu.Unlock()

	run := Run{ID: id, Trigger: trig, State: Running, Scope: scope, StartedBy: by, StartedAt: e.now(), Counts: map[Severity]int{}}
	// The plan is known before the first check starts: the page shows "Checking 0 of N" at once (LOOK492).
	for _, c := range e.Registry.Selected(scope) {
		run.Checks = append(run.Checks, c.ID())
		run.Plan = append(run.Plan, PlanCheck{ID: c.ID(), State: "pending"})
	}
	if err := e.Store.SaveRun(ctx, run); err != nil {
		e.finish(key, id)
		return "", false, fmt.Errorf("save doctor run: %w", err)
	}
	// The run outlives the request that started it.
	runCtx, cancel := context.WithCancel(context.WithoutCancel(ctx))
	l := &liveRun{run: run, started: map[string]time.Time{}, cancel: cancel}
	e.mu.Lock()
	if e.live == nil {
		e.live = map[string]*liveRun{}
	}
	e.live[id] = l
	e.mu.Unlock()
	e.publish(l.snapshot(time.Now()))
	go func() {
		defer e.finish(key, id)
		defer cancel()
		e.execute(runCtx, l)
	}()
	return id, false, nil
}

func (e *Engine) finish(key, id string) {
	e.mu.Lock()
	defer e.mu.Unlock()
	delete(e.active, key)
	delete(e.live, id)
	if ch, ok := e.waiters[id]; ok {
		close(ch)
		delete(e.waiters, id)
	}
}

// Wait blocks until the run has ended or ctx is done, then returns the run.
func (e *Engine) Wait(ctx context.Context, id string) (Run, error) {
	e.mu.Lock()
	ch := e.waiters[id]
	e.mu.Unlock()
	if ch != nil {
		select {
		case <-ch:
		case <-ctx.Done():
			return Run{}, ctx.Err()
		}
	}
	r, ok, err := e.Store.GetRun(ctx, id)
	if err != nil {
		return Run{}, err
	}
	if !ok {
		return Run{}, errors.New("doctor run not found")
	}
	return r, nil
}

// Run starts a run and waits for it. Callers that only need the result (the
// schedule, tests) use this.
func (e *Engine) Run(ctx context.Context, scope Scope, trig Trigger, by string) (Run, error) {
	id, _, err := e.Start(ctx, scope, trig, by)
	if err != nil {
		return Run{}, err
	}
	return e.Wait(ctx, id)
}

func (e *Engine) execute(ctx context.Context, l *liveRun) {
	run := l.run
	env, err := e.Env(ctx)
	if err != nil {
		e.log().Error("doctor: env", "err", err)
		run.State, run.FinishedAt = Failed, e.now()
		_ = e.Store.SaveRun(ctx, run)
		e.publish(run)
		return
	}
	env.Scope = run.Scope
	env.Now = run.StartedAt
	env.memo = &memo{m: map[string]*memoEntry{}}
	checks := e.Registry.Selected(run.Scope)

	var (
		wg  sync.WaitGroup
		sem = make(chan struct{}, maxParallel)
	)
launch:
	for _, c := range checks {
		select {
		case sem <- struct{}{}:
		case <-ctx.Done():
			break launch
		}
		if ctx.Err() != nil {
			<-sem
			break
		}
		wg.Add(1)
		go func() {
			defer wg.Done()
			defer func() { <-sem }()
			l.setState(c.ID(), "running", time.Now())
			fs := e.runCheck(ctx, c, env)
			if ctx.Err() != nil {
				// Stopped while this check ran: its result is not kept (LOOK492).
				l.setState(c.ID(), "pending", time.Now())
				return
			}
			l.mu.Lock()
			l.run.Findings = append(l.run.Findings, fs...)
			for i := range l.run.Plan {
				if l.run.Plan[i].ID == c.ID() {
					l.run.Plan[i].State = "done"
				}
			}
			l.mu.Unlock()
			e.publish(l.snapshot(time.Now()))
		}()
	}
	wg.Wait()

	l.mu.Lock()
	cancelled := l.cancelled
	run = l.run
	run.Findings = append([]Finding(nil), l.run.Findings...)
	run.Plan = append([]PlanCheck(nil), l.run.Plan...)
	l.mu.Unlock()
	if cancelled {
		// Only the checks that ended count as covered by this run.
		var ended []string
		for _, p := range run.Plan {
			if p.State == "done" {
				ended = append(ended, p.ID)
			}
		}
		run.Checks = ended
	}
	run.Findings = ComputeAffects(context.WithoutCancel(ctx), env, run.Findings)
	SortFindings(run.Findings)
	run.Counts = map[Severity]int{}
	run.Worst = OK
	for _, f := range run.Findings {
		run.Counts[f.Severity]++
		run.Worst = Worst(run.Worst, f.Severity)
	}
	run.State, run.FinishedAt = Done, e.now()
	// The store keeps a stopped run as done, with the checks that ended; the API says cancelled.
	stopped := run
	stopped.State = Cancelled
	if cancelled {
		e.keepRecent(stopped)
	}
	if err := e.Store.SaveRun(context.WithoutCancel(ctx), run); err != nil {
		e.log().Error("doctor: save run", "err", err, "run", run.ID)
	}
	if cancelled {
		run = stopped
	}
	e.publish(run)
}

// keepRecent remembers a stopped run so the page can read its end state.
func (e *Engine) keepRecent(r Run) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.recent == nil {
		e.recent = map[string]Run{}
	}
	e.recent[r.ID] = r
	e.recentOrder = append(e.recentOrder, r.ID)
	if len(e.recentOrder) > 20 {
		delete(e.recent, e.recentOrder[0])
		e.recentOrder = e.recentOrder[1:]
	}
}

// runCheck runs one check with a deadline and crash isolation (R5.5, R5.6, R6.1).
func (e *Engine) runCheck(parent context.Context, c Check, env Env) (out []Finding) {
	ctx, cancel := context.WithTimeout(parent, e.timeout())
	defer cancel()
	now := e.now()
	subj := Subject{Kind: "check", ID: c.ID(), Name: c.ID()}
	type result struct{ fs []Finding }
	ch := make(chan result, 1)
	go func() {
		defer func() {
			// A panic in the check's own goroutine is turned into a result here.
			if v := recover(); v != nil {
				e.log().Error("doctor: check crashed", "check", c.ID(), "panic", fmt.Sprint(v), "stack", string(debug.Stack()))
				ch <- result{[]Finding{{
					Check: c.ID(), Subject: subj, Severity: Fail, Title: "Check crashed", Detail: fmt.Sprint(v),
					Saw: "The check " + c.ID() + " stopped on a panic.",
					Fix: Fix{Text: "This is a bug in the doctor. Report it with the controller log."},
				}}}
			}
		}()
		ch <- result{c.Run(ctx, env)}
	}()
	select {
	case r := <-ch:
		out = r.fs
	case <-ctx.Done():
		out = []Finding{{
			Check: c.ID(), Subject: subj, Severity: Skip, Title: "Check did not finish in time",
			Detail: fmt.Sprintf("It was stopped after %s.", e.timeout()),
			Fix:    Fix{Text: "Run the doctor again. If it repeats, the machine or GitHub is slow to answer."},
		}}
	}
	for i := range out {
		out[i] = e.stamp(c, now, out[i])
	}
	return out
}

// stamp fills what the engine owns and enforces the rules of R5.3 to R5.5, R6.3.
func (e *Engine) stamp(c Check, now time.Time, f Finding) Finding {
	if f.Check == "" {
		f.Check = c.ID()
	}
	f.Milestone = c.Milestone()
	f.NeedsAdmin = f.NeedsAdmin || (c.NeedsAdmin() && f.Severity == Skip)
	f.CheckedAt = now
	if !f.Severity.Valid() {
		f.Saw = fmt.Sprintf("The check returned the severity %q, which doctor does not know.", string(f.Severity))
		f.Severity = Fail
		f.Detail = "The check returned an unknown severity. " + f.Detail
	}
	if f.Severity != OK && f.Fix.Text == "" {
		// R5.4: every finding that is not ok has a fix.
		f.Fix.Text = "No fix is known for this finding yet."
	}
	f = FillFix(f)
	f = redactFinding(f)
	if e.Decorate != nil {
		f = e.Decorate(f)
	}
	return f
}

func (e *Engine) publish(r Run) {
	if e.Events == nil {
		return
	}
	b, err := json.Marshal(r.API())
	if err != nil {
		return
	}
	e.Events.Publish(events.DoctorProgress, b)
}
