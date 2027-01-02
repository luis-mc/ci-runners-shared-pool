package container

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// The work area on disk (CRSP966, CRSP967; runners R5.26, R5.63). Docker's local volumes have no
// quota, so crsp empties the home when its last job ends, measures it, holds new jobs when it or
// the disk is too full, and stops one job only when the disk is almost full.

const (
	// HomeLimitMB is the size of a home volume at which no new job starts in its pool.
	HomeLimitMB int64 = 10 * 1024
	// DiskStopFloorMB is the free disk below which crsp stops a running job.
	DiskStopFloorMB int64 = 5 * 1024
	// DiskCheckEvery is how often the free disk is read for the stop rule.
	DiskCheckEvery = 15 * time.Second
	// homeMeasureEvery is how often the homes are measured while jobs run.
	homeMeasureEvery = 2 * time.Minute
	// homeGrowthWindow is the time over which the growth of a job is compared.
	homeGrowthWindow = 10 * time.Minute
	// staleRunnerGrace is how long a runner folder with no process is left for its own clean-up.
	staleRunnerGrace = 10 * time.Minute
	// stopGraceSeconds is the time the runner has to report a step crsp ended.
	stopGraceSeconds = 5
)

// jobHome is the HOME of one runner: inside its own folder, so its package caches go with it and
// two jobs of one container never share them.
func jobHome(name string) string { return jobDir(name) + "/home" }

// procsOf is the shell function `mine`: the processes of the runner whose folder is $1. Every
// process a runner starts inherits its HOME.
const procsOf = `mine() { for p in /proc/[0-9]*; do tr '\0' '\n' 2>/dev/null <"$p/environ" | grep -qxF "HOME=$1/home" && echo "${p#/proc/}"; done; }; `

// writable makes read-only folders removable (the Go module cache is read-only).
const writable = `find "$d" -type d ! -perm -u=rwx -exec chmod u+rwx {} \; 2>/dev/null; `

// removeJobScript ends what is left of one runner and removes its folder.
const removeJobScript = procsOf + `for i in $(mine "$1"); do kill -s KILL "$i" 2>/dev/null; done; d="$1"; if [ -e "$d" ]; then ` + writable + `fi; rm -rf -- "$1"`

// wipeHomeScript runs when the last runner of a pool container is gone: it ends every process of
// the pool user (the container's own first process cannot be ended from inside) and empties the
// home and the two temporary folders. The cache lanes are mounted elsewhere and are not touched.
// It fails when anything is left.
const wipeHomeScript = `kill -s KILL -- -1 2>/dev/null; for d in ` + RunnerHome + ` ` + WorkTmpfsTmp + ` ` + WorkTmpfsVarTmp + `; do ` + writable +
	`find "$d" -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +; done; left=$(find ` + RunnerHome + ` ` + WorkTmpfsTmp + ` ` + WorkTmpfsVarTmp + ` -mindepth 1 2>/dev/null | head -n 3); [ -z "$left" ] || { echo "left: $left" >&2; exit 1; }`

// aliveScript exits 0 when a process of the runner folder $1 still lives.
const aliveScript = procsOf + `[ -n "$(mine "$1")" ] && exit 0; pgrep -f "$1/" >/dev/null`

// stopJobScript stops the job of the runner folder $1 with the message $2. The message goes to
// the output of the running step first, so the job log on GitHub holds it; then the step ends,
// the runner has a few seconds to report it, everything of the runner ends and its work is removed.
const stopJobScript = procsOf + `steps=""; for i in $(mine "$1"); do c=$(tr '\0' ' ' 2>/dev/null <"/proc/$i/cmdline"); case "$c" in ""|*Runner.Listener*|*Runner.Worker*|*run.sh*|*run-helper*) ;; *) steps="$steps $i";; esac; done; ` +
	`seen=" "; for i in $steps; do o=$(readlink "/proc/$i/fd/1" 2>/dev/null); case "$o" in pipe:*) case "$seen" in *" $o "*) ;; *) seen="$seen$o "; timeout 2 sh -c 'echo "$1" >"/proc/$2/fd/1"' sh "$2" "$i" 2>/dev/null;; esac;; esac; done; ` +
	`for i in $steps; do kill -s KILL "$i" 2>/dev/null; done; sleep "$3"; for i in $(mine "$1"); do kill -s KILL "$i" 2>/dev/null; done; ` +
	`echo "$2" >>"$1/runner.log"; for d in "$1/_work" "$1/home"; do [ -e "$d" ] || continue; ` + writable + `rm -rf -- "$d"; done; [ ! -e "$1/_work" ] && [ ! -e "$1/home" ]`

// measureScript prints the size in KB of the home and of each folder up to two levels down, at
// low priority. A file that goes away while it reads is no error.
const measureScript = `nice -n 19 du -xk --max-depth=2 "$1" 2>/dev/null; true`

type homeSize struct {
	mb int64
	at time.Time
}

// homeState is what the backend remembers about the work areas.
type homeState struct {
	mu       sync.Mutex
	sizes    map[string]homeSize   // container -> last measured home
	samples  map[string][]homeSize // runner ref -> sizes of its folder in the growth window
	stopped  map[string]string     // runner ref -> why crsp stopped its job
	deadFrom map[string]time.Time  // runner ref -> since when its folder has no process
	measured time.Time
}

func (h *homeState) setSize(container string, mb int64, at time.Time) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.sizes == nil {
		h.sizes = map[string]homeSize{}
	}
	h.sizes[container] = homeSize{mb, at}
}

func (h *homeState) size(container string) (homeSize, bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	s, ok := h.sizes[container]
	return s, ok
}

// record adds a size of a runner folder. One sample older than the window stays as the baseline.
func (h *homeState) record(ref string, mb int64, at time.Time) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.samples == nil {
		h.samples = map[string][]homeSize{}
	}
	s := append(h.samples[ref], homeSize{mb, at})
	for len(s) > 1 && at.Sub(s[1].at) >= homeGrowthWindow {
		s = s[1:]
	}
	h.samples[ref] = s
}

// growth is how much a runner folder grew over the window, and its last size.
func (h *homeState) growth(ref string) (grown, size int64) {
	h.mu.Lock()
	defer h.mu.Unlock()
	s := h.samples[ref]
	if len(s) == 0 {
		return 0, 0
	}
	return s[len(s)-1].mb - s[0].mb, s[len(s)-1].mb
}

// begin forgets what an earlier runner of the same name left and starts the folder at 0.
func (h *homeState) begin(ref string, at time.Time) {
	h.mu.Lock()
	delete(h.stopped, ref)
	delete(h.deadFrom, ref)
	delete(h.samples, ref)
	h.mu.Unlock()
	h.record(ref, 0, at)
}

func (h *homeState) stoppedWhy(ref string) string {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.stopped[ref]
}

// parseDu reads `KB<TAB>path` lines: the total of the home and the size of each runner folder.
func parseDu(out string) (totalMB int64, jobs map[string]int64, ok bool) {
	jobs = map[string]int64{}
	for _, ln := range strings.Split(strings.ReplaceAll(out, "\r", ""), "\n") {
		kb, path, found := strings.Cut(ln, "\t")
		n, err := strconv.ParseInt(strings.TrimSpace(kb), 10, 64)
		if !found || err != nil {
			continue
		}
		if path == RunnerHome {
			totalMB, ok = n/1024, true
		} else if name, is := strings.CutPrefix(path, JobsDir+"/"); is && !strings.Contains(name, "/") {
			jobs[name] = n / 1024
		}
	}
	return totalMB, jobs, ok
}

// measureHome measures the home of a container and remembers it.
func (b *Backend) measureHome(ctx context.Context, container string) (int64, map[string]int64, bool) {
	res, err := b.run(ctx, "exec", container, "sh", "-c", measureScript, "sh", RunnerHome)
	if err != nil || res.ExitCode != 0 {
		return 0, nil, false
	}
	total, jobs, ok := parseDu(res.Stdout)
	if ok {
		b.home.setSize(container, total, b.now())
	}
	return total, jobs, ok
}

// runnerFolders lists the runner folders of a running container.
func (b *Backend) runnerFolders(ctx context.Context, container string) ([]string, error) {
	res, err := b.run(ctx, "exec", container, "ls", "-1", JobsDir)
	if err != nil {
		return nil, err
	}
	if res.ExitCode != 0 {
		// No jobs folder at all: the home was emptied.
		if strings.Contains(res.Stderr, "No such file or directory") {
			return nil, nil
		}
		return nil, fmt.Errorf("list the runners of %s: %s", container, b.redact(strings.TrimSpace(res.Stderr)))
	}
	return strings.Fields(res.Stdout), nil
}

// removePool removes a pool container and its home volume: what cannot be emptied is removed as a
// whole. It fails when either is still there. The caller holds b.mu.
func (b *Backend) removePool(ctx context.Context, pool string) error {
	res, err := b.run(ctx, "rm", "-f", pool)
	if err != nil {
		return err
	}
	if res.ExitCode != 0 && !noSuchContainer(res.Stderr) {
		return fmt.Errorf("remove %s: %s", pool, b.redact(strings.TrimSpace(res.Stderr)))
	}
	b.unpin(pool)
	res, err = b.run(ctx, "volume", "rm", "-f", PoolHomeVolume(pool))
	if err != nil {
		return err
	}
	if res.ExitCode != 0 && !strings.Contains(strings.ToLower(res.Stderr), "no such volume") {
		return fmt.Errorf("remove the work volume of %s: %s", pool, b.redact(strings.TrimSpace(res.Stderr)))
	}
	b.home.setSize(pool, 0, b.now())
	return nil
}

// wipeHome empties the home of a pool container with no runner; when that fails the container and
// the volume are removed. The caller holds b.mu.
func (b *Backend) wipeHome(ctx context.Context, pool string) error {
	res, err := b.run(ctx, "exec", pool, "sh", "-c", wipeHomeScript)
	if err != nil {
		return err
	}
	if res.ExitCode == 0 {
		b.home.setSize(pool, 0, b.now())
		return nil
	}
	b.log("clean up", "the work area of "+pool+" could not be emptied, so the container and its volume are removed: "+b.redact(oneLine(res.Stderr)))
	return b.removePool(ctx, pool)
}

// cleanUp removes one runner's folder, and everything else in the home when it was the last one.
// It returns nil only when that happened. The caller holds b.mu, so no job starts in between.
func (b *Backend) cleanUp(ctx context.Context, pool, name string) error {
	res, err := b.run(ctx, "exec", pool, "sh", "-c", removeJobScript, "sh", jobDir(name))
	if err != nil {
		return err
	}
	if res.ExitCode != 0 {
		// A stopped or missing container holds no job: remove it with its volume.
		if noSuchContainer(res.Stderr) || strings.Contains(strings.ToLower(res.Stderr), "is not running") {
			return b.removePool(ctx, pool)
		}
		failed := fmt.Errorf("clean up: %s", b.redact(strings.TrimSpace(res.Stderr)))
		left, err := b.runnerFolders(ctx, pool)
		if err != nil || len(left) > 1 || (len(left) == 1 && left[0] != name) {
			return failed // other jobs run in it: it is not removed under them
		}
		b.log("clean up", failed.Error()+"; the container and its volume are removed")
		return b.removePool(ctx, pool)
	}
	// A Docker job's pair is one job with volumes of its own, removed with it.
	if IsDockerJobContainer(pool) {
		return nil
	}
	left, err := b.runnerFolders(ctx, pool)
	if err != nil {
		return fmt.Errorf("clean up: %w", err)
	}
	if len(left) > 0 {
		b.measureHome(ctx, pool)
		return nil
	}
	return b.wipeHome(ctx, pool)
}

// sweepRunners cleans up runner folders with no process: a crash or a restart left them, and they
// would keep the pool from ever being idle.
func (b *Backend) sweepRunners(ctx context.Context, pool string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	names, err := b.runnerFolders(ctx, pool)
	if err != nil {
		return
	}
	for _, n := range names {
		ref := pool + ":" + n
		res, err := b.run(ctx, "exec", pool, "sh", "-c", aliveScript, "sh", jobDir(n))
		now := b.now()
		h := &b.home
		h.mu.Lock()
		if h.deadFrom == nil {
			h.deadFrom = map[string]time.Time{}
		}
		since, dead := h.deadFrom[ref]
		switch {
		case err != nil || res.ExitCode != 1:
			delete(h.deadFrom, ref)
			dead = false
		case !dead:
			h.deadFrom[ref] = now
		}
		h.mu.Unlock()
		if !dead || now.Sub(since) < staleRunnerGrace {
			continue
		}
		if err := b.cleanUp(ctx, pool, n); err != nil {
			b.log("watch", "could not remove the runner folder a crash left: "+err.Error())
			continue
		}
		b.log("watch", "removed the runner folder "+n+" of "+pool+": no runner uses it")
	}
}

// admitWork holds a new job while the work area or the disk is too full. Each answer is a
// WaitError whose text starts with its reason, so no attempt counts. The caller holds b.mu.
func (b *Backend) admitWork(ctx context.Context, pool, repo string) error {
	free, state := b.diskState(ctx)
	for i := 0; i < 2 && state == diskUnreadable; i++ {
		free, state = b.diskState(ctx)
	}
	if state == diskUnreadable {
		return &backend.WaitError{Reason: "disk_unknown: the free disk of " + b.machineName() + " cannot be read, so the job waits"}
	}
	if err := b.admitHome(ctx, pool, repo); err != nil {
		return err
	}
	if state != diskOK {
		return nil
	}
	if free < WorkDiskFloorMB {
		return &backend.WaitError{Reason: fmt.Sprintf("disk_low: the disk has %d GB free; a job needs at least %d GB for its work folder, so it waits", free/1024, WorkDiskFloorMB/1024)}
	}
	if reserved := b.reservedMB(ctx); free-reserved < WorkDiskFloorMB {
		return &backend.WaitError{Reason: fmt.Sprintf("disk_low: the disk has %d GB free and running jobs may still use %d GB of it; a job needs %d GB, so it waits", free/1024, reserved/1024, WorkDiskFloorMB/1024)}
	}
	return nil
}

// admitHome refuses a new job in a pool whose home is over the limit. A home over the limit with
// no runner is emptied at once.
func (b *Backend) admitHome(ctx context.Context, pool, repo string) error {
	exists, running, _, err := b.poolState(ctx, pool)
	if err != nil || !exists || !running {
		return nil // the start itself reports an engine that fails
	}
	s, ok := b.home.size(pool)
	if !ok || b.now().Sub(s.at) >= homeMeasureEvery {
		if mb, _, read := b.measureHome(ctx, pool); read {
			s.mb = mb
		}
	}
	if s.mb < HomeLimitMB {
		return nil
	}
	names, err := b.runnerFolders(ctx, pool)
	if err != nil {
		return nil
	}
	if len(names) == 0 {
		return b.wipeHome(ctx, pool)
	}
	return &backend.WaitError{Reason: fmt.Sprintf("home_full: The work area of %s holds %d GB; the limit is %d GB. It is emptied when its running jobs end.", repo, s.mb/1024, HomeLimitMB/1024)}
}

// reservedMB is what the pools that run jobs may still grow to.
func (b *Backend) reservedMB(ctx context.Context) int64 {
	rows, err := b.listPoolContainers(ctx)
	if err != nil {
		return 0
	}
	var sum int64
	for _, r := range rows {
		if r.state != "running" || IsPersistentPool(r.name) || IsDockerJobContainer(r.name) {
			continue
		}
		if names, err := b.runnerFolders(ctx, r.name); err != nil || len(names) == 0 {
			continue
		}
		s, _ := b.home.size(r.name)
		sum += max(0, HomeLimitMB-s.mb)
	}
	return sum
}

type liveRunner struct{ container, name, ref string }

// measureRunners measures every container that holds runners, pools and Docker pairs, and gives
// the runners.
func (b *Backend) measureRunners(ctx context.Context) []liveRunner {
	var containers []string
	if rows, err := b.listPoolContainers(ctx); err == nil {
		for _, r := range rows {
			if r.state == "running" && !IsPersistentPool(r.name) && !IsDockerJobContainer(r.name) {
				containers = append(containers, r.name)
			}
		}
	}
	if pairs, err := b.listPairs(ctx); err == nil {
		for k, x := range pairs {
			if x.jobRunning {
				containers = append(containers, DockerJobName(k))
			}
		}
	}
	sort.Strings(containers)
	var out []liveRunner
	for _, c := range containers {
		names, err := b.runnerFolders(ctx, c)
		if err != nil || len(names) == 0 {
			continue
		}
		_, sizes, read := b.measureHome(ctx, c)
		var daemon int64
		if IsDockerJobContainer(c) {
			daemon = b.daemonDataMB(ctx, strings.TrimPrefix(c, DockerJobPrefix))
		}
		now := b.now()
		for _, n := range names {
			r := liveRunner{container: c, name: n, ref: c + ":" + n}
			if read {
				b.home.record(r.ref, sizes[n]+daemon, now)
			}
			out = append(out, r)
		}
	}
	return out
}

// daemonDataMB is the size of what the daemon of a pair stored, as far as its user can read it.
func (b *Backend) daemonDataMB(ctx context.Context, key string) int64 {
	res, err := b.run(ctx, "exec", DockerDaemonName(key), "sh", "-c", measureScript, "sh", DaemonData)
	if err != nil {
		return 0
	}
	for _, ln := range strings.Split(res.Stdout, "\n") {
		if kb, path, ok := strings.Cut(strings.TrimSpace(ln), "\t"); ok && path == DaemonData {
			n, _ := strconv.ParseInt(kb, 10, 64)
			return n / 1024
		}
	}
	return 0
}

// GuardDisk is one pass of the disk rules: it measures the work areas every two minutes while jobs
// run, and when the disk is almost full it stops the one job whose work area grew most in the last
// ten minutes. No job is stopped for the size of its home alone.
func (b *Backend) GuardDisk(ctx context.Context) {
	free, ok := b.diskFreeMB(ctx)
	low := ok && free < DiskStopFloorMB
	b.home.mu.Lock()
	due := b.now().Sub(b.home.measured) >= homeMeasureEvery
	if low || due {
		b.home.measured = b.now()
	}
	b.home.mu.Unlock()
	if !low && !due {
		return
	}
	runners := b.measureRunners(ctx)
	if !low {
		return
	}
	var pick *liveRunner
	var most, size int64
	for i, r := range runners {
		if b.home.stoppedWhy(r.ref) != "" || !b.runsJob(ctx, r) {
			continue
		}
		g, s := b.home.growth(r.ref)
		if pick == nil || g > most || (g == most && s > size) {
			pick, most, size = &runners[i], g, s
		}
	}
	if pick == nil {
		return
	}
	if err := b.stopJob(ctx, *pick); err != nil && !errors.Is(err, ErrNoEngine) {
		b.log("stop", "the disk is almost full and the job of "+pick.name+" could not be stopped: "+err.Error())
	}
}

// runsJob says whether the runner has a job now; a runner that waits for one is not stopped.
func (b *Backend) runsJob(ctx context.Context, r liveRunner) bool {
	res, err := b.run(ctx, "exec", r.container, "pgrep", "-f", jobDir(r.name)+"/bin/Runner.Worker")
	return err == nil && res.ExitCode == 0
}

// StoppedForDiskText is what the job log and the usage say for a job crsp stopped.
func StoppedForDiskText(machine string) string {
	return "stopped by crsp: the disk of " + machine + " was almost full"
}

func (b *Backend) machineName() string {
	if b.cfg.MachineName != "" {
		return b.cfg.MachineName
	}
	return "this machine"
}

func (b *Backend) stopJob(ctx context.Context, r liveRunner) error {
	why := StoppedForDiskText(b.machineName())
	res, err := b.run(ctx, "exec", r.container, "sh", "-c", stopJobScript, "sh", jobDir(r.name), why, strconv.Itoa(stopGraceSeconds))
	if err != nil {
		return err
	}
	if res.ExitCode != 0 {
		return fmt.Errorf("stop: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	h := &b.home
	h.mu.Lock()
	if h.stopped == nil {
		h.stopped = map[string]string{}
	}
	h.stopped[r.ref] = why
	h.mu.Unlock()
	b.log("stop", why+" ("+r.name+" in "+r.container+")")
	if IsDockerJobContainer(r.container) {
		return b.removePair(ctx, strings.TrimPrefix(r.container, DockerJobPrefix))
	}
	return nil
}
