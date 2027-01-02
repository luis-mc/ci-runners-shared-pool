package container

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// The budget and the sweep of Docker jobs (runners R5.234, R5.235, machines R5.54).
//
// A pair is one holder of the machine's pool share. Before it starts, crsp adds up the limits of every
// live crsp container: when the pair does not fit, it first lowers and then removes idle pool
// containers (a rebuild is cheap), and only then makes the job wait. A pool container that blocks the
// pair for 5 minutes takes no new runner until the pair has started. Disk is checked at the start (10 GB
// free) and by the pool watch (below 5 GB the pair is removed).

const (
	// PairStartFloorMB is the free disk below which no pair starts; PairWatchFloorMB the free disk
	// below which the watch removes a pair that runs.
	PairStartFloorMB int64 = 10 * 1024
	PairWatchFloorMB int64 = 5 * 1024
	// PairIdleGrace is how long a pair may have no Runner.Listener before the watch removes it.
	PairIdleGrace = 5 * time.Minute
	// PairDrainAfter is how long a pair waits for memory before the pool container that blocks it stops
	// taking new runners.
	PairDrainAfter = 5 * time.Minute
	// pairWaitStale is how long after its last try a waiting pair no longer holds a drain.
	pairWaitStale = 3 * time.Minute
)

// pairState is what the backend remembers about pairs between calls.
type pairState struct {
	mu        sync.Mutex
	starting  map[string]bool      // keys whose start has not ended: the watch leaves them alone
	idleSince map[string]time.Time // key -> since when its runner is gone
	waitSince map[string]time.Time // key -> first time its start had to wait
	lastTry   map[string]time.Time // key -> last time its start had to wait
	drained   map[string]bool      // pool containers drained because a pair waits
}

func (p *pairState) markStarting(key string, on bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.starting == nil {
		p.starting = map[string]bool{}
	}
	if on {
		p.starting[key] = true
	} else {
		delete(p.starting, key)
	}
}

func (p *pairState) isStarting(key string) bool {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.starting[key]
}

// poolIdle says whether a pool container runs no job and has no runner folder.
func (b *Backend) poolIdle(ctx context.Context, name string) bool {
	if busy, err := b.busy(ctx, name); err != nil || busy {
		return false
	}
	res, err := b.run(ctx, "exec", name, "ls", "-1", JobsDir)
	if err != nil || res.ExitCode != 0 {
		return false
	}
	return strings.TrimSpace(res.Stdout) == ""
}

// liveLimitsMB adds up the memory limits of every crsp container of this engine: the pools and the
// pairs. A container with no limit adds 0; the share is a cap, not a count of unlimited containers.
func (b *Backend) liveLimitsMB(ctx context.Context) (int, error) {
	names, err := b.repoPoolNames(ctx)
	if err != nil {
		return 0, err
	}
	for _, k := range b.liveDockerJobs(ctx) {
		names = append(names, DockerJobName(k))
		if exists, _, _, err := b.poolState(ctx, DockerDaemonName(k)); err == nil && exists {
			names = append(names, DockerDaemonName(k))
		}
	}
	sum := 0
	for _, n := range names {
		_, mem, err := b.currentLimits(ctx, n)
		if err != nil {
			return 0, err
		}
		sum += mem
	}
	return sum, nil
}

// removeIdlePool deletes an idle pool container and gives its CPUs back.
func (b *Backend) removeIdlePool(ctx context.Context, name string) bool {
	if !b.poolIdle(ctx, name) || b.foreign(ctx, "inspect", name) {
		return false
	}
	res, err := b.run(ctx, "rm", "-f", name)
	if err != nil || (res.ExitCode != 0 && !noSuchContainer(res.Stderr)) {
		return false
	}
	b.unpin(name)
	b.removeHome(ctx, name)
	return true
}

// admitPair decides whether a pair of need MB fits in the machine's share now. It lowers the pools to
// part, removes idle pools while the sum is too big, and returns a WaitError when nothing more can be
// freed. The caller holds b.mu. A disk under the start floor is a DiskLowError.
func (b *Backend) admitPair(ctx context.Context, key string, share, part Limits, needMB int) error {
	if free, ok := b.diskFreeMB(ctx); ok && free < PairStartFloorMB {
		return &DiskLowError{Reason: fmt.Sprintf("the disk has %d GB free; a Docker job needs at least %d GB, so it does not start", free/1024, PairStartFloorMB/1024)}
	}
	if share.MemoryMB <= 0 {
		return nil
	}
	pools, err := b.repoPoolNames(ctx)
	if err != nil {
		return nil // an engine that cannot be read starts nothing else either; the start fails later with its error
	}
	for _, p := range pools {
		b.lowerPool(ctx, p, part)
	}
	for {
		used, err := b.liveLimitsMB(ctx)
		if err != nil || used+needMB <= share.MemoryMB {
			b.clearPairWait(key)
			return nil
		}
		removed := false
		sort.Strings(pools)
		for i, p := range pools {
			if b.removeIdlePool(ctx, p) {
				b.logMadeRoom(p)
				pools = append(pools[:i], pools[i+1:]...)
				removed = true
				break
			}
		}
		if !removed {
			return b.pairMustWait(key, pools, used, needMB, share.MemoryMB)
		}
	}
}

// pairMustWait records the wait and, after PairDrainAfter, drains the pool containers that block it.
func (b *Backend) pairMustWait(key string, pools []string, usedMB, needMB, shareMB int) error {
	now := b.now()
	p := &b.pairs
	p.mu.Lock()
	if p.waitSince == nil {
		p.waitSince, p.lastTry, p.drained = map[string]time.Time{}, map[string]time.Time{}, map[string]bool{}
	}
	if _, ok := p.waitSince[key]; !ok {
		p.waitSince[key] = now
	}
	p.lastTry[key] = now
	late := now.Sub(p.waitSince[key]) >= PairDrainAfter
	if late {
		for _, n := range pools {
			if !b.draining[n] {
				b.draining[n] = true
				p.drained[n] = true
			}
		}
	}
	p.mu.Unlock()
	why := fmt.Sprintf("a Docker job needs %d MB of the pool share and %d of %d MB are in use by pool containers that run jobs", needMB, usedMB, shareMB)
	if late {
		why += "; those pool containers take no new runner until it starts"
	}
	return &backend.WaitError{Reason: why}
}

// clearPairWait forgets the wait of a key and undoes the drain when no other pair waits.
func (b *Backend) clearPairWait(key string) {
	p := &b.pairs
	p.mu.Lock()
	defer p.mu.Unlock()
	delete(p.waitSince, key)
	delete(p.lastTry, key)
	if len(p.waitSince) == 0 {
		for n := range p.drained {
			delete(b.draining, n)
		}
		p.drained = nil
	}
}

// releaseStaleDrains lets pool containers take runners again when no pair has waited for a while (the
// job was cancelled and its start never came back). It takes b.mu itself.
func (b *Backend) releaseStaleDrains(now time.Time) {
	p := &b.pairs
	p.mu.Lock()
	for k, t := range p.lastTry {
		if now.Sub(t) > pairWaitStale {
			delete(p.lastTry, k)
			delete(p.waitSince, k)
		}
	}
	empty := len(p.waitSince) == 0
	drained := p.drained
	if empty {
		p.drained = nil
	}
	p.mu.Unlock()
	if empty && len(drained) > 0 {
		b.mu.Lock()
		for n := range drained {
			delete(b.draining, n)
		}
		b.mu.Unlock()
	}
}

// pairRow is one pair as the watch lists it.
type pairRow struct {
	key        string
	jobExists  bool
	jobRunning bool
	daemon     bool
}

// listPairs reads the pair containers of this engine, grouped by key.
func (b *Backend) listPairs(ctx context.Context) (map[string]*pairRow, error) {
	res, err := b.run(ctx, "ps", "-a", "--filter", "label="+LabelDockerJob, "--format", "{{.Names}}\t{{.State}}")
	if err != nil {
		return nil, err
	}
	if res.ExitCode != 0 {
		return nil, fmt.Errorf("docker ps: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	out := map[string]*pairRow{}
	row := func(k string) *pairRow {
		if out[k] == nil {
			out[k] = &pairRow{key: k}
		}
		return out[k]
	}
	for _, r := range ParsePoolList(res.Stdout) {
		switch {
		case strings.HasPrefix(r.name, DockerJobPrefix):
			x := row(strings.TrimPrefix(r.name, DockerJobPrefix))
			x.jobExists, x.jobRunning = true, r.state == "running"
		case strings.HasPrefix(r.name, DockerDaemonPrefix):
			row(strings.TrimPrefix(r.name, DockerDaemonPrefix)).daemon = true
		}
	}
	return out, nil
}

// hasListener says whether the runner process of a pair still lives.
func (b *Backend) hasListener(ctx context.Context, jobName string) (bool, error) {
	res, err := b.run(ctx, "exec", jobName, "pgrep", "-f", "Runner.Listener")
	if err != nil {
		return true, err
	}
	switch res.ExitCode {
	case 0:
		return true, nil
	case 1:
		return false, nil
	}
	return true, fmt.Errorf("cannot read the runner of %s: exit %d", jobName, res.ExitCode)
}

// WatchPairs is the pair part of a watch pass: it removes a pair that is half made, stopped (after a
// Docker, WSL or machine restart), without a runner for PairIdleGrace, or on a disk under the floor.
// A pair whose start has not ended is left alone. It returns the keys it removed, with the reasons.
func (b *Backend) WatchPairs(ctx context.Context) (removed map[string]string, err error) {
	now := b.now()
	b.releaseStaleDrains(now)
	pairs, err := b.listPairs(ctx)
	if err != nil {
		return nil, err
	}
	lowDisk := false
	if free, ok := b.diskFreeMB(ctx); ok && free < PairWatchFloorMB {
		lowDisk = true
	}
	removed = map[string]string{}
	p := &b.pairs
	var keys []string
	for k := range pairs {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	live := map[string]bool{}
	for _, k := range keys {
		x := pairs[k]
		if p.isStarting(k) {
			live[k] = true
			continue
		}
		why := ""
		switch {
		case !x.jobExists || !x.daemon:
			why = "the pair was half made"
		case !x.jobRunning:
			why = "the pair was stopped, for example by a restart of Docker, WSL or the machine"
		case lowDisk:
			why = "the disk is below " + fmt.Sprint(PairWatchFloorMB/1024) + " GB free"
		default:
			has, lerr := b.hasListener(ctx, DockerJobName(k))
			p.mu.Lock()
			if p.idleSince == nil {
				p.idleSince = map[string]time.Time{}
			}
			if lerr != nil || has {
				delete(p.idleSince, k)
				live[k] = true
			} else if since, ok := p.idleSince[k]; !ok {
				p.idleSince[k] = now
				live[k] = true
			} else if now.Sub(since) >= PairIdleGrace {
				why = "its runner ended " + fmt.Sprint(int(now.Sub(since).Minutes())) + " minutes ago and nobody cleaned up"
			} else {
				live[k] = true
			}
			p.mu.Unlock()
		}
		if why == "" {
			continue
		}
		if x.jobExists && b.foreign(ctx, "inspect", DockerJobName(k)) {
			continue // the pair of another controller (CRSP979)
		}
		if rerr := b.removePair(context.WithoutCancel(ctx), k); rerr != nil && !errors.Is(rerr, ErrNoEngine) {
			b.log("watch", "could not remove the Docker pair "+k+": "+rerr.Error())
			continue
		}
		removed[k] = why
		b.log("watch", "removed the Docker pair "+DockerJobName(k)+": "+why)
	}
	p.mu.Lock()
	for k := range p.idleSince {
		if !live[k] {
			delete(p.idleSince, k)
		}
	}
	p.mu.Unlock()
	return removed, nil
}

// AdoptPairs gives the CPU sets of the pairs that live back to the allocator, after the agent restarted.
// A pair with no cpuset holds none.
func (b *Backend) adoptPairs(ctx context.Context) []string {
	if b.cpus == nil {
		return nil
	}
	pairs, err := b.listPairs(ctx)
	if err != nil {
		return nil
	}
	var bad []string
	for k, x := range pairs {
		if !x.jobExists {
			continue
		}
		r, err := b.run(ctx, "inspect", "--format", `{{.HostConfig.CpusetCpus}}`, DockerJobName(k))
		if err != nil || r.ExitCode != 0 {
			continue
		}
		if err := b.cpus.Adopt(DockerJobName(k), strings.TrimSpace(r.Stdout)); err != nil {
			bad = append(bad, err.Error())
		}
	}
	return bad
}
