// Package demand starts one ephemeral container runner for each queued job
// (github-integration R5.37, runners R5.25 to R5.27, R5.31). It reads job
// changes from a github.Demand source (the REST poller), matches the runs-on
// labels of a queued job to a machine whose allow list names the container
// backend, and asks that machine's agent to start one JIT runner. It keeps to
// the slot budget of the machine (scheduling R5.1) and never starts a second
// runner for the same job. It is the fallback source: a scale set or a
// webhook feeds the same loop later.
package demand

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cachetrust"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobneed"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/sizelabel"
)

// RunnerPrefix starts the name of every runner the loop makes. The rest is the
// job id, so a runner is easy to tie to the job it was made for.
const RunnerPrefix = "crsp-job-"

// Actor is the name the loop writes in the audit trail.
const Actor = "demand"

// Repo is what the loop needs to know about a repository with the pool on.
type Repo struct {
	Scope runners.Scope
	// InstallationID is the GitHub App installation that reads the jobs of
	// the repository (used by the job re-check, runners R5.73).
	InstallationID int64
	AllowFork      bool
	// ExtraPackages are the pool's extra packages (runners R5.51).
	ExtraPackages []string
}

// Host is a machine that may start container runners: online, active, Linux,
// with the container backend present, usable and in the machine's allow list.
// Slots is the machine's job slot budget (CRSP50): at most that many ephemeral
// runners exist on it at once.
type Host struct {
	MachineID string
	Arch      string // x64 or arm64
	Slots     int
	// Name is what the owner calls the machine; empty falls back to MachineID.
	Name string
	// CPUs and MemoryGiB are the room of the machine's pool (its pool size, else
	// what it reported). Zero means not known and a size is not checked on that
	// part (scheduling R5.67a, CRSP815).
	CPUs      float64
	MemoryGiB float64
	// Rule is true when the machine's Linux containers rule offers it (it is on
	// and Docker is present and usable). With no ephemeral slot records the job
	// slots alone limit it; with records the old ceiling still applies.
	Rule bool
	// AtOnce, when set, is the most container runners the Linux containers rule lets run at once on the machine (LOOK511,
	// CRSP859): the least of the person's limit and what the share holds. Nil is no limit of its own: the job slots alone limit it.
	AtOnce *int
	// DockerJobs is true when the machine can give a job that needs Docker its
	// own daemon (runners R5.66); DockerJobsWhy says why not when it is false.
	DockerJobs    bool
	DockerJobsWhy string
}

// Blocker is an optional part of Env: the machines the Linux containers rule is
// on for, that cannot take a runner now, with the reason (machine id -> reason).
type Blocker interface {
	Blocked() map[string]string
}

// Env is the controller's view the loop reads.
type Env interface {
	// Repo returns the repository named owner/name when its pool is on.
	Repo(ctx context.Context, fullName string) (Repo, bool, error)
	// Hosts lists the machines that may start container runners now.
	Hosts(ctx context.Context) ([]Host, error)
}

// cacheConfirmer is the part of the runners service that tells a machine's
// cache service whose code a runner runs.
type cacheConfirmer interface {
	ConfirmCacheTrust(ctx context.Context, runnerID string, own bool) error
}

// Runners is the part of the runners service the loop uses.
type Runners interface {
	StartJobRunner(ctx context.Context, j runners.JobRunner, actor string) (runners.Record, error)
	FinishJobRunner(ctx context.Context, runnerID, actor string) error
	EphemeralOnMachine(ctx context.Context, machineID string) (int, error)
	// EphemeralCeiling is how many ephemeral runners may run at once on the
	// machine: the slot records an ephemeral pool request left (runners R5.92).
	// Zero means none start there.
	EphemeralCeiling(ctx context.Context, machineID string) (int, error)
	// RemoveIdleRunner removes a runner that never got a job, after asking
	// GitHub that it is not busy. It returns runners.ErrRunnerBusy when it is.
	RemoveIdleRunner(ctx context.Context, runnerID, actor string) error
	// ClearFailedStarts removes the failed records of the tries for one job.
	ClearFailedStarts(ctx context.Context, jobKey string) error
}

// DefaultIdleAfter is how long a runner may wait with no job before the loop
// removes it and frees its slot (runners R5.26).
const DefaultIdleAfter = 15 * time.Minute

// idleRetry is the first wait before the loop tries again to remove an idle
// runner whose removal failed; it doubles up to idleRetryMax.
const (
	idleRetry    = time.Minute
	idleRetryMax = 10 * time.Minute
)

// MaxAttempts is how many runners crsp makes for one job when none of them
// connects (a start that failed, or a runner nobody used that was removed). The
// job is then blocked and shown by the Doctor until it ends, the user queues it
// again, or a machine or rule changes (CRSP847).
const MaxAttempts = runners.JobAttemptCap

// recordSweepEvery is how often the loop removes the spent records of one-job
// runners (CRSP840).
const recordSweepEvery = time.Minute

// SpentRecords is an optional part of Runners: the service that removes the
// records of finished, failed and not-registered one-job runners.
type SpentRecords interface {
	RemoveSpentRecords(ctx context.Context) (int, error)
}

// BlockedJob is a queued job crsp stopped making runners for.
type BlockedJob struct {
	JobID      int64
	Repository string
	JobName    string
	// Reason is the plain text: "3 runners were made for this job and none connected: <last reason>".
	Reason string
	Since  time.Time
}

type attemptLog struct {
	n          int
	last       string
	runAttempt int
}

type blockedState struct {
	BlockedJob
	runAttempt int
	hostsSig   string
}

// Loop is the demand loop.
type Loop struct {
	Env      Env
	Runners  Runners
	PoolName string
	// Pools, when set, gives every name that means the pool now (the one in force
	// first, the old one while a rename runs). It wins over PoolName.
	Pools func() []string
	// Classes gives the size classes in force (scheduling R5.89); nil means the
	// built-in table. A job that names a class (small, medium, large, xl) asks
	// for its CPUs and memory.
	Classes func() runners.ClassSizes
	Logger  *slog.Logger
	// Every is how often waiting jobs are tried again (default 5 s). Now is a
	// seam for tests.
	Every time.Duration
	Now   func() time.Time
	// IdleAfter is the time a runner may have no job (default 15 minutes).
	IdleAfter time.Duration
	// ReadJob reads one job from GitHub. Before a runner starts for a queued
	// job whose last event is older than RecheckAfter, the loop reads the job
	// again and starts nothing when it is no longer queued (runners R5.73).
	// Nil means no re-check; the state the events gave is trusted.
	ReadJob func(ctx context.Context, installationID int64, owner, repo string, jobID int64) (github.Job, error)
	// RecheckAfter is how old an event may be before the API read (default 5 s).
	RecheckAfter time.Duration
	// ScaleJIT, when set, gives the JIT source of a job that came from a scale
	// set (github.Job.ScaleSetID is not zero). Without it such a job gets the
	// repository-level config like any other.
	ScaleJIT func(j github.Job, runnerName string) func(ctx context.Context) (github.JITConfig, error)
	// Need reads what the job asks for from its workflow file at the run's
	// head commit (LOOK444, D778). Nil, or an error, starts the runner with no
	// need known, as before.
	Need func(ctx context.Context, j jobneed.Job) (jobneed.Need, error)
	// Audit, when set, gets one Activity event each time the reason a machine
	// makes no runner for a queued job changes (action runner.rule_waiting).
	Audit runners.Auditor
	// WindowsVM, when set, routes the Windows jobs of a repository that turned
	// Windows VM jobs on to a fresh VM each (runners R5.16, CRSP894). Nil, or a
	// repository that did not turn it on, leaves every Windows job as before.
	WindowsVM WindowsVMRoute

	mu              sync.Mutex
	seen            map[int64]github.Job // open jobs by id
	seenAt          map[int64]time.Time  // when the last event of an open job came
	pending         map[int64]*waiting
	started         map[int64]startedRunner // job id -> runner made for it
	attempts        map[int64]*attemptLog   // runners made for a job that did not connect or did not start (CRSP847)
	blocked         map[int64]blockedState  // jobs left after MaxAttempts; a new queued event does not start them again (OPS89, CRSP847)
	hostsSig        string                  // the machines and rules the last dispatch saw
	lastRecordSweep time.Time
	why             map[string]string // machine id -> why a queued job gets no runner there now
	audited         map[string]string // machine id -> the reason last written to Activity
}

type waiting struct {
	fails   int
	nextTry time.Time
	why     string
	// since is when the job first waited with a reason; loggedAt when the log
	// last said so. A job is logged when it starts to wait and when its reason
	// changes, and at most once in waitSummaryEvery after that (CRSP422).
	since, loggedAt time.Time
}

// waitSummaryEvery is the longest a job that keeps waiting for the same reason
// goes without one log line.
const waitSummaryEvery = 30 * time.Minute

type startedRunner struct {
	id, name string
	at       time.Time // when the runner was started
	took     bool      // a job ran on it, so the job's end cleans it up
	retryAt  time.Time // an idle removal that failed waits until then
	retries  int       // failed idle removals, for the back-off
	machine  string
	os       string
	// runAttempt is the run attempt of the job it was made for.
	runAttempt int
	// vm is true for a Windows VM runner (a longer start-up allowance).
	vm bool
	// repository and installation say where to read the job again (OPS150).
	repository   string
	installation int64
	// checkedAt is when the job of a runner nobody used was last read from GitHub (OPS150).
	checkedAt time.Time
	// orphanAt is when the job this runner was made for ended (cancelled, or
	// no longer queued) before the runner took it. The runner is removed at once
	// and stops counting against the slots after orphanGrace (OPS150).
	orphanAt time.Time
	// confirmed: the cache service was told whose code its job runs.
	confirmed bool
}

// orphanGrace is how long a runner whose job ended may still count against the
// slots of its machine while it is being removed (OPS150).
const orphanGrace = 20 * time.Second

// reconcileAfter and reconcileEvery bound how soon and how often the loop reads
// the job of a runner nobody used from GitHub, so a job that was cancelled or
// left the queue without an event frees its runner within about a minute (OPS150).
const (
	reconcileAfter = 30 * time.Second
	reconcileEvery = 30 * time.Second
	// orphanRetry is the wait before the removal of an orphan runner that failed is tried again.
	orphanRetry = 15 * time.Second
)

func (l *Loop) init() {
	if l.seen == nil {
		l.seen = map[int64]github.Job{}
		l.seenAt = map[int64]time.Time{}
		l.pending = map[int64]*waiting{}
		l.started = map[int64]startedRunner{}
		l.attempts = map[int64]*attemptLog{}
		l.blocked = map[int64]blockedState{}
		l.why = map[string]string{}
		l.audited = map[string]string{}
	}
	if l.IdleAfter <= 0 {
		l.IdleAfter = DefaultIdleAfter
	}
	if l.RecheckAfter <= 0 {
		l.RecheckAfter = 5 * time.Second
	}
	if l.Every <= 0 {
		l.Every = 5 * time.Second
	}
	if l.Now == nil {
		l.Now = time.Now
	}
	if l.Logger == nil {
		l.Logger = slog.Default()
	}
}

// Run reads jobs until the channel closes or ctx ends. Each change updates the
// loop's view; every change and every tick then starts runners for the jobs
// that wait.
func (l *Loop) Run(ctx context.Context, jobs <-chan github.Job) {
	l.mu.Lock()
	l.init()
	every := l.Every
	l.mu.Unlock()
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case j, ok := <-jobs:
			if !ok {
				return
			}
			l.Observe(ctx, j)
			l.Dispatch(ctx)
		case <-t.C:
			l.Dispatch(ctx)
			l.SweepIdle(ctx)
			l.SweepRecords(ctx)
		}
	}
}

// Observe records one job change. A queued job waits for a runner; a job that
// started or ended stops waiting; the runner made for an ended job is cleaned
// up.
func (l *Loop) Observe(ctx context.Context, j github.Job) {
	l.mu.Lock()
	l.init()
	// A webhook knows less than the poller: it never wipes the event and the
	// fork flag the poller read (CRSP82).
	if old, ok := l.seen[j.ID]; ok && j.Partial && !old.Partial {
		j.Event, j.FromFork, j.Partial = old.Event, old.FromFork, false
	}
	switch j.Status {
	case "queued":
		l.seen[j.ID] = j
		l.seenAt[j.ID] = l.Now()
		if b, held := l.blocked[j.ID]; held && j.RunAttempt > b.runAttempt {
			// The user queued the job again: it gets a fresh count.
			delete(l.blocked, j.ID)
			delete(l.attempts, j.ID)
		}
		if _, done := l.started[j.ID]; !done && l.pending[j.ID] == nil && !l.isBlocked(j.ID) {
			l.pending[j.ID] = &waiting{}
		}
	case "in_progress":
		l.seen[j.ID] = j
		l.seenAt[j.ID] = l.Now()
		delete(l.pending, j.ID)
		delete(l.blocked, j.ID)
		delete(l.attempts, j.ID)
		// The runner of this job has a job now: it is not idle.
		if strings.HasPrefix(j.RunnerName, RunnerPrefix) {
			for id, st := range l.started {
				if st.name == j.RunnerName {
					st.took = true
					l.started[id] = st
				}
			}
		}
	default: // completed
		delete(l.seen, j.ID)
		delete(l.seenAt, j.ID)
		delete(l.pending, j.ID)
		delete(l.blocked, j.ID)
		delete(l.attempts, j.ID)
	}
	// The runner that took a job tells the machine's cache service whose code
	// runs in it (CRSP971). A webhook does not know the fork flag yet.
	var confirm string
	if j.Status == "in_progress" && !j.Partial && strings.HasPrefix(j.RunnerName, RunnerPrefix) {
		for id, st := range l.started {
			if st.name == j.RunnerName && !st.confirmed && st.id != "" {
				st.confirmed = true
				l.started[id] = st
				confirm = st.id
			}
		}
	}
	var finish []startedRunner
	if j.Status == "completed" && strings.HasPrefix(j.RunnerName, RunnerPrefix) {
		// The runner of this job is spent. A runner takes whichever queued
		// job it gets, so a job it was made for may still be queued: it waits
		// again.
		for id, st := range l.started {
			if st.name != j.RunnerName {
				continue
			}
			finish = append(finish, st)
			delete(l.started, id)
			if q, ok := l.seen[id]; ok && q.Status == "queued" {
				l.pending[id] = &waiting{}
			}
		}
	}
	var orphans []startedRunner
	if j.Status == "completed" {
		// The job ended. A runner made for it that nobody used is still registered
		// and holds a slot: keep it as an orphan and remove it now (OPS150).
		if st, ok := l.started[j.ID]; ok && !st.took && st.id != "" {
			st.orphanAt = l.Now()
			l.started[j.ID] = st
			orphans = append(orphans, st)
		} else {
			delete(l.started, j.ID)
		}
	}
	l.mu.Unlock()
	if c, ok := l.Runners.(cacheConfirmer); ok && confirm != "" {
		own := cachetrust.OwnCode(cachetrust.Facts{Event: j.Event, FromFork: j.FromFork, Partial: j.Partial})
		if err := c.ConfirmCacheTrust(ctx, confirm, own); err != nil {
			l.Logger.Warn("tell the cache service about a job", "job", j.ID, "err", err)
		}
	}
	l.releaseOrphans(ctx, orphans)
	if j.Status == "completed" {
		// The job ended: the failed rows of its tries go (OPS89).
		if err := l.Runners.ClearFailedStarts(ctx, fmt.Sprintf("%s%d-", RunnerPrefix, j.ID)); err != nil {
			l.Logger.Warn("clear the failed starts of an ended job", "job", j.ID, "err", err)
		}
	}
	for _, st := range finish {
		if st.id == "" {
			continue
		}
		if err := l.Runners.FinishJobRunner(ctx, st.id, Actor); err != nil {
			l.Logger.Warn("clean up the runner of a finished job", "runner", st.name, "err", err)
		}
	}
}

// SweepIdle removes each runner that has had no job for IdleAfter, so its slot
// is free again (runners R5.26). GitHub is asked that the runner is not busy
// first; a busy one is left to its job. The job the runner was made for waits
// again when it is still queued, after a back-off, and counts one attempt: at
// MaxAttempts the job is blocked and no new runner is made (CRSP847). A removal
// that fails is tried again later, each time after a longer wait, and the
// runner does not hold a slot meanwhile (see slotsFree).
func (l *Loop) SweepIdle(ctx context.Context) {
	l.reconcileJobs(ctx)
	l.mu.Lock()
	l.init()
	now := l.Now()
	var idle, orphans []startedRunner
	for _, st := range l.started {
		if !st.orphanAt.IsZero() {
			if !now.Before(st.retryAt) {
				orphans = append(orphans, st)
			}
			continue
		}
		if !st.took && !st.at.IsZero() && now.Sub(st.at) >= l.IdleAfter && !now.Before(st.retryAt) {
			idle = append(idle, st)
		}
	}
	l.mu.Unlock()
	l.releaseOrphans(ctx, orphans)
	for _, st := range idle {
		err := l.Runners.RemoveIdleRunner(ctx, st.id, Actor)
		l.mu.Lock()
		switch {
		case errors.Is(err, runners.ErrRunnerBusy):
			l.markTook(st.name)
		case err != nil && !errors.Is(err, runners.ErrNotFound):
			l.markRetry(st.name, now)
			l.Logger.Warn("remove an idle runner", "runner", st.name, "err", err)
		default:
			for id, s := range l.started {
				if s.name != st.name {
					continue
				}
				delete(l.started, id)
				if q, ok := l.seen[id]; ok && q.Status == "queued" {
					why := fmt.Sprintf("runner %s did not connect in %s", st.name, l.IdleAfter.Round(time.Second))
					l.attempt(q, id, why, now)
				}
			}
			l.Logger.Info("idle runner removed", "runner", st.name, "idle_after", l.IdleAfter.String())
		}
		l.mu.Unlock()
	}
}

// reconcileJobs reads, from GitHub, the job of each runner nobody has used for
// reconcileAfter, at most once in reconcileEvery for each. A job that is
// completed (cancelled, or done without this runner) makes its runner an orphan,
// removed at once, so a cancelled run does not keep a slot (OPS150). Without
// ReadJob nothing is read: the events decide.
func (l *Loop) reconcileJobs(ctx context.Context) {
	if l.ReadJob == nil {
		return
	}
	l.mu.Lock()
	l.init()
	now := l.Now()
	type check struct {
		jobID int64
		st    startedRunner
	}
	var due []check
	for id, st := range l.started {
		if st.took || !st.orphanAt.IsZero() || st.id == "" || st.repository == "" || st.at.IsZero() {
			continue
		}
		if now.Sub(st.at) < reconcileAfter || now.Sub(st.checkedAt) < reconcileEvery {
			continue
		}
		st.checkedAt = now
		l.started[id] = st
		due = append(due, check{id, st})
	}
	l.mu.Unlock()
	var orphans []startedRunner
	for _, c := range due {
		owner, name, ok := strings.Cut(c.st.repository, "/")
		if !ok {
			continue
		}
		cur, err := l.ReadJob(ctx, c.st.installation, owner, name, c.jobID)
		if err != nil {
			l.Logger.Warn("re-read the job of a runner nobody used", "job", c.jobID, "repository", c.st.repository, "err", err)
			continue
		}
		if cur.Status != "completed" {
			continue
		}
		l.mu.Lock()
		if st, ok := l.started[c.jobID]; ok && !st.took && st.orphanAt.IsZero() && st.name == c.st.name {
			st.orphanAt = l.Now()
			l.started[c.jobID] = st
			orphans = append(orphans, st)
			l.Logger.Info("the job of a waiting runner ended; removing the runner", "job", c.jobID, "runner", st.name, "conclusion", cur.Conclusion)
		}
		l.mu.Unlock()
	}
	l.releaseOrphans(ctx, orphans)
}

// releaseOrphans removes the runners whose job ended before they took it. A
// runner that turns out to be busy took another job: it is left to that job. A
// removal that fails is tried again after orphanRetry.
func (l *Loop) releaseOrphans(ctx context.Context, orphans []startedRunner) {
	for _, st := range orphans {
		err := l.Runners.RemoveIdleRunner(ctx, st.id, Actor)
		l.mu.Lock()
		now := l.Now()
		for id, s := range l.started {
			if s.name != st.name {
				continue
			}
			switch {
			case errors.Is(err, runners.ErrRunnerBusy):
				s.took, s.orphanAt = true, time.Time{}
				l.started[id] = s
			case err != nil && !errors.Is(err, runners.ErrNotFound):
				s.retryAt = now.Add(orphanRetry)
				l.started[id] = s
			default:
				delete(l.started, id)
			}
		}
		l.mu.Unlock()
		switch {
		case errors.Is(err, runners.ErrRunnerBusy):
		case err != nil && !errors.Is(err, runners.ErrNotFound):
			l.Logger.Warn("remove the runner of an ended job", "runner", st.name, "err", err)
		default:
			l.Logger.Info("runner of an ended job removed", "runner", st.name)
		}
	}
}

// holders says in one line what holds the slots of a machine: how many runners
// run a job, how many wait for GitHub with a job still queued, how many wait
// with a job that ended, and how many crsp did not make. The text has no clock,
// so it does not change each minute (it is written to Activity when it does).
func (l *Loop) holders(machineID string, used, limit int) string {
	l.mu.Lock()
	defer l.mu.Unlock()
	var running, waiting, ended int
	for _, st := range l.started {
		if st.machine != machineID {
			continue
		}
		switch {
		case !st.orphanAt.IsZero():
			ended++
		case st.took:
			running++
		default:
			waiting++
		}
	}
	other := used - running - waiting - ended
	var parts []string
	add := func(n int, what string) {
		if n > 0 {
			parts = append(parts, strconv.Itoa(n)+" "+what)
		}
	}
	add(running, "running a job")
	add(waiting, "waiting for GitHub with no job yet")
	add(ended, "waiting for GitHub for a job that ended, being removed")
	add(other, "not made by the demand loop")
	if len(parts) == 0 {
		return ""
	}
	return fmt.Sprintf(" (%d of %d slots: %s)", used, limit, strings.Join(parts, ", "))
}

// SweepRecords removes the records of finished, failed and not-registered
// one-job runners that are older than runners.SpentRecordGrace (CRSP840). It
// runs at most once in recordSweepEvery.
func (l *Loop) SweepRecords(ctx context.Context) {
	sp, ok := l.Runners.(SpentRecords)
	if !ok {
		return
	}
	l.mu.Lock()
	l.init()
	now := l.Now()
	if !l.lastRecordSweep.IsZero() && now.Sub(l.lastRecordSweep) < recordSweepEvery {
		l.mu.Unlock()
		return
	}
	l.lastRecordSweep = now
	l.mu.Unlock()
	n, err := sp.RemoveSpentRecords(ctx)
	if err != nil {
		l.Logger.Warn("remove the spent records of one-job runners", "removed", n, "err", err)
	}
}

// attempt counts one runner of a job that did not connect or did not start.
// Below MaxAttempts the job waits again after a back-off; at MaxAttempts it is
// blocked. The caller holds the lock.
func (l *Loop) attempt(j github.Job, id int64, why string, now time.Time) {
	a := l.attempts[id]
	if a == nil {
		a = &attemptLog{}
		l.attempts[id] = a
	}
	a.n++
	a.last, a.runAttempt = why, j.RunAttempt
	if a.n >= MaxAttempts {
		l.blocked[id] = blockedState{
			BlockedJob: BlockedJob{JobID: id, Repository: j.Repository, JobName: j.Name, Since: now,
				Reason: fmt.Sprintf("%d runners were made for this job and none connected: %s", a.n, why)},
			runAttempt: j.RunAttempt, hostsSig: l.hostsSig}
		delete(l.pending, id)
		l.Logger.Warn("no more runners for a job; none connected", "job", id, "repository", j.Repository, "attempts", a.n, "last", why)
		return
	}
	l.pending[id] = &waiting{fails: a.n, nextTry: now.Add(backoff(a.n))}
}

// waitRetry is how long a job waits before the next try after a start that has
// to wait for room (CRSP854).
const waitRetry = 15 * time.Second

func errText(err error) string {
	if err == nil {
		return ""
	}
	return err.Error()
}

func backoff(n int) time.Duration {
	return time.Duration(1<<min(n, 6)) * 5 * time.Second
}

func (l *Loop) isBlocked(id int64) bool {
	_, ok := l.blocked[id]
	return ok
}

// Blocked lists the jobs crsp stopped making runners for, oldest first. The
// Doctor shows one finding for each (CRSP847).
func (l *Loop) Blocked() []BlockedJob {
	l.mu.Lock()
	defer l.mu.Unlock()
	out := make([]BlockedJob, 0, len(l.blocked))
	for _, b := range l.blocked {
		out = append(out, b.BlockedJob)
	}
	sort.Slice(out, func(i, j int) bool {
		if !out[i].Since.Equal(out[j].Since) {
			return out[i].Since.Before(out[j].Since)
		}
		return out[i].JobID < out[j].JobID
	})
	return out
}

// hostsSignature names the machines and the rule settings a dispatch saw. A
// blocked job is freed when it changes (CRSP847).
func hostsSignature(hosts []Host) string {
	parts := make([]string, 0, len(hosts))
	for _, h := range hosts {
		atOnce := -1
		if h.AtOnce != nil {
			atOnce = *h.AtOnce
		}
		parts = append(parts, fmt.Sprintf("%s/%s/%d/%g/%g/%t/%d", h.MachineID, h.Arch, h.Slots, h.CPUs, h.MemoryGiB, h.Rule, atOnce))
	}
	sort.Strings(parts)
	return strings.Join(parts, ",")
}

// unblockChanged frees the blocked jobs that were blocked under other machines
// or rules than these: they get a fresh count and wait for a runner again.
func (l *Loop) unblockChanged(sig string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	for id, b := range l.blocked {
		if b.hostsSig == sig {
			continue
		}
		delete(l.blocked, id)
		delete(l.attempts, id)
		if q, ok := l.seen[id]; ok && q.Status == "queued" {
			l.pending[id] = &waiting{}
		}
		l.Logger.Info("a machine or rule changed; the blocked job gets runners again", "job", id)
	}
	l.hostsSig = sig
}

// slotsFree takes from used the runners that hold a slot but run no job: a
// runner made by this loop that nobody used for its start-up time and two
// minutes more (and its removal failed or is still to come) does not count
// against the machine (CRSP847).
func (l *Loop) slotsFree(used map[string]int, now time.Time) {
	l.mu.Lock()
	defer l.mu.Unlock()
	for _, st := range l.started {
		if !st.orphanAt.IsZero() && st.machine != "" {
			// The job of this runner ended: after a short grace it holds no slot (OPS150).
			if now.Sub(st.orphanAt) >= orphanGrace && used[st.machine] > 0 {
				used[st.machine]--
			}
			continue
		}
		if st.took || st.at.IsZero() || st.machine == "" {
			continue
		}
		if now.Sub(st.at) >= runners.StartupAllowanceFor(st.os, st.vm)+unusedGrace && used[st.machine] > 0 {
			used[st.machine]--
		}
	}
}

// unusedGrace is added to the start-up time of a runner before it stops
// counting against the slots of its machine.
const unusedGrace = 2 * time.Minute

func (l *Loop) markTook(name string) {
	for id, s := range l.started {
		if s.name == name {
			s.took = true
			l.started[id] = s
		}
	}
}

func (l *Loop) markRetry(name string, now time.Time) {
	for id, s := range l.started {
		if s.name == name {
			wait := idleRetry
			for i := 0; i < s.retries && wait < idleRetryMax; i++ {
				wait *= 2
			}
			s.retries++
			s.retryAt = now.Add(min(wait, idleRetryMax))
			l.started[id] = s
		}
	}
}

// Waiting is the number of queued jobs the loop has not started a runner for.
func (l *Loop) Waiting() int {
	l.mu.Lock()
	defer l.mu.Unlock()
	return len(l.pending)
}

// pendingIDs lists the waiting jobs, oldest first. The caller holds the lock.
func (l *Loop) pendingIDs() []int64 {
	ids := make([]int64, 0, len(l.pending))
	for id := range l.pending {
		ids = append(ids, id)
	}
	sort.Slice(ids, func(a, b int) bool {
		ja, jb := l.seen[ids[a]], l.seen[ids[b]]
		if !ja.CreatedAt.Equal(jb.CreatedAt) {
			return ja.CreatedAt.Before(jb.CreatedAt)
		}
		return ids[a] < ids[b]
	})
	return ids
}

// Dispatch starts a runner for each waiting job that a machine can take now.
// Older jobs go first. A job no machine can take stays waiting without noise.
func (l *Loop) Dispatch(ctx context.Context) {
	l.mu.Lock()
	l.init()
	ids := l.pendingIDs()
	nBlocked := len(l.blocked)
	l.mu.Unlock()
	if len(ids) == 0 && nBlocked == 0 {
		l.clearWhy()
		return
	}
	hosts, err := l.Env.Hosts(ctx)
	if err != nil {
		l.Logger.Warn("list machines for queued jobs", "err", err)
		return
	}
	if len(hosts) > 0 {
		l.unblockChanged(hostsSignature(hosts))
		l.mu.Lock()
		ids = l.pendingIDs()
		l.mu.Unlock()
	}
	if len(ids) == 0 {
		return
	}
	if b, ok := l.Env.(Blocker); ok {
		for m, why := range b.Blocked() {
			l.setWhy(ctx, m, why)
		}
	}
	if len(hosts) == 0 && l.WindowsVM == nil {
		return
	}
	used := map[string]int{}
	limit := map[string]int{}
	for _, h := range hosts {
		n, err := l.Runners.EphemeralOnMachine(ctx, h.MachineID)
		if err != nil {
			l.Logger.Warn("count ephemeral runners", "machine", h.MachineID, "err", err)
			return
		}
		used[h.MachineID] = n
		c, err := l.Runners.EphemeralCeiling(ctx, h.MachineID)
		if err != nil {
			l.Logger.Warn("read the ephemeral ceiling", "machine", h.MachineID, "err", err)
			return
		}
		// The ceiling and the job slots both bound the runners at once (R5.92).
		// A machine the Linux containers rule offers has no ceiling records:
		// its job slots alone limit it.
		limit[h.MachineID] = min(c, h.Slots)
		if c == 0 {
			limit[h.MachineID] = -1
			if h.Rule {
				limit[h.MachineID] = h.Slots
				if h.AtOnce != nil {
					limit[h.MachineID] = min(h.Slots, max(*h.AtOnce, 0))
				}
			}
		}
	}
	l.slotsFree(used, l.Now())
	for _, id := range ids {
		if ctx.Err() != nil {
			return
		}
		l.mu.Lock()
		j, w := l.seen[id], l.pending[id]
		hold := w == nil || l.Now().Before(w.nextTry)
		l.mu.Unlock()
		if hold {
			continue
		}
		l.try(ctx, j, w, hosts, used, limit)
	}
}

func (l *Loop) try(ctx context.Context, j github.Job, w *waiting, hosts []Host, used map[string]int, limit map[string]int) {
	repo, on, err := l.Env.Repo(ctx, j.Repository)
	if err != nil {
		l.Logger.Warn("read repository", "repository", j.Repository, "err", err)
		return
	}
	if !on {
		return
	}
	if j.Partial {
		l.note(j, w, "waiting to learn whether this job comes from a fork")
		return
	}
	if j.FromFork && !repo.AllowFork {
		l.note(j, w, "a fork pull request; the policy does not allow it")
		return
	}
	if l.WindowsVM != nil && IsWindowsJob(j.Labels) && l.WindowsVM.Enabled(ctx, j.Repository) {
		l.tryWindowsVM(ctx, j, w, repo)
		return
	}
	// One reason per try, never one per machine: with several machines the
	// reasons differ and each would replace the last. The closest to a start wins;
	// machines are read in a fixed order so the answer is the same on every tick.
	sorted := append([]Host(nil), hosts...)
	sort.SliceStable(sorted, func(a, b int) bool { return sorted[a].MachineID < sorted[b].MachineID })
	// The workflow is read once for the job: a job that needs Docker goes only to a
	// machine that can give it a daemon, and never when it comes from a fork.
	need := l.jobNeed(ctx, j)
	if need != nil && need.Docker && j.FromFork {
		l.note(j, w, "a fork pull request gets no Docker daemon ("+need.DockerWhy+"); a Docker job runs only for code of this repository")
		return
	}
	var best string
	bestRank := 0
	var h Host
	reason := func(rank int, why string) {
		l.setWhy(ctx, h.MachineID, "A queued job in "+j.Repository+" gets no runner: "+why)
		if rank > bestRank {
			best, bestRank = why, rank
		}
	}
	for _, h = range sorted {
		labels, size, why := matchPools(j.Labels, h.Arch, l.PoolName, l.Pools, l.classes())
		if why != "" {
			reason(1, why)
			continue
		}
		// A size above what the machine holds never starts; the job waits and
		// the reason names the figures (scheduling R5.67a, R5.90).
		if err := size.Fit(sizelabel.Machine{Name: hostName(h), OS: "linux", CPUs: h.CPUs, MemoryGiB: h.MemoryGiB}); err != nil {
			reason(2, err.Error())
			continue
		}
		if need != nil && need.Docker && !h.DockerJobs {
			why := "this job needs Docker (" + need.DockerWhy + ") and the machine cannot give a job its own Docker daemon"
			if h.DockerJobsWhy != "" {
				why += ": " + h.DockerJobsWhy
			}
			reason(2, why)
			continue
		}
		if limit[h.MachineID] < 0 {
			reason(2, "no ephemeral runners are set up on the machine; add some in Runners")
			continue
		}
		if h.Slots < 1 || used[h.MachineID] >= limit[h.MachineID] {
			reason(3, "every ephemeral runner of the machine is in use"+l.holders(h.MachineID, used[h.MachineID], limit[h.MachineID]))
			continue
		}
		if !l.stillQueued(ctx, j, repo) {
			return
		}
		// One name for each try: GitHub may still hold the registration of
		// an earlier try and answers 409 to the same name (OPS89).
		key := fmt.Sprintf("%s%d-", RunnerPrefix, j.ID)
		name := fmt.Sprintf("%s%d", key, l.attemptsOf(j.ID)+1)
		jr := runners.JobRunner{Name: name, MachineID: h.MachineID, Arch: h.Arch,
			Backend: "docker", JobKey: key, Labels: labels, Scope: repo.Scope, ExtraPackages: repo.ExtraPackages}
		if j.ScaleSetID != 0 && l.ScaleJIT != nil {
			jr.JIT = l.ScaleJIT(j, name)
		}
		jr.Need = need
		rec, err := l.Runners.StartJobRunner(ctx, jr, Actor)
		if why, wait := backend.WaitReason(errText(err)); wait {
			// The machine has no room yet (no free CPUs, or the pool container is
			// being made again): the job stays queued, no attempt counts, and the
			// try comes again after a short wait (CRSP852, CRSP854).
			l.mu.Lock()
			w.nextTry = l.Now().Add(waitRetry)
			l.mu.Unlock()
			l.note(j, w, why)
			l.setWhy(ctx, h.MachineID, "A queued job in "+j.Repository+" gets no runner yet: "+why)
			return
		}
		if err != nil {
			l.fail(j, w, err)
			l.setWhy(ctx, h.MachineID, "Starting a runner for a queued job in "+j.Repository+" failed: "+err.Error())
			return
		}
		l.clearMachineWhy(h.MachineID)
		used[h.MachineID]++
		l.mu.Lock()
		delete(l.pending, j.ID)
		l.started[j.ID] = startedRunner{id: rec.ID, name: name, at: l.Now(), machine: h.MachineID, os: "linux", runAttempt: j.RunAttempt, repository: j.Repository, installation: repo.InstallationID}
		l.mu.Unlock()
		l.Logger.Info("runner started for a queued job", "job", j.ID, "repository", j.Repository, "machine", h.MachineID, "runner", name)
		return
	}
	if best != "" {
		l.note(j, w, best)
	}
}

// Reason is why a queued job gets no runner on the machine now, or empty. The
// machine page shows it when the Linux containers rule is on.
func (l *Loop) Reason(machineID string) string {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.why[machineID]
}

// setWhy keeps the reason of a machine and writes one Activity event when it
// changes.
func (l *Loop) setWhy(ctx context.Context, machineID, why string) {
	l.mu.Lock()
	l.init()
	l.why[machineID] = why
	changed := l.audited[machineID] != why
	if changed {
		l.audited[machineID] = why
	}
	l.mu.Unlock()
	if changed && l.Audit != nil {
		l.Audit.Audit(ctx, Actor, "runner.rule_waiting", machineID, "", why)
	}
}

func (l *Loop) clearMachineWhy(machineID string) {
	l.mu.Lock()
	delete(l.why, machineID)
	delete(l.audited, machineID)
	l.mu.Unlock()
}

func (l *Loop) clearWhy() {
	l.mu.Lock()
	l.init()
	clear(l.why)
	clear(l.audited)
	l.mu.Unlock()
}

// stillQueued is the last check before a runner starts: it never starts one
// for a job that already finished, was cancelled or was taken (runners R5.73).
// The webhook or poll state is trusted while it is fresh; when the last event
// of the job is older than RecheckAfter, one API read settles it. A job that
// is not queued any more stops waiting. A read that fails starts nothing and
// the job is tried again on the next tick.
func (l *Loop) stillQueued(ctx context.Context, j github.Job, repo Repo) bool {
	if l.ReadJob == nil {
		return true
	}
	l.mu.Lock()
	at := l.seenAt[j.ID]
	l.mu.Unlock()
	if !at.IsZero() && l.Now().Sub(at) < l.RecheckAfter {
		return true
	}
	owner, name, ok := strings.Cut(j.Repository, "/")
	if !ok {
		return false
	}
	cur, err := l.ReadJob(ctx, repo.InstallationID, owner, name, j.ID)
	if err != nil {
		l.Logger.Warn("re-read a queued job before starting a runner", "job", j.ID, "repository", j.Repository, "err", err)
		return false
	}
	if cur.Status == "queued" {
		l.mu.Lock()
		l.seenAt[j.ID] = l.Now()
		l.mu.Unlock()
		return true
	}
	l.mu.Lock()
	delete(l.pending, j.ID)
	delete(l.seen, j.ID)
	delete(l.seenAt, j.ID)
	delete(l.blocked, j.ID)
	delete(l.attempts, j.ID)
	l.mu.Unlock()
	l.Logger.Info("queued job is no longer queued; no runner started", "job", j.ID, "repository", j.Repository, "status", cur.Status, "conclusion", cur.Conclusion)
	return false
}

// note keeps the reason a job waits and logs it when the job starts to wait and
// when the reason changes, plus one summary line every waitSummaryEvery.
func (l *Loop) note(j github.Job, w *waiting, why string) {
	now := l.Now()
	l.mu.Lock()
	changed := w.why != why
	w.why = why
	if w.since.IsZero() {
		w.since = now
	}
	summary := !changed && now.Sub(w.loggedAt) >= waitSummaryEvery
	waited := now.Sub(w.since)
	if changed || summary {
		w.loggedAt = now
	}
	l.mu.Unlock()
	switch {
	case changed:
		l.Logger.Info("queued job waits", "job", j.ID, "repository", j.Repository, "why", why)
	case summary:
		l.Logger.Info("queued job still waits", "job", j.ID, "repository", j.Repository, "why", why, "waited", waited.Round(time.Second).String())
	}
}

// fail backs off a job whose runner did not start, and blocks it after
// MaxAttempts tries (with the runners nobody used). The error text comes from
// the agent and holds no secret.
func (l *Loop) fail(j github.Job, w *waiting, err error) {
	l.mu.Lock()
	l.attempt(j, j.ID, "could not start a runner: "+err.Error(), l.Now())
	gone := l.isBlocked(j.ID)
	tries := l.attempts[j.ID].n
	l.mu.Unlock()
	l.Logger.Warn("start a runner for a queued job", "job", j.ID, "repository", j.Repository, "try", tries, "gave_up", gone, "err", err)
}

func (l *Loop) attemptsOf(id int64) int {
	l.mu.Lock()
	defer l.mu.Unlock()
	if a := l.attempts[id]; a != nil {
		return a.n
	}
	return 0
}

// Match checks the runs-on labels of a job against what a container runner on
// a machine of the given architecture can carry. It returns the runner labels,
// or the reason the job does not match. The runner carries the job's labels
// and its architecture; every label must be generic and one a container can
// honour: self-hosted and linux are required, kvm and gpu are not offered. A
// size label (cpu=N, ram=N or a class name) is honoured when its value is valid
// (scheduling R5.67a); MatchSize also returns the size it asks.
func Match(jobLabels []string, arch, pool string) ([]string, string) {
	out, _, why := MatchSize(jobLabels, arch, pool, runners.TableSizes())
	return out, why
}

// MatchSize is Match that also gives the size the job asks, read from its
// cpu=N and ram=N labels and from a class name (small, medium, large, xl) in
// the table classes. A class name stands for its CPUs and memory; an explicit
// cpu or ram wins for its part. The runner carries the labels of the size it
// stands for, so the container backend lowers its caps to them. A bad value,
// a key given twice or two class names refuse the job with the reason.
func MatchSize(jobLabels []string, arch, pool string, classes runners.ClassSizes) ([]string, sizelabel.Spec, string) {
	have := map[string]bool{}
	for _, raw := range jobLabels {
		l := strings.ToLower(strings.TrimSpace(raw))
		if l != "" {
			have[l] = true
		}
	}
	if !have["self-hosted"] || !have["linux"] {
		return nil, sizelabel.Spec{}, "the job does not ask for a self-hosted Linux runner"
	}
	other := "arm64"
	if arch == "arm64" {
		other = "x64"
	}
	if have[other] {
		return nil, sizelabel.Spec{}, "the job asks for " + other + " and the machine is " + arch
	}
	set := map[string]bool{arch: true}
	// Sorted, so the label named in the reason is the same on every call (a map
	// gave a new one each time, and the log said a new reason every 5 s).
	asked := make([]string, 0, len(have))
	for l := range have {
		asked = append(asked, l)
	}
	sort.Strings(asked)
	var sizeLabels, classLabels []string
	for _, l := range asked {
		switch {
		case l == "self-hosted", l == "linux", l == "x64", l == "arm64", l == "docker", l == runners.EphemeralLabel:
			set[l] = true
		case pool != "" && l == strings.ToLower(pool):
			set[pool] = true
		case sizelabel.IsSizeLabel(l):
			sizeLabels = append(sizeLabels, l)
			set[l] = true
		case isClass(l):
			classLabels = append(classLabels, l)
			set[l] = true
		default:
			return nil, sizelabel.Spec{}, "label " + l + " is not offered by a container runner"
		}
	}
	size, err := sizelabel.Parse(sizeLabels)
	if err != nil {
		return nil, sizelabel.Spec{}, err.Error()
	}
	if len(classLabels) > 1 {
		return nil, sizelabel.Spec{}, "the job asks for two sizes (" + strings.Join(classLabels, " and ") + "); keep one"
	}
	if len(classLabels) == 1 {
		sp, ok := classes.Spec(runners.SizeClass(classLabels[0]))
		if !ok {
			return nil, sizelabel.Spec{}, "size " + classLabels[0] + " is not in the size classes"
		}
		// The class fills the part the job did not ask for; the runner carries
		// that part as a label so the container caps follow it.
		if size.CPUs == 0 {
			size.CPUs = float64(sp.CPUs)
			set["cpu="+strconv.Itoa(sp.CPUs)] = true
		}
		if size.MemoryGiB == 0 {
			size.MemoryGiB = float64(sp.MemoryGiB)
			set["ram="+strconv.Itoa(sp.MemoryGiB)] = true
		}
	}
	out := make([]string, 0, len(set))
	for l := range set {
		out = append(out, l)
	}
	sort.Strings(out)
	return out, size, ""
}

func isClass(l string) bool {
	_, err := runners.ParseSize(l)
	return l != "" && err == nil
}

func hostName(h Host) string {
	if h.Name != "" {
		return h.Name
	}
	return h.MachineID
}

func (l *Loop) classes() runners.ClassSizes {
	if l.Classes != nil {
		return l.Classes()
	}
	return runners.TableSizes()
}

// matchPools is MatchSize under every name that means the pool: while a rename
// runs a job queued with the old label is still served.
func matchPools(jobLabels []string, arch, pool string, pools func() []string, classes runners.ClassSizes) ([]string, sizelabel.Spec, string) {
	names := []string{pool}
	if pools != nil {
		if n := pools(); len(n) > 0 {
			names = n
		}
	}
	var first string
	for _, n := range names {
		out, size, why := MatchSize(jobLabels, arch, n, classes)
		if why == "" {
			return out, size, ""
		}
		if first == "" {
			first = why
		}
	}
	return nil, sizelabel.Spec{}, first
}

// jobNeed reads the need of a job before its runner starts. A read that fails
// is logged and gives nil: the runner starts as it did before the need existed.
func (l *Loop) jobNeed(ctx context.Context, j github.Job) *jobneed.Need {
	if l.Need == nil {
		return nil
	}
	n, err := l.Need(ctx, jobneed.Job{Repository: j.Repository, RunID: j.RunID, Name: j.Name,
		WorkflowPath: j.WorkflowPath, HeadSHA: j.HeadSHA})
	if err != nil {
		l.Logger.Warn("read the need of a job from its workflow; the runner starts without it", "job", j.ID, "repository", j.Repository, "err", err)
		return nil
	}
	return &n
}
