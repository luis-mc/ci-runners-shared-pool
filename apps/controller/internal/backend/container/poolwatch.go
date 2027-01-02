package container

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"sync"
	"time"
)

// OPS104: the pool containers are watched from outside. One pass reads each
// container's real CPU and memory from the engine's counters (`docker stats`,
// never the container's logs), notices a container that holds a CPU core with
// no job, and starts a container that exited without crsp asking for it.

// Defaults of the watch. Each can be set in the agent's environment (see
// WatchConfigFromEnv) so a machine with other needs can change it.
const (
	// DefaultSpinCPUPct is the CPU, in percent of one core, that counts as busy
	// when no job runs. 80 is high enough that a pool container idling or
	// syncing a repository never reaches it, and low enough that a spinning
	// listener (it holds one core) always does.
	DefaultSpinCPUPct = 80.0
	// DefaultSpinAfter is how long the CPU must stay that high with no job
	// before it is a problem. A job's own clean-up, a sync or an image unpack
	// finishes well inside it.
	DefaultSpinAfter = 10 * time.Minute
	// DefaultRestartCap is how many times in a row crsp starts a container that
	// keeps exiting before it gives up and says so (the owner then looks).
	DefaultRestartCap = 5
	// RestartSettle is how long an exited container is left alone: a swap stops
	// a pool and removes it a moment later, and that is no exit to repair.
	RestartSettle = 20 * time.Second
	// RestartHealthy is how long a container started again must keep running
	// before the count of tries starts from zero again.
	RestartHealthy = 30 * time.Minute
	// KeepAutoStarts and AutoStartAge bound the events kept for the report.
	KeepAutoStarts = 20
	AutoStartAge   = 24 * time.Hour
	// DefaultPoolCPUBudgetPct is the share of the machine's cores a pool
	// container may use when nothing else says (machines R5.22a: 60%).
	DefaultPoolCPUBudgetPct = 60
)

// RestartBackoff is the wait after try n (entry n-1) before try n+1: the first
// try is at once, then 1, 2, 5 and 10 minutes, and 10 minutes after that.
var RestartBackoff = []time.Duration{time.Minute, 2 * time.Minute, 5 * time.Minute, 10 * time.Minute}

// Outcomes of an auto-start.
const (
	AutoStartStarted = "started"
	AutoStartFailed  = "failed"
)

// WatchConfig is the setting of the watch.
type WatchConfig struct {
	SpinCPUPct  float64
	SpinAfter   time.Duration
	RestartCap  int
	AutoStartOn bool
}

// DefaultWatchConfig is the watch as it ships.
func DefaultWatchConfig() WatchConfig {
	return WatchConfig{SpinCPUPct: DefaultSpinCPUPct, SpinAfter: DefaultSpinAfter, RestartCap: DefaultRestartCap, AutoStartOn: true}
}

// WatchConfigFromEnv reads CRSP_POOL_SPIN_CPU_PCT, CRSP_POOL_SPIN_MINUTES,
// CRSP_POOL_RESTART_CAP and CRSP_POOL_AUTOSTART (off turns the auto-start off).
// A value that is not a sensible number keeps the default.
func WatchConfigFromEnv(get func(string) string) WatchConfig {
	c := DefaultWatchConfig()
	if v, err := strconv.ParseFloat(strings.TrimSpace(get("CRSP_POOL_SPIN_CPU_PCT")), 64); err == nil && v >= 10 && v <= 10000 {
		c.SpinCPUPct = v
	}
	if v, err := strconv.Atoi(strings.TrimSpace(get("CRSP_POOL_SPIN_MINUTES"))); err == nil && v >= 1 && v <= 1440 {
		c.SpinAfter = time.Duration(v) * time.Minute
	}
	if v, err := strconv.Atoi(strings.TrimSpace(get("CRSP_POOL_RESTART_CAP"))); err == nil && v >= 1 && v <= len(RestartBackoff)*4 {
		c.RestartCap = v
	}
	if strings.EqualFold(strings.TrimSpace(get("CRSP_POOL_AUTOSTART")), "off") {
		c.AutoStartOn = false
	}
	return c
}

// DefaultPoolCPUs is the CPU limit of a pool container when the machine's pool
// size sets none: 60% of the cores, at least 1. CRSP_POOL_CPUS sets it (a
// number of cores; 0 or off means no limit).
func DefaultPoolCPUs(cores int, get func(string) string) float64 {
	if v := strings.TrimSpace(get("CRSP_POOL_CPUS")); v != "" {
		if strings.EqualFold(v, "off") {
			return 0
		}
		if n, err := strconv.ParseFloat(v, 64); err == nil && n >= 0 && n <= 1024 {
			return n
		}
	}
	return float64(max(1, cores*DefaultPoolCPUBudgetPct/100))
}

// PoolUse is one pool container as the last pass saw it.
type PoolUse struct {
	Name       string
	Running    bool
	CPUPct     float64 // percent of one core
	MemBytes   int64
	MemLimit   int64
	CPULimit   float64 // cores the cap allows; 0 none
	JobRunning bool
	SpinFor    time.Duration
	Spinning   bool
	GaveUp     bool
}

// AutoStart is one try to start a container that exited.
type AutoStart struct {
	Container string
	At        time.Time
	Attempt   int
	Outcome   string
	ExitCode  int
	Err       string
}

// poolWatch is what the watch remembers between passes.
type poolWatch struct {
	mu      sync.Mutex
	cfg     *WatchConfig
	spin    map[string]time.Time // container -> since when it holds high CPU with no job
	tries   map[string]*startTries
	events  []AutoStart
	usage   []PoolUse
	usedAt  time.Time
	failed  string // why the engine could not be read, "" when it could
	adopted bool   // the first pass has adopted the pairs that live
	// idleSince is since when each pool container has run no job (CRSP977).
	idleSince map[string]time.Time
}

type startTries struct {
	n       int       // tries in a row
	last    time.Time // when the last try was made
	started time.Time // when the last good start was made
	gaveUp  bool
}

// SetWatchConfig sets the watch; the zero value of a field is not replaced.
func (b *Backend) SetWatchConfig(c WatchConfig) {
	b.watch.mu.Lock()
	defer b.watch.mu.Unlock()
	b.watch.cfg = &c
}

func (w *poolWatch) config() WatchConfig {
	if w.cfg != nil {
		return *w.cfg
	}
	return DefaultWatchConfig()
}

// PoolUseSnapshot is what the last pass read: the containers, the auto-starts
// of the last 24 hours (oldest first), when it read and why it could not
// (empty when it could). A watch that never ran gives a zero time.
func (b *Backend) PoolUseSnapshot(now time.Time) (use []PoolUse, starts []AutoStart, at time.Time, failed string) {
	w := &b.watch
	w.mu.Lock()
	defer w.mu.Unlock()
	use = append(use, w.usage...)
	for _, e := range w.events {
		if now.Sub(e.At) <= AutoStartAge {
			starts = append(starts, e)
		}
	}
	return use, starts, w.usedAt, w.failed
}

// WatchLoop runs one pass now and then every `every` until ctx ends.
func (b *Backend) WatchLoop(ctx context.Context, every time.Duration) {
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		if err := b.WatchPools(ctx); err != nil && ctx.Err() == nil {
			b.log("watch", "the pool containers could not be read: "+err.Error())
		}
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}

type containerRow struct {
	name  string
	state string
}

// WatchPools is one pass: read, spin check, auto-start.
func (b *Backend) WatchPools(ctx context.Context) error {
	now := b.now()
	rows, err := b.listPoolContainers(ctx)
	w := &b.watch
	if err != nil {
		w.mu.Lock()
		w.failed, w.usage = err.Error(), nil
		w.mu.Unlock()
		return err
	}
	cfg := func() WatchConfig { w.mu.Lock(); defer w.mu.Unlock(); return w.config() }()
	stats := b.readStats(ctx)
	var use []PoolUse
	// An agent that does not hold the machine lock only reads (CRSP979).
	clean := b.mayClean(ctx)
	seen := map[string]bool{}
	for _, r := range rows {
		if IsDockerJobContainer(r.name) {
			continue // a pair is not a pool: it is never started again, and WatchPairs looks after it
		}
		if clean && b.removeAfterIdle(ctx, r.name, now) {
			continue
		}
		seen[r.name] = true
		u := PoolUse{Name: r.name, Running: r.state == "running"}
		if u.Running {
			if s, ok := stats[r.name]; ok {
				u.CPUPct, u.MemBytes, u.MemLimit = s.cpu, s.mem, s.limit
			}
			caps := b.capsOf(ctx, r.name)
			u.CPULimit = caps.CPUs
			if u.MemLimit == 0 && caps.MemoryMB > 0 {
				u.MemLimit = int64(caps.MemoryMB) * 1024 * 1024
			}
			busy, berr := b.busy(ctx, r.name)
			u.JobRunning = busy || berr != nil // fails closed: an unreadable answer is not a spin
			b.trackSpin(&u, now, cfg)
			b.markRunning(r.name, now)
		} else {
			b.dropSpin(r.name)
			if cfg.AutoStartOn && clean && !b.foreign(ctx, "inspect", r.name) {
				b.autoStart(ctx, r.name, now, cfg)
			}
		}
		w.mu.Lock()
		if t := w.tries[r.name]; t != nil {
			u.GaveUp = t.gaveUp && !u.Running
		}
		w.mu.Unlock()
		use = append(use, u)
	}
	w.mu.Lock()
	for n := range w.idleSince {
		if !seen[n] {
			delete(w.idleSince, n)
		}
	}
	for n := range w.spin {
		if !seen[n] {
			delete(w.spin, n)
		}
	}
	for n := range w.tries {
		if !seen[n] {
			delete(w.tries, n)
		}
	}
	w.usage, w.usedAt, w.failed = use, now, ""
	adopt := clean && !w.adopted
	w.adopted = w.adopted || clean
	w.mu.Unlock()
	if adopt { // the first pass after the agent started
		if gone, err := b.SweepJobVolumes(ctx); err != nil {
			b.log("watch", "the work volumes could not be swept: "+err.Error())
		} else if len(gone) > 0 {
			b.log("watch", "removed work volumes a crash left behind: "+strings.Join(gone, ", "))
		}
		for _, bad := range b.adoptPairs(ctx) {
			b.log("watch", "a Docker pair keeps running but its CPUs were not adopted: "+bad)
		}
	}
	if !clean {
		return nil
	}
	b.sweepLanes(ctx)
	if _, err := b.WatchPairs(ctx); err != nil {
		b.log("watch", "the Docker pairs could not be read: "+err.Error())
	}
	return nil
}

// listPoolContainers lists every container crsp made as a pool, running or not.
func (b *Backend) listPoolContainers(ctx context.Context) ([]containerRow, error) {
	res, err := b.run(ctx, "ps", "-a", "--filter", "label="+LabelImage, "--format", "{{.Names}}\t{{.State}}")
	if err != nil {
		return nil, err
	}
	if res.ExitCode != 0 {
		return nil, fmt.Errorf("docker ps: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	return ParsePoolList(res.Stdout), nil
}

// ParsePoolList reads `name<TAB>state` lines.
func ParsePoolList(out string) []containerRow {
	var rows []containerRow
	for _, ln := range strings.Split(strings.ReplaceAll(out, "\r", ""), "\n") {
		name, state, ok := strings.Cut(strings.TrimSpace(ln), "\t")
		if !ok || name == "" {
			continue
		}
		rows = append(rows, containerRow{name: name, state: strings.ToLower(strings.TrimSpace(state))})
	}
	return rows
}

type statRow struct {
	cpu        float64
	mem, limit int64
}

// readStats reads `docker stats --no-stream`: the CPU percent of one core and
// the memory used and allowed. A failed read gives no rows, which the caller
// shows as "not read", never as 0.
func (b *Backend) readStats(ctx context.Context) map[string]statRow {
	res, err := b.run(ctx, "stats", "--no-stream", "--format", "{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}")
	if err != nil || res.ExitCode != 0 {
		return nil
	}
	return ParseStats(res.Stdout)
}

// ParseStats reads `name<TAB>12.5%<TAB>340MiB / 7.6GiB` lines.
func ParseStats(out string) map[string]statRow {
	rows := map[string]statRow{}
	for _, ln := range strings.Split(strings.ReplaceAll(out, "\r", ""), "\n") {
		cols := strings.Split(ln, "\t")
		if len(cols) < 3 || strings.TrimSpace(cols[0]) == "" {
			continue
		}
		pct, err := strconv.ParseFloat(strings.TrimSuffix(strings.TrimSpace(cols[1]), "%"), 64)
		if err != nil {
			continue
		}
		used, limit, ok := strings.Cut(cols[2], "/")
		if !ok {
			continue
		}
		m, ok1 := parseBytes(used)
		l, _ := parseBytes(limit)
		if !ok1 {
			continue
		}
		rows[strings.TrimSpace(cols[0])] = statRow{cpu: pct, mem: m, limit: l}
	}
	return rows
}

// parseBytes reads Docker's sizes: 340MiB, 1.5GiB, 12kB, 0B.
func parseBytes(s string) (int64, bool) {
	s = strings.TrimSpace(s)
	i := len(s)
	for i > 0 && (s[i-1] < '0' || s[i-1] > '9') && s[i-1] != '.' {
		i--
	}
	v, err := strconv.ParseFloat(s[:i], 64)
	if err != nil || i == 0 {
		return 0, false
	}
	mult := map[string]float64{"B": 1, "KB": 1e3, "MB": 1e6, "GB": 1e9, "TB": 1e12,
		"KIB": 1 << 10, "MIB": 1 << 20, "GIB": 1 << 30, "TIB": 1 << 40}[strings.ToUpper(strings.TrimSpace(s[i:]))]
	if mult == 0 {
		return 0, false
	}
	return int64(v * mult), true
}

// capsOf reads the caps of a container (HostConfig); no caps on a failed read.
func (b *Backend) capsOf(ctx context.Context, name string) Limits {
	res, err := b.run(ctx, "inspect", "--format", "{{.HostConfig.NanoCpus}} {{.HostConfig.Memory}}", name)
	if err != nil || res.ExitCode != 0 {
		return Limits{}
	}
	return parseCaps(res.Stdout)
}

func parseCaps(out string) Limits {
	f := strings.Fields(out)
	var l Limits
	if len(f) != 2 {
		return l
	}
	if n, err := strconv.ParseInt(f[0], 10, 64); err == nil && n > 0 {
		l.CPUs = float64(n) / 1e9
	}
	if m, err := strconv.ParseInt(f[1], 10, 64); err == nil && m > 0 {
		l.MemoryMB = int(m / (1024 * 1024))
	}
	return l
}

// trackSpin updates the spin clock of a running container: high CPU with no
// job starts it, anything else clears it.
func (b *Backend) trackSpin(u *PoolUse, now time.Time, cfg WatchConfig) {
	w := &b.watch
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.spin == nil {
		w.spin = map[string]time.Time{}
	}
	if u.JobRunning || u.CPUPct < cfg.SpinCPUPct {
		delete(w.spin, u.Name)
		return
	}
	since, ok := w.spin[u.Name]
	if !ok {
		since = now
		w.spin[u.Name] = since
	}
	u.SpinFor = now.Sub(since)
	u.Spinning = u.SpinFor >= cfg.SpinAfter
}

func (b *Backend) dropSpin(name string) {
	b.watch.mu.Lock()
	delete(b.watch.spin, name)
	b.watch.mu.Unlock()
}

// markRunning resets the tries of a container that kept running long enough.
func (b *Backend) markRunning(name string, now time.Time) {
	w := &b.watch
	w.mu.Lock()
	defer w.mu.Unlock()
	if t := w.tries[name]; t != nil {
		t.gaveUp = false
		if !t.started.IsZero() && now.Sub(t.started) >= RestartHealthy {
			delete(w.tries, name)
		}
	}
}

// autoStart starts a container that exited. It waits RestartSettle after the
// exit, never touches a pool a swap is working on, waits the backoff between
// tries and gives up after the cap.
func (b *Backend) autoStart(ctx context.Context, name string, now time.Time, cfg WatchConfig) {
	w := &b.watch
	b.mu.Lock()
	swapping := b.draining[name]
	b.mu.Unlock()
	b.rec.mu.Lock()
	swapping = swapping || b.rec.busy[name]
	b.rec.mu.Unlock()
	if swapping {
		return
	}
	exit, finished, ok := b.exitFacts(ctx, name)
	if !ok || (!finished.IsZero() && now.Sub(finished) < RestartSettle) {
		return
	}
	w.mu.Lock()
	if w.tries == nil {
		w.tries = map[string]*startTries{}
	}
	t := w.tries[name]
	if t == nil {
		t = &startTries{}
		w.tries[name] = t
	}
	if t.gaveUp || (t.n > 0 && now.Sub(t.last) < backoffAfter(t.n)) {
		w.mu.Unlock()
		return
	}
	if t.n >= cfg.RestartCap {
		t.gaveUp = true
		w.mu.Unlock()
		b.log("watch", fmt.Sprintf("%s exited (code %d) and was started %d times in a row; crsp stops trying", name, exit, t.n))
		return
	}
	t.n++
	t.last = now
	attempt := t.n
	w.mu.Unlock()

	ev := AutoStart{Container: name, At: now, Attempt: attempt, Outcome: AutoStartStarted, ExitCode: exit}
	res, err := b.run(ctx, "start", name)
	switch {
	case err != nil:
		ev.Outcome, ev.Err = AutoStartFailed, b.redact(err.Error())
	case res.ExitCode != 0:
		ev.Outcome, ev.Err = AutoStartFailed, b.redact(strings.TrimSpace(res.Stderr))
	}
	w.mu.Lock()
	if ev.Outcome == AutoStartStarted {
		t.started = now
	} else if t.n >= cfg.RestartCap {
		t.gaveUp = true
	}
	w.events = append(w.events, ev)
	if n := len(w.events); n > KeepAutoStarts {
		w.events = append([]AutoStart(nil), w.events[n-KeepAutoStarts:]...)
	}
	w.mu.Unlock()
	b.log("watch", fmt.Sprintf("%s exited (code %d); start %d: %s%s", name, exit, attempt, ev.Outcome, errNote(ev.Err)))
}

func errNote(s string) string {
	if s == "" {
		return ""
	}
	return " (" + s + ")"
}

// backoffAfter is how long to wait after try n before try n+1.
func backoffAfter(n int) time.Duration {
	if n < 1 {
		return 0
	}
	if n > len(RestartBackoff) {
		n = len(RestartBackoff)
	}
	return RestartBackoff[n-1]
}

// exitFacts reads how a stopped container ended: its exit code and when.
func (b *Backend) exitFacts(ctx context.Context, name string) (code int, finished time.Time, ok bool) {
	res, err := b.run(ctx, "inspect", "--format", "{{.State.ExitCode}} {{.State.FinishedAt}}", name)
	if err != nil || res.ExitCode != 0 {
		return 0, time.Time{}, false
	}
	f := strings.Fields(res.Stdout)
	if len(f) < 1 {
		return 0, time.Time{}, false
	}
	code, _ = strconv.Atoi(f[0])
	if len(f) > 1 {
		if t, err := time.Parse(time.RFC3339Nano, f[1]); err == nil && t.Year() > 1 {
			finished = t
		}
	}
	return code, finished, true
}
