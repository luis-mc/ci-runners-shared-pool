package container

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/lancache"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnercache"
)

// The cache service of a machine (CRSP971): one crsp-cache container, one
// network per pool with only that pool and the service on it, and one grant
// file per pool that says which repository the pool's address is and whether it
// may save. Every step is best effort: a job starts without the cache when any
// of them fails.

// Names of the cache service on the engine.
const (
	CacheContainer = "crsp-cache"
	CacheVolume    = "crsp-cache-data"
	CachePort      = 8475
	// CacheMemoryMB is the service's own memory limit.
	CacheMemoryMB = 512
	cacheDataDir  = "/data"
	cacheBin      = "/usr/local/bin/crsp"
	cacheLabel    = "crsp.cache.version"
	jobTokenLife  = 24 * time.Hour
)

// laneCaps share the 8 GiB a lane may keep (CRSP971). The Wine prefix and the
// browsers are whole installs and are left alone.
func laneCaps(d runnercache.LaneDirs) []runnercache.Cap {
	return []runnercache.Cap{
		{Name: "tool folder", Dir: d.Tools, Bytes: 2 << 30},
		{Name: "tool cache", Dir: d.ToolCache, Bytes: 2 << 30},
		{Name: "Rust build cache", Dir: d.Rust, Bytes: 4 << 30},
	}
}

// capLane brings a lane under its cap, oldest first. It runs when the lane is
// taken for a new pool container, so no container holds it. A folder that
// cannot be swept does not stop the start.
func (b *Backend) capLane(d runnercache.LaneDirs) {
	for _, c := range laneCaps(d) {
		if _, err := runnercache.Enforce(runnercache.OSFS{}, c.Dir, c.Bytes, false); err != nil {
			b.log("start", "the "+c.Name+" of a lane was not swept: "+b.redact(err.Error()))
		}
	}
}

// CacheNetwork is the network of one pool and the cache service.
func CacheNetwork(pool string) string { return "crsp-cache-" + pool }

// CacheRunArgs is the `docker run` of the service: read-only root, no
// capability, no engine socket, no published port.
func CacheRunArgs(image, version string) ([]string, error) {
	uid := strconv.Itoa(JobUID)
	a := []string{"run", "-d", "--name", CacheContainer, "--hostname", CacheContainer,
		"--user", uid + ":" + uid, "--cap-drop", CapDrop, "--security-opt", "no-new-privileges",
		"--pids-limit", "512", "--read-only", "--restart", "unless-stopped",
		"--memory", strconv.Itoa(CacheMemoryMB) + "m", "--memory-swap", strconv.Itoa(CacheMemoryMB) + "m",
		"--label", cacheLabel + "=" + version,
		"--mount", "type=volume,src=" + CacheVolume + ",dst=" + cacheDataDir,
		image, cacheBin, "cache", "serve", "--data", cacheDataDir}
	if err := CheckRunArgs(a); err != nil {
		return nil, err
	}
	return a, nil
}

type cacheRunner struct {
	tokenID string
	// confirmed: the job it took is known to run the repository's own code.
	confirmed bool
}

type poolCache struct {
	containerID, ip, repoID, repoKey string
	// tainted stays until the pool container is made again: a job of another
	// repository's code ran in it, or may have.
	tainted bool
	runners map[string]*cacheRunner
}

func (p *poolCache) grant(pool string) lancache.PoolGrant {
	g := lancache.PoolGrant{Pool: pool, IP: p.ip, RepoID: p.repoID, RepoKey: p.repoKey, Write: !p.tainted && len(p.runners) > 0}
	for _, r := range p.runners {
		g.Tokens = append(g.Tokens, r.tokenID)
		g.Write = g.Write && r.confirmed
	}
	sort.Strings(g.Tokens)
	return g
}

func (b *Backend) cacheExec(ctx context.Context, stdin string, argv ...string) (string, error) {
	args := []string{"exec"}
	if stdin != "" {
		args = append(args, "-i")
	}
	return b.stepOut(ctx, "cache service", append(append(args, CacheContainer), argv...), stdin)
}

// ensureCacheService starts the service when it is not there or not running and
// returns its signing key.
func (b *Backend) ensureCacheService(ctx context.Context, image string) ([]byte, error) {
	res, err := b.run(ctx, "inspect", "--format", `{{.State.Running}} {{index .Config.Labels "`+cacheLabel+`"}}`, CacheContainer)
	if err != nil {
		return nil, err
	}
	version := ProductVersion
	if version == "" {
		version = "dev"
	}
	f := strings.Fields(res.Stdout)
	exists := res.ExitCode == 0 && len(f) > 0
	if exists && (len(f) < 2 || f[1] != version) {
		// Another version of crsp: made again; the data stays in the volume.
		if err := b.step(ctx, "cache remove", []string{"rm", "-f", CacheContainer}, ""); err != nil {
			return nil, err
		}
		exists = false
	}
	switch {
	case !exists:
		uid := strconv.Itoa(JobUID)
		if err := b.step(ctx, "cache volume", []string{"run", "--rm", "--network", "none", "--user", "0:0",
			"--mount", "type=volume,src=" + CacheVolume + ",dst=" + cacheDataDir, image,
			"chown", uid + ":" + uid, cacheDataDir}, ""); err != nil {
			return nil, err
		}
		args, err := CacheRunArgs(image, version)
		if err != nil {
			return nil, err
		}
		if err := b.step(ctx, "cache create", args, ""); err != nil {
			return nil, err
		}
	case f[0] != "true":
		if err := b.step(ctx, "cache start", []string{"start", CacheContainer}, ""); err != nil {
			return nil, err
		}
	}
	for try := 0; ; try++ {
		if _, err = b.cacheExec(ctx, "", cacheBin, "cache", "ping"); err == nil {
			break
		}
		if try == 9 || ctx.Err() != nil {
			return nil, err
		}
		b.sleep(ctx, 300*time.Millisecond)
	}
	key, err := b.cacheExec(ctx, "", "cat", cacheDataDir+"/"+lancache.KeyFile)
	if err != nil {
		return nil, err
	}
	b.learn(strings.TrimSpace(key))
	return []byte(strings.TrimSpace(key)), nil
}

// cacheNetwork makes the network of a pool with the service on it.
func (b *Backend) cacheNetwork(ctx context.Context, pool string) error {
	n := CacheNetwork(pool)
	for _, args := range [][]string{
		{"network", "create", "--label", LabelPool + "=" + pool, n},
		{"network", "connect", "--alias", CacheContainer, n, CacheContainer},
	} {
		res, err := b.run(ctx, args...)
		if err != nil {
			return err
		}
		s := strings.ToLower(res.Stderr)
		if res.ExitCode != 0 && !strings.Contains(s, "already exists") && !strings.Contains(s, "already connected") {
			return fmt.Errorf("%s: %s", strings.Join(args[:2], " "), b.redact(strings.TrimSpace(res.Stderr)))
		}
	}
	return nil
}

// prepareCache readies the service and the pool's network before the pool is
// made. It returns the signing key, or nil when the job starts without a cache.
func (b *Backend) prepareCache(ctx context.Context, p *PoolSpec, r backend.RunnerSpec) []byte {
	if !b.cfg.CacheService || r.Pool.RepoID == "" {
		return nil
	}
	pool := PoolName(p.Owner, p.Repo)
	key, err := b.ensureCacheService(ctx, p.ImageTag)
	if err == nil {
		err = b.cacheNetwork(ctx, pool)
	}
	if err != nil {
		b.log("start", "the cache service is not available; the job starts without it: "+b.redact(err.Error()))
		// A pool that is on its cache network stays as it is.
		p.CacheNet = b.cacheNetExists(ctx, pool)
		return nil
	}
	p.CacheNet = true
	return key
}

func (b *Backend) cacheNetExists(ctx context.Context, pool string) bool {
	res, err := b.run(ctx, "network", "inspect", "--format", "{{.Name}}", CacheNetwork(pool))
	return err == nil && res.ExitCode == 0 && strings.TrimSpace(res.Stdout) == CacheNetwork(pool)
}

// grantCache records the runner in the pool's grant and returns the values its
// job uses the cache with. nil: the job runs without the cache.
func (b *Backend) grantCache(ctx context.Context, pool, repoKey string, r backend.RunnerSpec, key []byte) map[string]string {
	if key == nil {
		return nil
	}
	env, err := b.tryGrant(ctx, pool, repoKey, r, key)
	if err != nil {
		b.log("start", "no cache for runner "+r.Name+": "+b.redact(err.Error()))
		return nil
	}
	return env
}

func (b *Backend) tryGrant(ctx context.Context, pool, repoKey string, r backend.RunnerSpec, key []byte) (map[string]string, error) {
	res, err := b.run(ctx, "inspect", "--format", `{{.Id}} {{with index .NetworkSettings.Networks "`+CacheNetwork(pool)+`"}}{{.IPAddress}}{{end}}`, pool)
	if err != nil {
		return nil, err
	}
	f := strings.Fields(res.Stdout)
	if res.ExitCode != 0 || len(f) != 2 {
		return nil, fmt.Errorf("the pool has no address on its cache network")
	}
	id, err := lancache.NewTokenID()
	if err != nil {
		return nil, err
	}

	b.cacheMu.Lock()
	defer b.cacheMu.Unlock()
	if !b.cacheCleared {
		// Grants of an earlier run of the agent say nothing about now.
		if _, err := b.cacheExec(ctx, "", "sh", "-c", `mkdir -p "$1" && rm -f "$1"/*.json`, "sh", cacheDataDir+"/"+lancache.GrantDir); err != nil {
			return nil, err
		}
		b.cacheCleared = true
	}
	pc := b.cachePools[pool]
	if pc == nil || pc.containerID != f[0] {
		// A pool this agent has not seen, with a job already in it, may hold
		// anything.
		busy, err := b.otherJobs(ctx, pool, r.Name)
		if err != nil {
			return nil, err
		}
		pc = &poolCache{containerID: f[0], tainted: busy, runners: map[string]*cacheRunner{}}
		b.cachePools[pool] = pc
	}
	pc.ip, pc.repoID, pc.repoKey = f[1], r.Pool.RepoID, repoKey
	// An address belongs to one pool at a time.
	for other, o := range b.cachePools {
		if other != pool && o.ip == pc.ip {
			delete(b.cachePools, other)
			if err := b.removeGrant(ctx, other); err != nil {
				return nil, err
			}
		}
	}
	pc.runners[r.Name] = &cacheRunner{tokenID: id}
	if err := b.writeGrant(ctx, pool, pc); err != nil {
		delete(pc.runners, r.Name)
		return nil, err
	}
	token := lancache.SignJobToken(key, lancache.JobToken{ID: id, RepoID: r.Pool.RepoID, Runner: r.Name,
		Exp: b.now().Add(jobTokenLife).Unix()})
	return lancache.ServiceEnv(fmt.Sprintf("http://%s:%d", CacheContainer, CachePort), repoKey, token), nil
}

// redirectCache patches the runner copy of one job so actions/cache and
// artifacts go through the cache service, and returns the address the job
// uses for them. A runner the patch is not for is left alone and uses
// GitHub's cache.
func (b *Backend) redirectCache(ctx context.Context, pool, name string) map[string]string {
	res, err := b.run(ctx, "exec", pool, "sh", "-c", `exec "${CRSP_BIN:-`+cacheBin+`}" cache patch-runner "$1"`, "sh", jobDir(name))
	if err != nil || res.ExitCode != 0 {
		msg := strings.TrimSpace(res.Stderr)
		if err != nil {
			msg = err.Error()
		}
		b.log("start", "runner "+name+" uses GitHub's cache: "+b.redact(msg))
		return nil
	}
	base := fmt.Sprintf("http://%s:%d/", CacheContainer, CachePort)
	return map[string]string{"ACTIONS_RESULTS_URL": base}
}

// otherJobs says whether the pool holds a job folder that is not this runner's.
func (b *Backend) otherJobs(ctx context.Context, pool, name string) (bool, error) {
	res, err := b.run(ctx, "exec", pool, "ls", "-1", JobsDir)
	if err != nil {
		return false, err
	}
	if res.ExitCode != 0 {
		return false, nil // no jobs folder yet
	}
	return slices.ContainsFunc(strings.Fields(res.Stdout), func(n string) bool { return n != name }), nil
}

func (b *Backend) writeGrant(ctx context.Context, pool string, pc *poolCache) error {
	data, err := json.Marshal(pc.grant(pool))
	if err != nil {
		return err
	}
	_, err = b.cacheExec(ctx, string(data), "sh", "-c", `umask 077 && cat > "$1.tmp" && mv "$1.tmp" "$1"`, "sh",
		cacheDataDir+"/"+lancache.GrantDir+"/"+pool+".json")
	return err
}

func (b *Backend) removeGrant(ctx context.Context, pool string) error {
	_, err := b.cacheExec(ctx, "", "rm", "-f", cacheDataDir+"/"+lancache.GrantDir+"/"+pool+".json")
	return err
}

// ConfirmCacheTrust records what is known of the job a runner took. Own code
// of the repository lets its pool save once every runner of the pool is known
// so; anything else stops saves until the pool container is made again.
func (b *Backend) ConfirmCacheTrust(ctx context.Context, runner string, own bool) {
	b.cacheMu.Lock()
	defer b.cacheMu.Unlock()
	for pool, pc := range b.cachePools {
		r := pc.runners[runner]
		if r == nil {
			continue
		}
		if own {
			r.confirmed = true
		} else {
			pc.tainted = true
		}
		if err := b.writeGrant(ctx, pool, pc); err != nil {
			b.log("cache", "the grant of "+pool+" was not written: "+b.redact(err.Error()))
		}
		return
	}
}

// releaseCache revokes a runner's token. A runner that took a job nobody
// confirmed may have run anything, so its pool stops saving. It must run before
// the runner's folder is removed.
func (b *Backend) releaseCache(ctx context.Context, pool, name string) {
	b.cacheMu.Lock()
	defer b.cacheMu.Unlock()
	pc := b.cachePools[pool]
	if pc == nil || pc.runners[name] == nil {
		return
	}
	if !pc.runners[name].confirmed {
		res, err := b.run(ctx, "exec", pool, "sh", "-c", `ls "$1"/_diag/Worker_*`, "sh", jobDir(name))
		if err != nil || res.ExitCode == 0 {
			pc.tainted = true
		}
	}
	delete(pc.runners, name)
	if err := b.writeGrant(ctx, pool, pc); err != nil {
		b.log("cache", "the grant of "+pool+" was not written: "+b.redact(err.Error()))
	}
}
