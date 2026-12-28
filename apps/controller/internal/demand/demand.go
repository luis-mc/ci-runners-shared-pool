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

// idleRetry is the wait before the loop tries again to remove an idle runner
// whose removal failed.
const idleRetry = time.Minute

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

	mu      sync.Mutex
	seen    map[int64]github.Job // open jobs by id
	seenAt  map[int64]time.Time  // when the last event of an open job came
	pending map[int64]*waiting
	started map[int64]startedRunner // job id -> runner made for it
	gaveUp  map[int64]bool          // jobs left after maxFails tries; a new queued event does not start them again (OPS89)
	why     map[string]string       // machine id -> why a queued job gets no runner there now
	audited map[string]string       // machine id -> the reason last written to Activity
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
}

// maxFails is how many failed starts a job gets before the loop leaves it.
const maxFails = 5

func (l *Loop) init() {
	if l.seen == nil {
		l.seen = map[int64]github.Job{}
		l.seenAt = map[int64]time.Time{}
		l.pending = map[int64]*waiting{}
		l.started = map[int64]startedRunner{}
		l.gaveUp = map[int64]bool{}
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
		if _, done := l.started[j.ID]; !done && l.pending[j.ID] == nil && !l.gaveUp[j.ID] {
			l.pending[j.ID] = &waiting{}
		}
	case "in_progress":
		l.seen[j.ID] = j
		l.seenAt[j.ID] = l.Now()
		delete(l.pending, j.ID)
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
		delete(l.gaveUp, j.ID)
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
	if j.Status == "completed" {
		delete(l.started, j.ID)
	}
	l.mu.Unlock()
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
// again when it is still queued.
func (l *Loop) SweepIdle(ctx context.Context) {
	l.mu.Lock()
	l.init()
	now := l.Now()
	var idle []startedRunner
	for _, st := range l.started {
		if !st.took && !st.at.IsZero() && now.Sub(st.at) >= l.IdleAfter && !now.Before(st.retryAt) {
			idle = append(idle, st)
		}
	}
	l.mu.Unlock()
	for _, st := range idle {
		err := l.Runners.RemoveIdleRunner(ctx, st.id, Actor)
		l.mu.Lock()
		switch {
		case errors.Is(err, runners.ErrRunnerBusy):
			l.markTook(st.name)
		case err != nil:
			l.markRetry(st.name, now.Add(idleRetry))
			l.Logger.Warn("remove an idle runner", "runner", st.name, "err", err)
		default:
			for id, s := range l.started {
				if s.name != st.name {
					continue
				}
				delete(l.started, id)
				if q, ok := l.seen[id]; ok && q.Status == "queued" {
					l.pending[id] = &waiting{}
				}
			}
			l.Logger.Info("idle runner removed", "runner", st.name, "idle_after", l.IdleAfter.String())
		}
		l.mu.Unlock()
	}
}

func (l *Loop) markTook(name string) {
	for id, s := range l.started {
		if s.name == name {
			s.took = true
			l.started[id] = s
		}
	}
}

func (l *Loop) markRetry(name string, at time.Time) {
	for id, s := range l.started {
		if s.name == name {
			s.retryAt = at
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

// Dispatch starts a runner for each waiting job that a machine can take now.
// Older jobs go first. A job no machine can take stays waiting without noise.
func (l *Loop) Dispatch(ctx context.Context) {
	l.mu.Lock()
	l.init()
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
	l.mu.Unlock()
	if len(ids) == 0 {
		l.clearWhy()
		return
	}
	hosts, err := l.Env.Hosts(ctx)
	if err != nil {
		l.Logger.Warn("list machines for queued jobs", "err", err)
		return
	}
	if b, ok := l.Env.(Blocker); ok {
		for m, why := range b.Blocked() {
			l.setWhy(ctx, m, why)
		}
	}
	if len(hosts) == 0 {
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
			}
		}
	}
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
	// One reason per try, never one per machine: with several machines the
	// reasons differ and each would replace the last. The closest to a start wins;
	// machines are read in a fixed order so the answer is the same on every tick.
	sorted := append([]Host(nil), hosts...)
	sort.SliceStable(sorted, func(a, b int) bool { return sorted[a].MachineID < sorted[b].MachineID })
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
		if limit[h.MachineID] < 0 {
			reason(2, "no ephemeral runners are set up on the machine; add some in Runners")
			continue
		}
		if h.Slots < 1 || used[h.MachineID] >= limit[h.MachineID] {
			reason(3, "every ephemeral runner of the machine is in use")
			continue
		}
		if !l.stillQueued(ctx, j, repo) {
			return
		}
		// One name for each try: GitHub may still hold the registration of
		// an earlier try and answers 409 to the same name (OPS89).
		key := fmt.Sprintf("%s%d-", RunnerPrefix, j.ID)
		name := fmt.Sprintf("%s%d", key, w.fails+1)
		jr := runners.JobRunner{Name: name, MachineID: h.MachineID, Arch: h.Arch,
			Backend: "docker", JobKey: key, Labels: labels, Scope: repo.Scope, ExtraPackages: repo.ExtraPackages}
		if j.ScaleSetID != 0 && l.ScaleJIT != nil {
			jr.JIT = l.ScaleJIT(j, name)
		}
		jr.Need = l.jobNeed(ctx, j)
		rec, err := l.Runners.StartJobRunner(ctx, jr, Actor)
		if err != nil {
			l.fail(j, w, err)
			l.setWhy(ctx, h.MachineID, "Starting a runner for a queued job in "+j.Repository+" failed: "+err.Error())
			return
		}
		l.clearMachineWhy(h.MachineID)
		used[h.MachineID]++
		l.mu.Lock()
		delete(l.pending, j.ID)
		l.started[j.ID] = startedRunner{id: rec.ID, name: name, at: l.Now()}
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

// fail backs off a job whose runner did not start, and leaves it after
// maxFails tries. The error text comes from the agent and holds no secret.
func (l *Loop) fail(j github.Job, w *waiting, err error) {
	l.mu.Lock()
	w.fails++
	gone := w.fails >= maxFails
	w.nextTry = l.Now().Add(time.Duration(1<<min(w.fails, 6)) * 5 * time.Second)
	if gone {
		delete(l.pending, j.ID)
		l.gaveUp[j.ID] = true
	}
	l.mu.Unlock()
	l.Logger.Warn("start a runner for a queued job", "job", j.ID, "repository", j.Repository, "try", w.fails, "gave_up", gone, "err", err)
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
