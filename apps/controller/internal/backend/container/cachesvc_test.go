package container

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/lancache"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnercache"
)

// cacheFake is the engine as the cache service sees it: it keeps the grant
// files written into the crsp-cache container.
type cacheFake struct {
	calls   []string
	grants  map[string]lancache.PoolGrant
	ip      string
	podID   string
	jobs    string // `ls` of the jobs folder
	ranJob  bool
	down    bool // every call on the cache container fails
	missing bool // the cache container does not exist yet
	noPatch bool // the runner patch refuses
}

func (f *cacheFake) Detect(context.Context) (Status, error) { return Status{}, nil }
func (f *cacheFake) Command(args ...string) (sys.Command, error) {
	return sys.Command{Name: "docker", Args: args}, nil
}
func (f *cacheFake) Run(ctx context.Context, args ...string) (sys.Result, error) {
	return f.handle(sys.Command{Args: args})
}

type cacheCmd struct{ f *cacheFake }

func (c cacheCmd) Run(_ context.Context, cmd sys.Command) (sys.Result, error) {
	return c.f.handle(cmd)
}

func (f *cacheFake) handle(cmd sys.Command) (sys.Result, error) {
	line := strings.Join(cmd.Args, " ")
	f.calls = append(f.calls, line)
	switch {
	case f.down && strings.Contains(line, CacheContainer):
		return sys.Result{}, errors.New("the engine said no")
	case f.noPatch && strings.Contains(line, "patch-runner"):
		return sys.Result{ExitCode: 1, Stderr: "no patch"}, nil
	case strings.HasPrefix(line, "inspect --format {{.State.Running}}"):
		if f.missing {
			return sys.Result{ExitCode: 1, Stderr: "no such object"}, nil
		}
		return sys.Result{Stdout: "true dev\n"}, nil
	case strings.HasPrefix(line, "inspect --format {{.Id}}"):
		return sys.Result{Stdout: f.podID + " " + f.ip + "\n"}, nil
	case strings.Contains(line, "cat /data/key"):
		return sys.Result{Stdout: "test-signing-material\n"}, nil
	case strings.Contains(line, "/data/grants/") && strings.Contains(line, "cat >"):
		var g lancache.PoolGrant
		if err := json.Unmarshal([]byte(cmd.Stdin), &g); err != nil {
			return sys.Result{}, err
		}
		f.grants[g.Pool] = g
	case strings.Contains(line, "ls -1 "+JobsDir):
		return sys.Result{Stdout: f.jobs}, nil
	case strings.Contains(line, "_diag/Worker_"):
		if !f.ranJob {
			return sys.Result{ExitCode: 2}, nil
		}
	}
	return sys.Result{}, nil
}

func cacheBackend(f *cacheFake) *Backend {
	b := &Backend{eng: f, cfg: Config{CacheService: true}, cachePools: map[string]*poolCache{}}
	b.d.Cmd = cacheCmd{f}
	return b
}

func cacheSpec(name string) backend.RunnerSpec {
	r := backend.RunnerSpec{ID: "r_" + name, Name: name}
	r.Pool.RepoID = "42"
	return r
}

func startCached(t *testing.T, b *Backend, name string) map[string]string {
	t.Helper()
	p := &PoolSpec{Owner: "Acme", Repo: "app", ImageTag: "crsp-pool:k"}
	key := b.prepareCache(context.Background(), p, cacheSpec(name))
	if key == nil || !p.CacheNet {
		t.Fatal("the cache was not prepared")
	}
	env := b.grantCache(context.Background(), PoolName("Acme", "app"), "acme__app", cacheSpec(name), key)
	if env == nil {
		t.Fatal("no cache values for the job")
	}
	return env
}

func TestCacheGrantSavesOnlyWhenEveryRunnerRunsOwnCode(t *testing.T) {
	ctx := context.Background()
	f := &cacheFake{grants: map[string]lancache.PoolGrant{}, ip: "172.30.0.3", podID: "aaa"}
	b := cacheBackend(f)
	pool := PoolName("Acme", "app")

	env := startCached(t, b, "one")
	if f.grants[pool].Write {
		t.Fatal("a runner with no known job may not save")
	}
	if !strings.HasPrefix(env[lancache.EnvNpmRegistry], "http://crsp-cache:8475/pkg/npm/acme__app/") {
		t.Fatalf("npm registry = %q", env[lancache.EnvNpmRegistry])
	}
	b.ConfirmCacheTrust(ctx, "one", true)
	if !f.grants[pool].Write || f.grants[pool].RepoID != "42" || f.grants[pool].IP != "172.30.0.3" {
		t.Fatalf("grant = %+v", f.grants[pool])
	}
	// A second runner whose job is not known yet stops saves.
	startCached(t, b, "two")
	if f.grants[pool].Write || len(f.grants[pool].Tokens) != 2 {
		t.Fatalf("grant = %+v", f.grants[pool])
	}
	// It turns out to run a fork: no save until the pool is made again.
	b.ConfirmCacheTrust(ctx, "two", false)
	b.releaseCache(ctx, pool, "two")
	if f.grants[pool].Write || len(f.grants[pool].Tokens) != 1 {
		t.Fatalf("after the fork job: %+v", f.grants[pool])
	}
	f.podID = "bbb"
	startCached(t, b, "three")
	b.ConfirmCacheTrust(ctx, "three", true)
	if !f.grants[pool].Write {
		t.Fatalf("a new pool container saves again: %+v", f.grants[pool])
	}
}

func TestCacheGrantAfterAnUnconfirmedJob(t *testing.T) {
	ctx := context.Background()
	pool := PoolName("Acme", "app")
	for _, ran := range []bool{true, false} {
		f := &cacheFake{grants: map[string]lancache.PoolGrant{}, ip: "172.30.0.3", podID: "aaa", ranJob: ran}
		b := cacheBackend(f)
		startCached(t, b, "one")
		b.releaseCache(ctx, pool, "one")
		startCached(t, b, "two")
		b.ConfirmCacheTrust(ctx, "two", true)
		if f.grants[pool].Write == ran {
			t.Fatalf("ran a job %v: write = %v", ran, f.grants[pool].Write)
		}
	}
	// After an agent restart a pool that already holds a job does not save.
	f := &cacheFake{grants: map[string]lancache.PoolGrant{}, ip: "172.30.0.3", podID: "aaa", jobs: "other\nthree\n"}
	b := cacheBackend(f)
	startCached(t, b, "three")
	b.ConfirmCacheTrust(ctx, "three", true)
	if f.grants[pool].Write {
		t.Fatal("a pool with an unknown job may not save")
	}
	if !slices.ContainsFunc(f.calls, func(c string) bool { return strings.Contains(c, "rm -f") && strings.Contains(c, "/data/grants") }) {
		t.Fatal("old grants are not cleared")
	}
}

func TestCacheServiceDownDoesNotStopTheStart(t *testing.T) {
	f := &cacheFake{grants: map[string]lancache.PoolGrant{}, down: true}
	b := cacheBackend(f)
	p := &PoolSpec{Owner: "Acme", Repo: "app", ImageTag: "crsp-pool:k"}
	if key := b.prepareCache(context.Background(), p, cacheSpec("one")); key != nil {
		t.Fatal("a key with no service")
	}
	if env := b.grantCache(context.Background(), PoolName("Acme", "app"), "acme__app", cacheSpec("one"), nil); env != nil {
		t.Fatalf("values with no service: %v", env)
	}
}

func TestCacheServiceRunArgsAndPoolNetwork(t *testing.T) {
	f := &cacheFake{grants: map[string]lancache.PoolGrant{}, missing: true}
	b := cacheBackend(f)
	p := &PoolSpec{Owner: "Acme", Repo: "app", ImageTag: "crsp-pool:k"}
	b.prepareCache(context.Background(), p, cacheSpec("one"))
	i := slices.IndexFunc(f.calls, func(c string) bool { return strings.HasPrefix(c, "run -d --name crsp-cache ") })
	if i < 0 {
		t.Fatalf("the service was not made: %v", f.calls)
	}
	run := f.calls[i]
	for _, want := range []string{"--read-only", "--cap-drop ALL", "--memory 512m", "crsp cache serve"} {
		if !strings.Contains(run, want) {
			t.Errorf("run args miss %q: %s", want, run)
		}
	}
	for _, no := range []string{" -p ", "--publish", "docker.sock", "--privileged"} {
		if strings.Contains(run, no) {
			t.Errorf("run args hold %q: %s", no, run)
		}
	}
	args, err := RunArgs(*p)
	if err != nil {
		t.Fatal(err)
	}
	n := slices.Index(args, "--network")
	if n < 0 || args[n+1] != CacheNetwork(PoolName("Acme", "app")) {
		t.Fatalf("the pool is not on its own network: %v", args)
	}
	if CacheNetwork(PoolName("Acme", "app")) == CacheNetwork(PoolName("Acme", "web")) {
		t.Fatal("two pools share a network")
	}
}

func TestLaneCapsShareEightGiB(t *testing.T) {
	d := runnercache.LaneFor(t.TempDir(), "42", 1)
	var total int64
	for _, c := range laneCaps(d) {
		total += c.Bytes
	}
	if total != 8<<30 {
		t.Fatalf("a lane may keep %d bytes", total)
	}
	cacheBackend(&cacheFake{}).capLane(d) // missing folders are an empty cache
}

func TestRedirectCacheOnlyForAPatchedRunner(t *testing.T) {
	f := &cacheFake{}
	env := cacheBackend(f).redirectCache(context.Background(), "p", "one")
	if env["ACTIONS_RESULTS_URL"] != "http://crsp-cache:8475/" {
		t.Fatalf("env = %v", env)
	}
	f.noPatch = true
	if env := cacheBackend(f).redirectCache(context.Background(), "p", "one"); env != nil {
		t.Fatalf("an unknown runner was redirected: %v", env)
	}
}

// The runner patch is on the job's own runner copy: it comes after the copy is
// made, and its address is what the runner starts with.
func TestStartPatchesTheRunnerCopyBeforeItStarts(t *testing.T) {
	r := newRig(t, func(c *Config) { c.CacheService = true })
	sp := r.spec("job-1", "demo", r.image())
	sp.Pool.RepoID = "42"
	if _, err := r.b.Start(context.Background(), sp, backend.StartConfig{JITConfig: jitSecret}); err != nil {
		t.Fatal(err)
	}
	at := func(part string) int {
		return slices.IndexFunc(r.f.calls, func(c string) bool { return strings.Contains(c, part) })
	}
	copied, patched, started := at(`cp -a "$2/." "$1/"`), at("patch-runner"), at("ACTIONS_RESULTS_URL=http://crsp-cache:8475/")
	if copied < 0 || patched <= copied || started <= patched {
		t.Fatalf("copy %d, patch %d, start %d %v\n%s", copied, patched, started, r.logs, r.f.text())
	}
}
