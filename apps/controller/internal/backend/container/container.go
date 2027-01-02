package container

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"maps"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/config"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/lancache"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry/builds"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/sizelabel"
	"github.com/luis-mc/ci-runners-shared-pool/images"
)

// Errors of the pool lifecycle.
var (
	// ErrDraining means the pool takes no new runner while it waits to swap its
	// image. The controller asks again after the swap (runners R5.35, R6.4).
	ErrDraining = errors.New("the pool container is draining for an image swap; no new runner starts")
	// ErrNeedsJIT is returned when a runner is started with a registration
	// token: a container runner is ephemeral and takes a JIT config (R5.25).
	ErrNeedsJIT = errors.New("a container runner is ephemeral and needs a JIT config")
)

// Config is what the backend is built with.
type Config struct {
	// Dockerfile and BuildContext build the base image (images/linux-base)
	// from a folder that is already there. They win over Assets.
	Dockerfile   string
	BuildContext string
	// Assets holds the image files (the images/ folder of the repository,
	// embedded in the binary). Before a build they are written to a folder of
	// their own under BuildRoot, with the crsp binary, and removed after it
	// (runners R5.33, open question 36).
	Assets    fs.FS
	BuildRoot string
	// BaseName names the base image in the image key.
	BaseName string
	// BaseRef and BaseDigest are the pinned base image of the build files. With a
	// digest the image key is the registry's key (registry R5.21) and the built
	// image carries the labels of R5.7.
	BaseRef, BaseDigest string
	// Pins are the pinned tool versions in the image key, such as the Actions
	// runner (runners R5.33, R5.37).
	Pins map[string]string
	// Limits are the caps of a pool container when the runner spec carries
	// none; the pool size of the machine in the spec wins (runners R5.27).
	Limits Limits
	// KVM is true when the machine allows /dev/kvm for the pool and the agent
	// checked it works (runners R5.27, R5.41).
	KVM bool
	// CrspHostPath is the agent's linux binary for the read-only mount.
	CrspHostPath string
	// CacheService runs the machine's crsp-cache container and gives jobs its
	// addresses (CRSP971).
	CacheService bool
	// LinuxCrsp gives the crsp binary the Linux image copies, for arch
	// ("amd64" or "arm64"), when CrspHostPath is empty (OPS60, registry R5.82).
	// DefaultConfig sets it; nil means the agent's own file, which is still
	// checked to be a Linux ELF of that arch.
	LinuxCrsp func(ctx context.Context, arch string) (string, error)
	// PublishedBase gives the reference of the Linux base image the release
	// published for arch (IMG9, D218), or "" when there is none (a dev build).
	// The build pulls it and builds only the layers on top; when the pull fails
	// it builds the base itself. DefaultConfig sets it from ProductVersion.
	PublishedBase func(arch string) string
	// PublishedDockerd gives the reference of the per-job Docker daemon image the release published
	// for arch (runners R5.232), or "" when there is none. A machine with the default runner id range
	// pulls it; any other builds the image from the files in the binary.
	PublishedDockerd func(arch string) string
	// RunnerIDRange is CRSP_RUNNER_ID_RANGE ("low-high"); empty is 64000-64999. The daemon image holds
	// a user and a block of subordinate ids for each uid of it.
	RunnerIDRange string
	// RegistryMirror gives the mirror address passed to the daemon of a job; nil reads the engine's own.
	RegistryMirror func(ctx context.Context) string
	// HostKernel says the engine runs on the kernel of this machine (native Linux), so the probe may read
	// HostFile (default: the file) and HostExists to name a cause.
	HostKernel bool
	HostFile   func(path string) string
	HostExists func(path string) bool
	// VMImageMirror is CRSP_VM_IMAGE_MIRROR: passed to every job so `crsp vm`
	// downloads from the mirror (operations R5.96). New takes it from the
	// deps' addresses when empty.
	VMImageMirror string
	// CacheRoot is the machine's cache folder; the lanes of every repository
	// live under it (caches R5.43). Empty means no pool takes a lane.
	CacheRoot string
	// CacheRootOld is the folder earlier versions used; it is moved to CacheRoot at the first lane (CRSP858).
	CacheRootOld string
	// CacheGrant gives the icacls calls that let Docker Desktop's account use CacheRoot (Windows); nil on other systems.
	CacheGrant func(root, user string, recurse bool) []sys.Command
	// CacheUser finds the account Docker Desktop runs as (Windows); nil finds nobody.
	CacheUser func(ctx context.Context, c sys.Commands) (user, why string)
	// ToolCacheRoot is the machine's shared tool cache folder (caches R5.63);
	// every pool container mounts it. Empty means none is mounted.
	ToolCacheRoot string
	// KVMProbe reads /dev/kvm; nil means the machine has none to give. The
	// device is passed only when the pool has the kvm layer (runners R5.41).
	KVMProbe func() KVMFacts
	// KVMWaitInterval and KVMWaitBound bound the wait for /dev/kvm (defaults
	// 2 s and 60 s).
	KVMWaitInterval, KVMWaitBound time.Duration
	// OpenSecrets opens the store of the Postgres passwords; Database replaces
	// the whole Postgres (tests). With neither, a repository that declares a
	// database cannot start (ErrNoDatabase).
	OpenSecrets func(ctx context.Context) (secrets.Store, error)
	Database    func(ctx context.Context, pool string) (Database, error)
	// Services replaces the runtime of the job services (tests).
	Services func(pool string) *jobsvc.Runtime
	// CPUBudget is how many logical CPUs the pool may pin to containers
	// (machines R5.54, R5.58). With it a pool container with a CPU limit gets
	// a cpuset of its own, never shared with another pool container. 0: no
	// pinning, as before.
	CPUBudget int
	// IDs gives the pool container its persistent uid/gid (runners R5.72). Nil
	// keeps the fixed JobUID.
	IDs backend.IDSource
	// StopGrace is the time `docker stop` gives the idle container.
	StopGrace time.Duration
	// Controller is the agent link for the image registry (registry R5.13).
	// Nil uses Link, which the agent sets; a controller that is not Available
	// keeps the old behaviour (a local build, no push).
	Controller Controller
	// RegistryRequest tells the registry which key, arch and job an image is
	// for; nil gives the key details of the image when BaseDigest is set, else
	// the backend asks with its own key alone.
	RegistryRequest func(spec backend.ImageSpec) RegistryRequest
	// ControllerCA gives the PEM of the controller's CA certificate for a
	// registry host:port; the engine is made to trust it before the first pull
	// or push there (registry R5.12). FetchControllerCA is the usual source.
	// Nil leaves the engine's trust as it is.
	ControllerCA func(ctx context.Context, registryHost string) ([]byte, error)
	// HostOS and HomeDir place the engine CA folder; empty is the running
	// system and the home of the user (tests set them).
	HostOS, HomeDir string
	// Now is the clock of the wait and the progress lines; nil is time.Now.
	Now func() time.Time
	// Builds keeps each image build as a record and reports its progress
	// (registry R5.68, R5.69). Nil: the build streams to the log only.
	Builds builds.Sink
	// MachineID names this machine in the build records.
	MachineID string
	// BuildCores is the logical cores of the machine; a build uses half of them
	// while jobs run (RES19 decision D20). 0 takes the count of the host.
	BuildCores int
	// BuildHash is the hash of the image build files; empty takes it from
	// Assets (or Dockerfile) when the backend is made (IMG6).
	BuildHash string
	// DiskFree gives the free disk of the machine in MB; nil applies no disk
	// rule. DataRootFree reads the disk of the engine's data folder when the engine runs on this
	// kernel; InsideDisk also reads the disk from inside a pool container (an engine in a virtual
	// machine). MachineName names this machine in the words of a wait or a stop.
	DataRootFree func(dir string) (int64, error)
	InsideDisk   bool
	MachineName  string
	// DiskFloorMB: no image is built below it (default 8 GiB).
	// DiskBudgetPercent: the images take at most this share of the disk
	// (default 20). KeepImages is how many images per OS stay (default 3).
	DiskFree          func(ctx context.Context) (int64, error)
	DiskFloorMB       int64
	DiskBudgetPercent int
	KeepImages        int
	// DNS says which resolvers a pool container gets when the engine's own
	// fails for a probe name (CRSP719).
	DNS DNSConfig
}

// Backend is the container backend. One pool container per repository holds
// the ephemeral runners of its jobs.
type Backend struct {
	d   sys.Deps
	eng Engine
	cfg Config

	cacheReady atomic.Bool // the cache folder is made, moved and writable (cacheroot.go)
	wedged     atomic.Bool // the pool container does not answer (OPS120, wedge.go)
	// wedgeProbe and wedgeProbeFor replace the probe and its limit in tests.
	wedgeProbe    func(ctx context.Context, name string) (sys.Result, error)
	wedgeProbeFor time.Duration

	pairs     pairState  // Docker jobs (runners R5.234)
	probe     probeState // the test daemon per engine version (runners R5.236)
	mu        sync.Mutex
	draining  map[string]bool   // pool name -> a swap waits for idle
	dbRunners map[string]string // runner ref -> runner id, for runners that got a database
	// The grants of the cache service (CRSP971). cacheMu guards them.
	cacheMu      sync.Mutex
	cachePools   map[string]*poolCache
	cacheCleared bool
	owners       runners.MemoryRoleOwners
	cpus         *CPUAllocator   // nil when the config has no CPU budget
	pushWG       sync.WaitGroup  // background pushes to staging (registry R5.16)
	caDone       map[string]bool // registry hosts whose engine CA is installed (registry R5.12)
	// buildGate lets one image build run at a time on this machine (decision D20).
	buildGate *builds.Gate
	// psync is the state of the scripts check of the persistent pool (runners R5.154).
	psync persistentSync
	// buildHash is the hash of the build files, part of every image key (IMG6).
	buildHash string
	// protMu guards protected: image keys a prune must not delete, such as a
	// build aside that waits for its swap (IMG7).
	protMu    sync.Mutex
	protected map[string]int
	// rec is the image reconciler state of this machine (IMG7).
	rec reconcileState
	// building and failed are what the Images page shows of builds (IMG9): the
	// builds that run now (key -> start) and the last failure of a key.
	building map[string]time.Time
	failed   map[string]failedBuild
	// forceRebuild is set for the keys the owner asked to rebuild now.
	forceRebuild map[string]bool
	// watch is what the pool watch remembers between passes (OPS104).
	watch poolWatch
	// home is what is known about the work areas (CRSP967).
	home homeState
}

type failedBuild struct {
	At  time.Time
	Err string
}

var _ backend.Backend = (*Backend)(nil)

// New builds the backend over an engine.
func New(d sys.Deps, eng Engine, cfg Config) *Backend {
	if cfg.StopGrace <= 0 {
		cfg.StopGrace = 30 * time.Second
	}
	if cfg.VMImageMirror == "" {
		cfg.VMImageMirror = d.Addresses.VMImageMirror
	}
	b := &Backend{d: d, eng: eng, cfg: cfg, draining: map[string]bool{}, dbRunners: map[string]string{}, cachePools: map[string]*poolCache{}, buildGate: builds.NewGate(), protected: map[string]int{}}
	b.buildHash = buildHashOf(cfg)
	if b.cfg.RegistryRequest == nil {
		b.cfg.RegistryRequest = b.imageDetails
	}
	if cfg.CPUBudget > 0 {
		b.cpus = NewCPUAllocator(cfg.CPUBudget)
	}
	return b
}

// Name implements backend.Backend.
func (b *Backend) Name() backend.Name { return backend.Docker }

// Detect implements backend.Backend. It reads the engine and edits nothing.
func (b *Backend) Detect(ctx context.Context) (backend.Support, error) {
	st, err := b.eng.Detect(ctx)
	if err != nil {
		return backend.Support{}, err
	}
	return backend.Support{Name: backend.Docker, Present: st.Present, Usable: st.Usable, Version: st.Version,
		Reason: st.Reason, Isolation: backend.IsolationContainer, OS: []string{"linux"}}, nil
}

var safeName = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`)

// ownerRepo reads owner and repo from https://github.com/<owner>/<repo>. A
// container pool belongs to one repository, so an organization URL is refused.
func ownerRepo(url string) (owner, repo string, err error) {
	u := strings.TrimSuffix(strings.TrimPrefix(strings.TrimPrefix(url, "https://"), "http://"), "/")
	parts := strings.Split(u, "/")
	if len(parts) != 3 || parts[1] == "" || parts[2] == "" {
		return "", "", fmt.Errorf("a pool container belongs to one repository; %q is not a repository URL", url)
	}
	return parts[1], parts[2], nil
}

func jobDir(name string) string { return JobsDir + "/" + name }

// runnerScript reads the JIT config from its one line of standard input, then
// starts the runner in the background with the config in the environment of
// that one process only. The config is in no file, no argument and no
// container setting, so `ps`, `docker inspect` and the disk never show it. The
// runner binary takes the config as `--jitconfig` or in its own environment;
// the second is the one that stays out of a process list.
//
// The script then waits up to three seconds for the process. A runner that is
// gone by then (Permission denied, a missing file, a crash at once) makes the
// script print `crsp-runner-exit=<code>` on standard error and exit with
// runnerDiedExit, so a runner that cannot start is no longer silent (CRSP844).
const runnerScript = `IFS= read -r c || exit 1; test -n "$c" || exit 1; ACTIONS_RUNNER_INPUT_JITCONFIG="$c" nohup ./run.sh >runner.log 2>&1 </dev/null & p=$!; i=0; while [ "$i" -lt 6 ]; do kill -0 "$p" 2>/dev/null || break; sleep 0.5; i=$((i+1)); done; if kill -0 "$p" 2>/dev/null; then exit 0; fi; wait "$p"; echo "` + runnerExitKey + `$?" >&2; exit ` + runnerDiedExit

// runnerDiedExit is the exit code of runnerScript when ./run.sh ended within
// its first three seconds.
const runnerDiedExit = "97"

const runnerDiedCode = 97

// runnerExitKey prefixes the exit code of ./run.sh in the script's standard error.
const runnerExitKey = "crsp-runner-exit="

// Start implements backend.Backend: it makes sure the pool container of the
// repository runs, gives the runner its own folder, hands the JIT config over
// on standard input only (github-integration R5.40), and starts the runner. The runner
// takes one job and exits (runners R5.25).
func (b *Backend) Start(ctx context.Context, r backend.RunnerSpec, cfg backend.StartConfig) (backend.Handle, error) {
	if cfg.JITConfig == "" && cfg.Registration != "" && r.Container {
		return b.StartPersistent(ctx, r, cfg)
	}
	b.learn(cfg.JITConfig, cfg.Registration, cfg.Removal)
	if cfg.JITConfig == "" {
		return backend.Handle{}, ErrNeedsJIT
	}
	if r.OS != "" && r.OS != "linux" {
		return backend.Handle{}, fmt.Errorf("the container backend runs Linux jobs only, not %s", r.OS)
	}
	if !safeName.MatchString(r.Name) {
		return backend.Handle{}, fmt.Errorf("runner name %q cannot be used in a container", r.Name)
	}
	owner, repo, err := ownerRepo(r.GitHubURL)
	if err != nil {
		return backend.Handle{}, err
	}
	if WantsDockerPair(r) {
		return b.startDockerJob(ctx, r, cfg)
	}
	r = applyNeed(r)
	pool := PoolName(owner, repo)
	h := backend.Handle{RunnerID: r.ID, Ref: pool + ":" + r.Name}

	b.mu.Lock()
	defer b.mu.Unlock()
	if b.draining[pool] {
		return h, ErrDraining
	}
	if iso, err := ParseIsolation(r.Pool.Isolation); err != nil {
		return h, err
	} else if iso == IsolationHyperV {
		if err := b.ProbeHyperV(ctx); err != nil {
			return h, err
		}
	}
	kvm := b.kvmFacts(ctx, runners.NormalizeLayers(r.Pool.Layers))
	plan, err := PlanPool(b.cfg, r, owner, repo, kvm)
	if err != nil {
		return h, err
	}
	if plan.KVMNote != "" {
		b.log("start", "no KVM device for "+pool+": "+plan.KVMNote)
	}
	var db Database
	if plan.Database != nil {
		if db, err = b.database(ctx, pool); err != nil {
			return h, err
		}
		if err := db.EnsureServer(ctx); err != nil {
			return h, fmt.Errorf("database server: %s", b.redact(err.Error()))
		}
	}
	if err := b.admitWork(ctx, pool, owner+"/"+repo); err != nil {
		return h, err
	}
	cacheKey := b.prepareCache(ctx, &plan.Pool, r)
	if err := b.ensurePool(ctx, plan.Pool); err != nil {
		return h, err
	}
	if db != nil {
		if err := b.connectDB(ctx, pool); err != nil {
			return h, err
		}
	}
	if plan.WinePrefix != "" {
		b.ensureWine(ctx, pool, plan)
	}
	if plan.RunnerEnv == nil {
		plan.RunnerEnv = map[string]string{}
	}
	plan.RunnerEnv["HOME"] = jobHome(r.Name)
	b.home.begin(h.Ref, b.now())
	var cacheEnv map[string]string
	if key, ok := lancache.RepoKey(owner + "/" + repo); ok {
		cacheEnv = b.grantCache(ctx, pool, key, r, cacheKey)
		maps.Copy(plan.RunnerEnv, cacheEnv)
	}
	steps := []struct {
		step string
		args []string
		in   string
	}{
		{"prepare", []string{"exec", pool, "sh", "-c", `mkdir -p "$1/home" && cp -a "$2/." "$1/"`, "sh", jobDir(r.Name), RunnerDir}, ""},
	}
	rollback := func() {
		// Do not leave a half-made folder, a config file or a login behind.
		b.releaseCache(context.WithoutCancel(ctx), pool, r.Name)
		_ = b.cleanUp(ctx, pool, r.Name)
		if db != nil {
			_ = db.Remove(ctx, r.ID)
		}
		_ = b.stopServices(context.WithoutCancel(ctx), pool, r.Name)
	}
	// fail keeps the evidence first, then rolls back: the runner's log is in the
	// folder the rollback deletes (CRSP844). What it returns is the start error;
	// an error of the rollback itself is dropped (CRSP846).
	fail := func(err error) error {
		var se *backend.StartError
		if !errors.As(err, &se) {
			se = &backend.StartError{Summary: oneLine(err.Error())}
		}
		se.LogTail = b.logTail(context.WithoutCancel(ctx), pool, r.Name)
		rollback()
		return se
	}
	for _, s := range steps {
		if err := b.step(ctx, s.step, s.args, s.in); err != nil {
			return h, fail(err)
		}
	}
	if db != nil {
		b.dbRunners[h.Ref] = r.ID
		if err := b.provisionDB(ctx, db, pool, owner, repo, r); err != nil {
			return h, fail(err)
		}
	}
	if wantsServices(r) {
		if err := b.startServices(ctx, pool, r); err != nil {
			return h, fail(err)
		}
	}
	// The patch is on the job's own runner copy, so it comes after "prepare".
	if cacheEnv != nil {
		maps.Copy(plan.RunnerEnv, b.redirectCache(ctx, pool, r.Name))
	}
	startArgs := []string{"exec", "-i", "-w", jobDir(r.Name)}
	startArgs = append(startArgs, envArgs(plan.RunnerEnv)...)
	startArgs = append(startArgs, pool, "sh", "-c", runnerScript)
	if err := b.startRunner(ctx, startArgs, cfg.JITConfig+"\n"); err != nil {
		return h, fail(err)
	}
	b.log("start", "runner "+r.Name+" started in "+pool)
	return h, nil
}

// startRunner runs runnerScript. When ./run.sh died at once, the error is a
// StartError with the exit code and the log tail read from the runner folder
// (the script's own standard error holds nothing else of use).
func (b *Backend) startRunner(ctx context.Context, args []string, stdin string) error {
	c, err := b.eng.Command(args...)
	if err != nil {
		return err
	}
	c.Stdin = stdin
	res, err := b.d.Cmd.Run(ctx, c)
	if err != nil {
		return fmt.Errorf("start: %s", b.redact(err.Error()))
	}
	switch res.ExitCode {
	case 0:
		return nil
	case runnerDiedCode:
		se := &backend.StartError{Summary: "start: the runner process ended within 3 seconds, before it connected to GitHub"}
		if i := strings.Index(res.Stderr, runnerExitKey); i >= 0 {
			if n, err := strconv.Atoi(strings.TrimSpace(oneLine(res.Stderr[i+len(runnerExitKey):]))); err == nil {
				se.ExitCode = &n
				se.Summary = fmt.Sprintf("start: ./run.sh ended with exit code %d within 3 seconds, before the runner connected to GitHub", n)
			}
		}
		return se
	}
	return fmt.Errorf("start failed (exit %d): %s", res.ExitCode, b.redact(strings.TrimSpace(res.Stderr)))
}

// logTail reads the last lines of the runner's log, redacted, and says nothing
// when there is none: the folder may not exist yet, or the engine may be gone.
// It must run before the rollback deletes the folder.
func (b *Backend) logTail(ctx context.Context, pool, name string) string {
	res, err := b.run(ctx, "exec", pool, "tail", "-n", strconv.Itoa(backend.LogTailLines), jobDir(name)+"/runner.log")
	if err != nil || res.ExitCode != 0 {
		return ""
	}
	return b.redact(backend.LastLines(res.Stdout, backend.LogTailLines))
}

func oneLine(s string) string {
	s, _, _ = strings.Cut(strings.TrimSpace(s), "\n")
	return strings.TrimSpace(s)
}

// step runs one engine call. The error text is redacted first.
func (b *Backend) step(ctx context.Context, step string, args []string, stdin string) error {
	_, err := b.stepOut(ctx, step, args, stdin)
	return err
}

// stepOut is step that also gives the standard output of the call.
func (b *Backend) stepOut(ctx context.Context, step string, args []string, stdin string) (string, error) {
	c, err := b.eng.Command(args...)
	if err != nil {
		return "", err
	}
	c.Stdin = stdin
	res, err := b.d.Cmd.Run(ctx, c)
	if err != nil {
		return "", fmt.Errorf("%s: %s", step, b.redact(err.Error()))
	}
	if res.ExitCode != 0 {
		return "", fmt.Errorf("%s failed (exit %d): %s", step, res.ExitCode, b.redact(strings.TrimSpace(res.Stderr)))
	}
	return res.Stdout, nil
}

func (b *Backend) run(ctx context.Context, args ...string) (sys.Result, error) {
	res, err := b.eng.Run(ctx, args...)
	return b.noteWedge(ctx, args, res, err)
}

// keyOf reads the image key from an image tag of the form `crsp-pool:<key>`.
func keyOf(tag string) string {
	_, k, _ := strings.Cut(tag, ":")
	return k
}

// poolState reads the state of a pool container: whether it exists, whether it
// runs and which image key it was made from.
func (b *Backend) poolState(ctx context.Context, pool string) (exists, running bool, key string, err error) {
	res, err := b.run(ctx, "inspect", "--format", `{{.State.Running}} {{index .Config.Labels "`+LabelImage+`"}}`, pool)
	if err != nil {
		return false, false, "", err
	}
	if res.ExitCode != 0 {
		if noSuchContainer(res.Stderr) {
			return false, false, "", nil
		}
		return false, false, "", fmt.Errorf("inspect %s: %s", pool, b.redact(strings.TrimSpace(res.Stderr)))
	}
	f := strings.Fields(res.Stdout)
	if len(f) == 0 {
		return false, false, "", fmt.Errorf("inspect %s: no answer", pool)
	}
	if len(f) > 1 {
		key = f[1]
	}
	return true, f[0] == "true", key, nil
}

func noSuchContainer(stderr string) bool {
	s := strings.ToLower(stderr)
	return strings.Contains(s, "no such container") || strings.Contains(s, "no such object")
}

// ensurePool starts the pool container of a repository when it is not there.
// An existing one is kept as it is, with its image, until a swap (R5.35). One
// whose settings are out of date (its crsp.config label is not the hash of what
// crsp would make now) is removed and made again when no job runs in it; while
// a job runs, the start waits (CRSP852). A start that finds no free CPUs waits
// too (CRSP854).
func (b *Backend) ensurePool(ctx context.Context, p PoolSpec) error {
	name := PoolName(p.Owner, p.Repo)
	if p.ToolCacheHost == "" {
		p.ToolCacheHost = b.cfg.ToolCacheRoot
	}
	exists, running, _, err := b.poolState(ctx, name)
	if err != nil {
		return err
	}
	if exists {
		stale, err := b.outOfDate(ctx, name, PoolConfigHash(p))
		if err != nil {
			return err
		}
		if stale {
			busy, err := b.busy(ctx, name)
			if err != nil {
				return err
			}
			if busy {
				return &backend.WaitError{Reason: "the pool container " + name + " is out of date and a job runs in it; it is made again when the job ends"}
			}
			if err := b.rebuildStale(ctx, name); err != nil {
				return err
			}
			exists = false
		}
	}
	if exists && running {
		b.alignPool(ctx, name, p.Limits)
		return nil
	}
	if exists { // stopped: start it again, same image
		if err := b.step(ctx, "pool start", []string{"start", name}, ""); err != nil {
			return err
		}
		b.alignPool(ctx, name, p.Limits)
		return nil
	}
	// The limits of a new pool are its part of the machine's share (CRSP845).
	p.Limits = b.shareFor(ctx, name, p.Limits)
	uid, err := b.identity(ctx, name)
	if err != nil {
		return err
	}
	p.UID = uid
	if p.LaneRepoID != "" {
		lane, err := b.takeLane(ctx, name, p.LaneRepoID)
		if err != nil {
			return err
		}
		p.Lane = &lane
		if err := b.ownLane(ctx, uid, lane); err != nil {
			return err
		}
	}
	if err := b.pin(&p); err != nil {
		if errors.Is(err, ErrCPUBudget) {
			// Not a failure: the CPUs come free when another container ends (CRSP854).
			return &backend.WaitError{Reason: err.Error()}
		}
		return err
	}
	p.DNS = b.ProbeDNS(ctx, p.ImageTag).Servers
	args, err := RunArgs(p)
	if err != nil {
		b.unpin(name)
		return err
	}
	if err := b.prepareHome(ctx, name, uid, p.ImageTag); err != nil {
		b.unpin(name)
		b.removeHome(ctx, name)
		return err
	}
	if err := b.step(ctx, "pool create", args, ""); err != nil {
		b.unpin(name)
		b.removeHome(ctx, name)
		return err
	}
	return nil
}

// outOfDate says whether the pool container was made with other settings than
// want. A container with no crsp.config label (made before CRSP852) is out of
// date.
func (b *Backend) outOfDate(ctx context.Context, pool, want string) (bool, error) {
	res, err := b.run(ctx, "inspect", "--format", `{{index .Config.Labels "`+LabelConfig+`"}}`, pool)
	if err != nil {
		return false, err
	}
	if res.ExitCode != 0 {
		return false, fmt.Errorf("inspect %s: %s", pool, b.redact(strings.TrimSpace(res.Stderr)))
	}
	return strings.TrimSpace(res.Stdout) != want, nil
}

// rebuildStale stops and removes an out-of-date pool container that has no job.
// The caller holds b.mu, so no runner starts between the check and the removal.
func (b *Backend) rebuildStale(ctx context.Context, pool string) error {
	grace := fmt.Sprintf("%d", int(b.cfg.StopGrace.Seconds()))
	if err := b.step(ctx, "pool stop", []string{"stop", "-t", grace, pool}, ""); err != nil {
		return err
	}
	if err := b.step(ctx, "pool remove", []string{"rm", pool}, ""); err != nil {
		return err
	}
	b.unpin(pool)
	b.removeHome(ctx, pool)
	b.log("start", "Pool container rebuilt: settings changed ("+pool+")")
	return nil
}

// Stop implements backend.Backend. Callers drain first and check for an idle
// runner right before (runners R6.4). It signals this runner's listener only.
func (b *Backend) Stop(ctx context.Context, h backend.Handle) error {
	pool, name, ok := splitRef(h.Ref)
	if !ok {
		return fmt.Errorf("bad runner reference %q", h.Ref)
	}
	if IsPersistentPool(pool) {
		return b.stopPersistent(ctx, name)
	}
	res, err := b.run(ctx, "exec", pool, "pkill", "-TERM", "-f", jobDir(name)+"/bin/Runner.Listener")
	if err != nil {
		return err
	}
	// pkill exits 1 when nothing matched: the runner already ended.
	if res.ExitCode > 1 {
		if noSuchContainer(res.Stderr) {
			return nil
		}
		return fmt.Errorf("stop: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	return nil
}

// CleanUp implements backend.Backend. It removes the runner's folder and any
// config file, so nothing passes to the next job (runners R5.26). It is safe to
// call twice, and when the container is already gone (R5.10).
//
// With no container engine at all no container can exist, so there is nothing
// to clean and the call succeeds (a failed runner can then be removed).
func (b *Backend) CleanUp(ctx context.Context, h backend.Handle) error {
	pool, name, ok := splitRef(h.Ref)
	if !ok {
		return fmt.Errorf("bad runner reference %q", h.Ref)
	}
	if IsPersistentPool(pool) {
		if err := b.cleanUpPersistent(ctx, name); err != nil && !errors.Is(err, ErrNoEngine) {
			return err
		}
		return nil
	}
	if IsDockerJobContainer(pool) {
		return b.cleanUpDockerJob(ctx, pool, name)
	}
	b.releaseCache(ctx, pool, name)
	b.mu.Lock()
	err := b.cleanUp(ctx, pool, name)
	b.mu.Unlock()
	if err != nil {
		if errors.Is(err, ErrNoEngine) {
			return nil
		}
		return err
	}
	b.releaseIfGone(ctx, pool)
	svcErr := b.stopServices(ctx, pool, name)
	if err := b.removeDB(ctx, pool, h); err != nil {
		return err
	}
	return svcErr
}

// removeDB drops the login and database of a runner that got one (runners
// R5.54). The declared roles stay. The agent link hands CleanUp the runner ref
// only, so the backend remembers which ref got which login; after an agent
// restart that memory is gone (runners open question 44).
func (b *Backend) removeDB(ctx context.Context, pool string, h backend.Handle) error {
	b.mu.Lock()
	id, has := b.dbRunners[h.Ref]
	b.mu.Unlock()
	if !has {
		return nil
	}
	db, err := b.database(ctx, pool)
	if err != nil {
		return err
	}
	if err := db.Remove(ctx, id); err != nil {
		return fmt.Errorf("database: %s", b.redact(err.Error()))
	}
	b.mu.Lock()
	delete(b.dbRunners, h.Ref)
	b.mu.Unlock()
	return nil
}

func splitRef(ref string) (pool, name string, ok bool) {
	pool, name, ok = strings.Cut(ref, ":")
	return pool, name, ok && pool != "" && name != ""
}

// StreamLogs implements backend.Backend. It sends the runner log read so far,
// redacted, and returns.
func (b *Backend) StreamLogs(ctx context.Context, h backend.Handle, out chan<- backend.LogLine) error {
	pool, name, ok := splitRef(h.Ref)
	if !ok {
		return fmt.Errorf("bad runner reference %q", h.Ref)
	}
	res, err := b.run(ctx, "exec", pool, "cat", jobDir(name)+"/runner.log")
	if err != nil {
		return err
	}
	lines := strings.Split(strings.TrimRight(res.Stdout, "\n"), "\n")
	level := "info"
	if oom := b.reportOOM(ctx, pool); oom != "" {
		lines, level = append(lines, oom), "error"
	}
	if why := b.home.stoppedWhy(h.Ref); why != "" {
		lines, level = append(lines, why), "error"
	}
	for i, l := range lines {
		if l == "" {
			continue
		}
		lv := "info"
		if level == "error" && i == len(lines)-1 {
			lv = "error"
		}
		select {
		case out <- backend.LogLine{At: time.Now().UTC(), Level: lv, Message: b.redact(l), Step: "start"}:
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	return nil
}

// ReportUsage implements backend.Backend. Usage per job is runners R5.12,
// which is not built; it gives only why the runner stopped when the memory cap
// killed it (R5.85).
func (b *Backend) ReportUsage(ctx context.Context, h backend.Handle) (backend.Usage, error) {
	if why := b.home.stoppedWhy(h.Ref); why != "" {
		return backend.Usage{StoppedBy: why}, nil
	}
	return backend.Usage{StoppedBy: b.stoppedBy(ctx, h)}, nil
}

func (b *Backend) learn(values ...string) {
	if b.d.Secret == nil {
		return
	}
	for _, v := range values {
		if v != "" {
			b.d.Secret(v)
		}
	}
}

func (b *Backend) redact(s string) string {
	if b.d.Redact != nil {
		return b.d.Redact(s)
	}
	return s
}

func (b *Backend) log(step, msg string) {
	if b.d.LogLine != nil {
		b.d.LogLine(step, b.redact(msg))
	}
}

// busy says whether a job runs in the pool container: a Runner.Worker process.
// It fails closed: any answer other than a clear yes or no is an error.
func (b *Backend) busy(ctx context.Context, pool string) (bool, error) {
	exists, running, _, err := b.poolState(ctx, pool)
	if err != nil {
		return true, err
	}
	if !exists || !running {
		return false, nil
	}
	res, err := b.run(ctx, "exec", pool, "pgrep", "-f", "Runner.Worker")
	if err != nil {
		return true, err
	}
	switch res.ExitCode {
	case 0:
		return true, nil
	case 1:
		return false, nil
	}
	return true, fmt.Errorf("cannot read the jobs of %s: exit %s", pool, strconv.Itoa(res.ExitCode))
}

// limitsFor gives the caps of a repository's pool container: the pool size of
// the machine (CPUs, memory) when the spec carries it, else the backend's own
// Limits (runners R5.27).
func (b *Backend) limitsFor(r backend.RunnerSpec) Limits {
	l := b.cfg.Limits
	if r.PoolMemoryMB > 0 {
		l.MemoryMB = r.PoolMemoryMB
	}
	if r.PoolCPUs > 0 {
		l.CPUs = r.PoolCPUs
	}
	// A size label of the job (cpu=4, ram=8) can only lower the caps (scheduling R5.67a).
	if sz, err := sizelabel.Parse(r.Labels); err == nil && !sz.Empty() {
		c := sz.Clamp(sizelabel.Limits{MemoryMB: l.MemoryMB, CPUs: l.CPUs})
		l.MemoryMB, l.CPUs = c.MemoryMB, c.CPUs
	}
	return l
}

// ProductVersion is the version of this crsp build; main sets it at start. The
// Linux image build fetches the Linux crsp of this same version (OPS60).
var ProductVersion = "dev"

// DefaultConfig is the production layout of the Linux container backend: the
// base image comes from the image files embedded in the binary, written to a
// build folder and built on the machine on first use (runners R5.33). Limits
// carry the default CPU cap (OPS104) and no memory cap until the spec of a
// runner brings the pool size of its machine; `Limits` is the fallback for a
// spec without one.
func DefaultConfig() Config {
	root, err := os.UserCacheDir()
	if err != nil || root == "" {
		root = os.TempDir()
	}
	cacheRoot, cacheOld := CacheRootFor(runtime.GOOS, os.Getenv, root)
	cfg := Config{
		CacheService: true,
		Assets:       images.FS,
		BuildRoot:    filepath.Join(root, "crsp", "image-build"),
		BaseName:     "linux-base",
		Pins:         defaultPins(),
		// OPS104: a pool container is capped by default at the CPU budget of the
		// machine (60% of its cores, at least 1; CRSP_POOL_CPUS changes it), so a
		// spinning process cannot take the whole machine. The pool size of the
		// machine, when set, replaces it (limitsFor).
		Limits:       Limits{CPUs: DefaultPoolCPUs(runtime.NumCPU(), os.Getenv)},
		CacheRoot:    cacheRoot,
		CacheRootOld: cacheOld,
		KVMProbe:     ProbeKVM,
		DiskFree:     HostDiskFree(filepath.Join(root, "crsp")),
		MachineName:  hostName(),
		// The default CPU budget of a machine is 60% of its CPUs (machines
		// R5.22a), at least 1.
		CPUBudget: max(1, runtime.NumCPU()*60/100),
		OpenSecrets: func(ctx context.Context) (secrets.Store, error) {
			return secrets.Open(ctx, filepath.Join(root, "crsp"))
		},
	}
	if runtime.GOOS == "windows" {
		cfg.CacheGrant = CacheGrantCommands
		cfg.CacheUser = SignedInUser
		// Docker runs in a virtual machine: its disk file can be on another drive than the cache, and
		// its own free space is read from inside (CRSP968).
		cfg.DiskFree = windowsDiskFree(filepath.Join(root, "crsp"), cacheRoot)
		cfg.InsideDisk = true
	} else {
		cfg.DataRootFree = dirFreeMB
	}
	cfg.DNS = DNSConfigFromEnv(os.Getenv)
	cfg.BaseRef, cfg.BaseDigest = baseOf(images.FS)
	cfg.ControllerCA = ControllerCAs.Get
	cfg.PublishedBase = func(arch string) string { return PublishedBaseRef(ProductVersion, arch) }
	cfg.PublishedDockerd = func(arch string) string { return PublishedDockerdRef(ProductVersion, arch) }
	cfg.RunnerIDRange = os.Getenv("CRSP_RUNNER_ID_RANGE")
	cfg.HostKernel = runtime.GOOS == "linux" // a native engine shares the agent's kernel (runners R5.236)
	cfg.LinuxCrsp = func(ctx context.Context, arch string) (string, error) {
		return LinuxCrspSource{
			Version: ProductVersion,
			DataDir: config.DefaultPaths(runtime.GOOS, os.Getenv).DataDir,
		}.Resolve(ctx, arch)
	}
	// On Linux the agent is a linux binary and is the one the containers mount
	// (runners R5.48). Elsewhere the container engine cannot see the agent's
	// own file, so no mount is made until the image copy is the only one.
	if runtime.GOOS == "linux" {
		if exe, err := os.Executable(); err == nil {
			cfg.CrspHostPath = exe
		}
	}
	return cfg
}

// defaultPins puts the pinned Actions runner version of this machine's
// architecture in the image key, so a new pin builds the image aside
// (runners R5.33, R5.37, R5.49).
func defaultPins() map[string]string {
	arch := "x64"
	if runtime.GOARCH == "arm64" {
		arch = "arm64"
	}
	p, err := runners.PinFor("linux", arch)
	if err != nil {
		return nil
	}
	return map[string]string{"actions-runner": p.Version + ":" + p.SHA256}
}

// PublishedBaseRepo is where the release publishes the Linux base image, one
// repository per architecture: <repo>-<arch>:<version> (release.yml, IMG9).
const PublishedBaseRepo = "ghcr.io/luis-mc/ci-runners-shared-pool/linux-base"

// PublishedBaseRef is the published base image of a release version and
// architecture, or "" for a build that is not a release (dev, or no version).
func PublishedBaseRef(version, arch string) string {
	v := strings.TrimPrefix(strings.TrimSpace(version), "v")
	if v == "" || v == "dev" || (arch != "amd64" && arch != "arm64") {
		return ""
	}
	return PublishedBaseRepo + "-" + arch + ":" + v
}

func hostName() string {
	n, err := os.Hostname()
	if err != nil {
		return ""
	}
	return n
}
