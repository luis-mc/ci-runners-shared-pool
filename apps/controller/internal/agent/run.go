package agent

import (
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"

	"context"
	"errors"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent/health"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/logs"
	"log/slog"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"connectrpc.com/connect"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cpucap"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/dockercompact"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/leftovers"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/recovery"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/redact"
	enginemirror "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry/mirror/engineconf"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnercache"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerjob"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

// Config configures the agent.
type Config struct {
	// Controller is host:port of the agent link (default port 8461).
	Controller string
	// Pin is the controller CA fingerprint (SHA-256, hex) from the install command.
	Pin string
	// JoinCode is the one-time code; used only while the agent holds no key.
	JoinCode string
	// LocalCredentialFile is the file the controller writes for its own
	// machine's agent (R5.1). It is read at join and again if the machine key
	// is refused.
	LocalCredentialFile string
	Secrets             secrets.Store
	DataDir             string
	Version             string
	Logger              *slog.Logger
	// LogForwarder keeps the agent's setup and own log lines on disk and sends them over the session
	// (observability R5.20, R5.23); nil sends none.
	LogForwarder *logs.Forwarder
	Sys          Sys
	Sampler      *load.Sampler
	Gate         *Gate
	// JobSampling measures the CPU and memory of each job the gate starts (OPS66); nil measures none.
	JobSampling *JobSampling
	// Updater follows the controller's version (operations R5.39); nil answers "unsupported".
	Updater Updater
	// UpdaterFor builds the Updater once the gate exists (the agent command sets it).
	UpdaterFor func(*Gate) Updater
	// HookSocket is the socket the runner hooks call (runners R5.205 d); empty
	// serves none. JobDBFor builds the database of each job once the gate
	// exists; the socket is served only when both are set.
	HookSocket string
	JobDBFor   func(*Gate) *JobDatabase
	// Caches lists the runners whose cache folders the agent measures and wipes
	// (caches R5.36, web-console R5.25); nil reports none.
	Caches CacheSource
	// CacheFS is the file access of the cache measure and wipe; nil is the real one.
	CacheFS runnercache.FS
	// Runners carries out the runner commands of the controller (runners R5.1);
	// nil answers each with a failure that says the agent has no backend.
	Runners runners.Agent
	// Healer is the heal step for the runner services of this machine
	// (runners R5.89, R5.182). Nil takes Runners when it can heal. The
	// controller's own agent sets it: it carries no Runners, because the
	// controller runs its own machine's runner commands itself.
	Healer backend.ServiceHealer
	// JobSys reads and makes the Windows jobs of the runner services (CRSP832). Nil takes the OS
	// on Windows and does nothing elsewhere.
	JobSys runnerjob.Sys
	// TimingProbe measures the time to GitHub (CRSP832). Nil means no probe; the agent command sets ProbeGithub.
	TimingProbe TimingProbe
	// GitRunner runs git as the account of a runner service (CRSP869, CRSP870). Nil means no probe; the agent command sets OSRunnerGit.
	GitRunner RunnerGit
	// PreparePool makes the runner image and, when persistent is set, the
	// persistent pool container, for dependency setup (DEP9). Nil: they are
	// made when the first runner starts.
	PreparePool func(ctx context.Context, arch string, persistent bool) error
	// RunnerFiles replaces runner files on UpdateRunnerFiles (runners R5.38);
	// nil means this agent cannot, and its machine report says so.
	RunnerFiles *RunnerFiles
	// Images lists the job images for the machine report; nil reports none.
	Images ImageSource
	// RunnerAppVersion gives the oldest runner app version installed on this machine, "" when none (CRSP848); nil reports none.
	RunnerAppVersion func() string
	// VMStarts reads the start-stage times of Windows VM jobs for the machine report (CRSP901). Nil or a nil answer reports none.
	VMStarts func() *agentv1.VmStartReport
	// MacVMs counts the macOS VMs of this Mac for the machine report (machines
	// R5.14); nil on any OS but macOS, and the report then says nothing.
	MacVMs MacVMSource
	// BaseImages checks that the runner base image of each backend exists on
	// this machine before jobs are admitted (runners R5.53); nil checks none.
	BaseImages BaseImageSource
	// InstallPackages installs a runner's extra packages into its environment
	// (the persistent prefix or the VM base disk), never on the host OS
	// (runners R5.86). A container runner gets them in its image build, so
	// the hook is not called for it. nil installs none, and a persistent
	// runner that names packages is refused.
	InstallPackages func(ctx context.Context, spec backend.RunnerSpec) error
	// PackageFailures lists the package sets that failed to install, for the
	// machine report and the doctor (runners R5.86); nil reports none.
	PackageFailures func() []runners.PackageFailure
	// Symlink reads whether this account can make symbolic links, for the
	// machine report (doctor R5.42); nil uses ProbeSymlink.
	Symlink SymlinkProber
	// Redactor learns every token and JIT config the controller sends, so no
	// log line or answer shows one (runners R5.11); nil makes a private one.
	Redactor *redact.Redactor
	// Recoverer installs a signed recovery target when the controller refuses
	// the Session as too old (operations R5.44); nil makes the agent wait.
	Recoverer Recoverer
	// CPUCap sets the CPU cap on the runner processes (machines R5.64); nil uses
	// the OS applier.
	CPUCap cpucap.Applier
	// WSLCapOS is the OS access of the WSL cap (machines R5.105); nil is
	// the real host. Tests give a fake, so no test reaches a real .wslconfig or wsl.exe.
	WSLCapOS WSLCapOS

	// Leftovers is the OS access of the runner leftovers scan and removal
	// (doctor R5.48); nil is the real host. Tests give a fake.
	Leftovers leftovers.OS

	// FixNet is the network access of PeerReconnect (Wake-on-LAN and the answer
	// probe); nil is the real one. Tests give a fake.
	FixNet FixNet
	// ImagePruneAge is how old an unused crsp image must be before Clean up removes it;
	// zero means DefaultImagePruneAge (7 days). Other images are never removed.
	ImagePruneAge time.Duration
	// FixSleep waits between engine checks after StartEngine; nil sleeps for real.
	FixSleep func(time.Duration)
	// PeerRestart lists the machines this agent may restart, with the fixed
	// service-manager command for each. An admin sets it on this machine; the
	// controller never sends one.
	PeerRestart PeerRestart

	// DockerHost is the OS access of the docker-compact helper (caches R5.51 to R5.54); nil
	// is the real one. Tests give a fake: the real compact never runs in tests.
	DockerHost dockercompact.Host
	// EngineMirrorPaths are the engine files the engine-mirror host step writes (registry
	// R5.65); nil uses the system locations on Linux and writes nothing elsewhere.
	EngineMirrorPaths *enginemirror.Paths

	// DiskFloorGiB is the free space the DataDir volume needs before a job or VM
	// starts, in GiB (runners R5.83). 0 sets no floor here; the commands resolve
	// the setting with runnercache.FloorSetting (default 10).
	DiskFloorGiB int

	// Registry is the client of the image registry calls (registry R5.19); nil
	// makes one. Run puts it into container.Link, where the container backend
	// finds it.
	Registry *RegistryClient

	// Health reads the machine's health for the HealthReport (OPS83); nil makes
	// one from this config. HealthEvery is how often it is sent (default 1 minute).
	Health      *health.Monitor
	HealthEvery time.Duration
	// PoolUse gives the CPU and memory of the pool containers for the report
	// (OPS104); nil on a machine with no container pool.
	PoolUse func() *agentv1.PoolUseHealth
	// DockerJobsProbe starts a test Docker daemon on this machine and says whether it answered
	// (runners R5.236); nil keeps the engine check only.
	DockerJobsProbe DockerJobsProbe
	// RunnerWorkDirs are the runner work folders whose free space is reported.
	RunnerWorkDirs []string

	// Intervals; the defaults are the spec's (R5.35, R5.13, R5.16).
	HeartbeatEvery time.Duration // 10 s
	LoadEvery      time.Duration // 15 s
	RedetectEvery  time.Duration // 10 min
	SampleEvery    time.Duration // 5 s
	DrainPollEvery time.Duration // 2 s
	// CleanNowLimit is how long one Clean up now may take; zero is DefaultCleanNowLimit (CRSP798).
	CleanNowLimit time.Duration
	// AutoCleanEvery is how often the automatic clean-up of a runner that stays
	// not clean is tried; zero is two minutes (OPS123).
	AutoCleanEvery time.Duration
	// CleanRunner runs the job clean-up of the runner in folder (Clean up now,
	// CRSP717); nil is the real one (hooks.Cleaner in agent mode).
	CleanRunner func(folder string) hooks.CleanResult
	CacheEvery  time.Duration // 5 min
	// PolicyEvery is how often the agent checks the power source and the pause
	// timer; 0 takes 5 s (machines R5.62).
	PolicyEvery time.Duration
	// BudgetEvery is how often the pool-wide cache budget is checked; 0 takes 10 min (caches R5.48).
	BudgetEvery time.Duration
	// Backoff is the reconnect delay; Sleep waits for it (tests replace both).
	Backoff *Backoff
	Sleep   func(ctx context.Context, d time.Duration) error
}

func (c Config) symlinkProber() SymlinkProber {
	if c.Symlink != nil {
		return c.Symlink
	}
	return ProbeSymlink
}

func (c Config) sys() Sys {
	if c.Sys != nil {
		return c.Sys
	}
	return OSSys{}
}

// DataDirCache is the settings cache of this config.
func (c Config) DataDirCache() SettingsCache { return c.cache() }

func (c Config) cache() SettingsCache { return SettingsCache{Path: c.DataDir + "/settings.json"} }

func (c *Config) defaults() {
	if c.Registry == nil {
		c.Registry = NewRegistryClient()
	}
	if c.Logger == nil {
		c.Logger = slog.Default()
	}
	if c.Sampler == nil {
		c.Sampler = load.NewSampler(c.sys())
	}
	if c.Gate == nil {
		c.Gate = NewGate(c.Sampler)
	}
	if c.DiskFloorGiB > 0 {
		c.Gate.SetDiskFloor(&runnercache.Floor{Bytes: runnercache.FloorBytes(c.DiskFloorGiB), Path: c.DataDir})
	}
	for _, d := range []struct {
		p *time.Duration
		v time.Duration
	}{
		{&c.HeartbeatEvery, machines.HeartbeatEvery}, {&c.LoadEvery, 15 * time.Second}, {&c.RedetectEvery, 10 * time.Minute},
		{&c.SampleEvery, load.SampleEvery}, {&c.DrainPollEvery, 2 * time.Second}, {&c.CacheEvery, 5 * time.Minute}, {&c.PolicyEvery, 5 * time.Second},
	} {
		if *d.p == 0 {
			*d.p = d.v
		}
	}
	if c.Updater == nil && c.UpdaterFor != nil {
		c.Updater = c.UpdaterFor(c.Gate)
	}
	if c.Backoff == nil {
		c.Backoff = &Backoff{}
	}
	if c.HealthEvery == 0 {
		c.HealthEvery = time.Minute
	}
	if c.Health == nil {
		c.Health = c.newHealth()
	}
	if c.Sleep == nil {
		c.Sleep = func(ctx context.Context, d time.Duration) error {
			t := time.NewTimer(d)
			defer t.Stop()
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-t.C:
				return nil
			}
		}
	}
}

func untilTime(ms int64) time.Time {
	if ms <= 0 {
		return time.Time{}
	}
	return time.UnixMilli(ms).UTC()
}

// SettingsFromProto converts the wire settings.
func SettingsFromProto(p *agentv1.MachineSettings) machines.Settings {
	return machines.Settings{
		Version: p.GetVersion(), State: p.GetState(),
		BudgetMemoryPct: int(p.GetBudgetMemoryPct()), BudgetCPUPct: int(p.GetBudgetCpuPct()), JobSlots: int(p.GetJobSlots()),
		LightSlots: int(p.GetLightSlots()), HeavySlots: int(p.GetHeavySlots()), LightJobs: p.GetLightJobs(), HeavyJobs: p.GetHeavyJobs(),
		SlotMaxAgeMinutes: int(p.GetSlotMaxAgeMinutes()), GatePollSeconds: int(p.GetGatePollSeconds()),
		GateMaxWaitMinutes: int(p.GetGateMaxWaitMinutes()), GateOnTimeout: p.GetGateOnTimeout(),
		AllowedBackends: p.GetAllowedBackends(), CacheCapBytes: p.GetCacheCapBytes(),
		DrainTimeoutMinutes: int(p.GetDrainTimeoutMinutes()), WindowsSymlinkRight: p.GetWindowsSymlinkRight(),
		PoolMemoryGiB: p.GetPoolMemoryGib(), PoolCPUs: int(p.GetPoolCpus()),
		Mode: p.GetMode(), PauseOnBattery: p.GetPauseOnBattery(), PauseUntil: untilTime(p.GetPauseUntilUnixMs()),
		PausedUntilResumed: p.GetPauseUntilResumed(), CPUCapPct: int(p.GetCpuCapPct()), DiskFloorGiB: int(p.GetDiskFloorGib()),
		WSLApproval: machines.WSLApprovalFromProto(p.GetWslCapApproval()),
	}
}

// Run is the agent. It joins when it holds no key, then keeps one Session open,
// reconnecting with backoff (R5.36). It returns nil when ctx ends, ErrRemoved
// when the controller refused the key (R5.39), and ErrPinMismatch when the
// controller's certificate is not the pinned one (R5.5). It never listens on a
// port (R5.9).
func Run(ctx context.Context, cfg Config) error {
	cfg.defaults()
	container.Link.Set(cfg.Registry)
	container.BuildLink.Set(cfg.Registry) // the build records live on the controller (IMG1)
	log := cfg.Logger
	if s, state, ok := cfg.cache().Load(); ok {
		cfg.Gate.SetSettings(s, state) // R5.24: apply the last settings while the link is down
	}
	repairListRightsAtStart(ctx, cfg) // OPS120: before any job, not beside it
	var wg sync.WaitGroup
	// A boot can take the logon right of a runner service account away; give it back now (runners R5.89).
	wg.Add(1)
	go func() { defer wg.Done(); healAtStart(ctx, cfg) }()
	if cfg.HookSocket != "" && cfg.JobDBFor != nil {
		if stopHooks, err := StartHookServer(cfg.HookSocket, cfg.JobDBFor(cfg.Gate)); err != nil {
			log.Warn("the hook socket did not start", "err", err)
		} else {
			defer stopHooks()
		}
	}
	sctx, stopSampling := context.WithCancel(ctx)
	defer func() { stopSampling(); wg.Wait() }()
	wg.Add(1)
	go func() { defer wg.Done(); sampleLoop(sctx, cfg) }()
	if cfg.JobSampling != nil {
		wg.Add(1)
		go func() { defer wg.Done(); cfg.JobSampling.Run(sctx, cfg.Gate) }()
	}

	for ctx.Err() == nil {
		key, id, pin, err := cfg.loadIdentity(ctx)
		if errors.Is(err, secrets.ErrNotFound) {
			if jerr := joinFirst(ctx, cfg); jerr != nil {
				if cfg.LocalCredentialFile != "" && strings.Contains(jerr.Error(), machines.LocalOutOfPoolMarker) {
					// The owner took this PC out of the pool: wait for Add this PC (CRSP496).
					if serr := cfg.Sleep(ctx, cfg.Backoff.Next()); serr != nil {
						return nil
					}
					continue
				}
				return jerr
			}
			continue
		}
		if err != nil {
			return err // the secret store is down: fail closed
		}
		// The engine must trust the controller's certificate before it can push to
		// or pull from the registry (registry R5.12); the join pin proves the CA.
		container.ControllerCAs.Set(container.FetchControllerCA(pin, nil))
		err = runSession(ctx, cfg, key, id, pin)
		switch {
		case ctx.Err() != nil:
			return nil
		case errors.Is(err, ErrRemoved):
			log.Error("this machine was removed from the pool")
			cfg.forget(ctx)
			if cfg.LocalCredentialFile == "" {
				return ErrRemoved // wait for a new join (R5.39)
			}
			cfg.Backoff.Reset()
			continue // the controller's own agent joins again the same way (R5.1)
		case errors.Is(err, ErrPinMismatch):
			return err
		case errors.Is(err, ErrNeedsRecovery):
			log.Warn("the controller refused this agent as too old; asking for a recovery update")
			if rerr := recoverOnce(ctx, cfg, key, id, pin); rerr != nil && !errors.Is(rerr, recovery.ErrNoUpdate) {
				log.Warn("recovery call", "err", rerr)
			}
			if serr := cfg.Sleep(ctx, cfg.Backoff.Next()); serr != nil {
				return nil
			}
		case err != nil:
			d := cfg.Backoff.Next()
			log.Warn("link lost; reconnecting", "err", err, "in", d.String())
			if serr := cfg.Sleep(ctx, d); serr != nil {
				return nil
			}
		}
	}
	return nil
}

func joinFirst(ctx context.Context, cfg Config) error {
	code, local := strings.TrimSpace(cfg.JoinCode), false
	if code == "" && cfg.LocalCredentialFile != "" {
		b, err := os.ReadFile(cfg.LocalCredentialFile)
		if err != nil {
			return errors.New("no join code and no local credential: " + err.Error())
		}
		code, local = strings.TrimSpace(string(b)), true
	}
	if code == "" {
		return errors.New("this machine has not joined a controller: give a join code (crsp agent install)")
	}
	if err := Join(ctx, cfg, code, local); err != nil {
		return err
	}
	cfg.Logger.Info("joined the controller")
	return nil
}

// hostUseSaveEvery is how many samples pass between saves of the host-use
// samples: 60 at 5 s is every 5 minutes, the step the tracker keeps (OPS61).
const hostUseSaveEvery = 60

func sampleLoop(ctx context.Context, cfg Config) {
	usePath, wslPath := "", ""
	if cfg.DataDir != "" {
		wslPath = filepath.Join(cfg.DataDir, "wsluse.json")
		if err := cfg.Sampler.WSLUse().Restore(wslPath, time.Now()); err != nil {
			cfg.Logger.Warn("the saved WSL use could not be read; measuring again", "err", err)
		}
		defer func() { _ = cfg.Sampler.WSLUse().Save(wslPath) }()
		usePath = filepath.Join(cfg.DataDir, "hostuse.json")
		if err := cfg.Sampler.HostUse().Restore(usePath, time.Now()); err != nil {
			cfg.Logger.Warn("the saved host use could not be read; measuring again", "err", err)
		}
		defer func() { _ = cfg.Sampler.HostUse().Save(usePath) }()
	}
	cfg.Sampler.Refresh()
	cfg.Sampler.Sample()
	t := time.NewTicker(cfg.SampleEvery)
	defer t.Stop()
	n := 0
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			n++
			if n%6 == 0 { // every 30 s with the 5 s default
				go cfg.Sampler.Refresh()
			}
			cfg.Sampler.Sample()
			if usePath != "" && n%hostUseSaveEvery == 0 {
				if err := cfg.Sampler.HostUse().Save(usePath); err != nil {
					cfg.Logger.Warn("the host use could not be saved", "err", err)
				}
				if err := cfg.Sampler.WSLUse().Save(wslPath); err != nil {
					cfg.Logger.Warn("the WSL use could not be saved", "err", err)
				}
			}
		}
	}
}

func jobToProto(j machines.JobRef) *agentv1.JobRef {
	out := &agentv1.JobRef{Repository: j.Repository, RunId: j.RunID, RunAttempt: int32(j.RunAttempt), Job: j.Job, GithubJobId: j.GitHubJobID, RunnerName: j.RunnerName} //nolint:gosec // small
	if !j.StartedAt.IsZero() {
		out.StartedUnixMs = j.StartedAt.UnixMilli()
	}
	return out
}

// runningReport lists the jobs that run on this machine.
func runningReport(jobs []machines.JobRef) *agentv1.HolderReport {
	var running []*agentv1.JobRef
	for _, j := range jobs {
		running = append(running, jobToProto(j))
	}
	return &agentv1.HolderReport{Running: running}
}

func loadToProto(r load.Report, slots int) *agentv1.LoadReport {
	return &agentv1.LoadReport{
		SampledAtUnixMs: r.SampledAt.UnixMilli(), MemoryPct: r.MemoryPct, MemoryKnown: r.MemoryKnown, CpuPct: r.CPUPct, CpuKnown: r.CPUKnown,
		UnknownReason: r.UnknownReason, WslVmBytes: r.WSLVMBytes, ContainersBytes: r.ContainersBytes,
		SlotsUsed: int32(slots), CgroupLimited: r.CgroupLimited, //nolint:gosec // small
		HostUseP95Bytes: r.HostUseP95Bytes, HostUseReady: r.HostUseReady, HostUseSpanSeconds: int64(r.HostUseSpan.Seconds()),
		MemoryWarn: r.MemoryWarn, MemoryHold: r.MemoryHold, CrspBytes: r.CrspBytes,
	}
}

type link struct {
	// dns is the last probe of the pool containers' resolver (CRSP719).
	dns dnsCache
	// beat is the last read of the pool supervisor's beat (CRSP965).
	beat beatState
	// jobs keeps the runner services in their own Windows jobs and remembers which stand in an
	// old limit; ghTiming is the last DNS and TLS timing to GitHub (CRSP832).
	jobs     runnerJobs
	ghTiming githubTimingCache
	// gitRunner is the last probe of git as the runner account (CRSP869, CRSP870).
	gitRunner gitRunnerCache
	cfg       Config
	stream    *connect.BidiStreamForClient[agentv1.SessionRequest, agentv1.SessionResponse]
	sendMu    sync.Mutex
	// reprobeMu guards the throttle of reprobeIfBroken (CRSP828 a).
	// fixAnswered holds the command ids of fixes that were answered, so none is answered twice.
	fixAnswered sync.Map
	reprobeMu   sync.Mutex
	reprobeAt   time.Time
	reprobeBusy bool
	// out replaces the stream when set; tests use it to read what the agent sends.
	out    func(*agentv1.SessionRequest) error
	facts  *agentv1.Facts
	factMu sync.Mutex
	dj     djState // the test daemon answers by engine version (runners R5.236)
	// reportMu orders machine reports: one is built and sent before the next is built, so a report
	// that took long to build (a service heal, a Docker disk read) never lands after a newer one
	// and replaces it with what the machine said before.
	reportMu sync.Mutex
	bg       sync.WaitGroup // the goroutines of one session

	drainMu sync.Mutex
	drainID string // command id of the drain in progress; empty when none
	// drainRunners are the runners the drain touches; empty means the machine (R5.57).
	drainRunners []string

	followMu  sync.Mutex
	following bool

	wipes  *wiper
	deps   depsManager // dependency setup: one job at a time (CRSP248)
	hyg    hygieneKeeper
	budget *Budgeter

	// kick wakes the policy loop; capMu guards cap, the last CPU cap set.
	kick  chan struct{}
	capMu sync.Mutex
	cap   capState
	// wsl is the state of the WSL cap (policy.go).
	wsl wslCapLink

	// pin is the controller CA fingerprint of this session (the dependency files and the
	// package proxy use it); hub reaches the package proxy at start (caches R5.76). A nil hub uses the real one.
	pin string
	hub hubAccess
}

func (l *link) send(m *agentv1.SessionRequest) error {
	l.sendMu.Lock()
	defer l.sendMu.Unlock()
	if l.out != nil {
		return l.out(m)
	}
	return l.stream.Send(m)
}

func (l *link) redetect(ctx context.Context) *agentv1.Facts {
	f := DetectAll(ctx, l.cfg.sys(), l.cfg.DataDir, time.Now())
	l.applyDockerJobsProbe(ctx, f)
	l.factMu.Lock()
	l.facts = f
	l.factMu.Unlock()
	return f
}

// ReprobeEvery is the shortest gap between two automatic re-probes of a machine whose
// container engine was not usable at the last probe (CRSP828 a).
const ReprobeEvery = 30 * time.Second

// reprobe reads the machine again and sends the new facts and machine report, the same
// as the Redetect command does. A dependency job calls it when it ends, so a state
// change (Docker installed) shows at once and not at the next 10 minute tick.
func (l *link) reprobe(ctx context.Context) {
	if ctx.Err() != nil {
		return
	}
	l.kickPolicy() // a CPU cap that was not applied is tried again with the re-probe
	f := l.redetect(ctx)
	_ = l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_Facts{Facts: f}})
	l.spawn(func() { l.reportMachine(ctx, "") })
}

// engineNotUsable is true when the last probe found no usable container engine
// (docker, podman or nerdctl).
func (l *link) engineNotUsable() bool {
	l.factMu.Lock()
	f := l.facts
	l.factMu.Unlock()
	if f == nil || len(f.GetBackends()) == 0 {
		return false
	}
	for _, b := range f.GetBackends() {
		switch b.GetName() {
		case "docker", "podman", "nerdctl":
			if b.GetUsable() {
				return false
			}
		}
	}
	return true
}

// reprobeIfBroken runs from the heartbeat tick: when the last probe said the engine
// was not usable it probes again, at most once per ReprobeEvery and never two at a
// time, so docker installed or started shows within about 30 s without a restart.
func (l *link) reprobeIfBroken(ctx context.Context, now time.Time) {
	if !l.engineNotUsable() {
		return
	}
	l.reprobeMu.Lock()
	if l.reprobeBusy || now.Sub(l.reprobeAt) < ReprobeEvery {
		l.reprobeMu.Unlock()
		return
	}
	l.reprobeBusy, l.reprobeAt = true, now
	l.reprobeMu.Unlock()
	l.spawn(func() {
		defer func() { l.reprobeMu.Lock(); l.reprobeBusy = false; l.reprobeMu.Unlock() }()
		l.reprobe(ctx)
	})
}

// spawn runs f as a goroutine that runSession waits for before it returns.
func (l *link) spawn(f func()) {
	l.bg.Add(1)
	go func() { defer l.bg.Done(); f() }()
}

func runSession(ctx context.Context, cfg Config, key, id, pin string) error {
	ctx, cancel := context.WithCancel(ctx)
	l := &link{cfg: cfg, kick: make(chan struct{}, 1), pin: pin}
	// Stop and wait for every goroutine of this session before returning: they
	// write into the data folder (settings, health state, caches), and nothing
	// may still write there once Run has returned.
	defer func() { cancel(); l.bg.Wait() }()
	l.budget = NewBudgeter(cfg)
	l.wipes = &wiper{cfg: cfg, send: l.send, fsys: cfg.cacheFS(), poll: cfg.DrainPollEvery}
	l.stream = newClient(pin, cfg.Controller).Session(ctx)
	l.stream.RequestHeader().Set("Authorization", "Bearer "+key)
	l.stream.RequestHeader().Set("Crsp-Machine-Id", id)
	// Ending the session must unblock Receive at once, so close both halves.
	go func() {
		<-ctx.Done()
		_ = l.stream.CloseRequest()
		_ = l.stream.CloseResponse()
	}()

	facts := l.redetect(ctx)
	rep, _ := cfg.Sampler.Latest()
	set, _ := cfg.Gate.Settings()
	var running []*agentv1.JobRef
	for _, j := range cfg.Gate.Running() {
		running = append(running, jobToProto(j))
	}
	hello := &agentv1.Hello{
		MachineId: id, AgentVersion: cfg.Version, ProtocolVersion: agentv1.ProtocolVersion_PROTOCOL_VERSION_3,
		SettingsVersion: set.Version, Facts: facts, Load: loadToProto(rep, cfg.Gate.SlotsUsed()),
		Holders: &agentv1.HolderReport{Running: running},
	}
	if err := l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_Hello{Hello: hello}}); err != nil {
		// On io.EOF the real error, such as "unauthenticated", is on the receive side.
		if _, rerr := l.stream.Receive(); rerr != nil {
			err = rerr
		}
		return classify(err)
	}
	ack, err := l.stream.Receive()
	if err != nil {
		return classify(err)
	}
	if ack.GetHelloAck() == nil {
		return errors.New("the controller did not answer Hello")
	}
	if s := ack.GetHelloAck().GetSettings(); s != nil {
		applySettings(cfg, s)
	}
	rs := cfg.Registry.attach(l.send, HelloAckHasRegistry(ack.GetHelloAck()))
	defer cfg.Registry.detach(rs)
	if cfg.JobSampling != nil {
		defer cfg.JobSampling.Sender.Attach(l.send, HelloAckHasJobSamples(ack.GetHelloAck()))()
	}
	if cfg.LogForwarder != nil {
		defer cfg.LogForwarder.Attach(func(_ context.Context, lines []logs.Line, dropped int64) error {
			return l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_LogBatch{LogBatch: agentlink.LogBatchToProto(lines, dropped)}})
		})()
	}
	cfg.Backoff.Reset() // a successful session resets the backoff (R5.36)
	cfg.Logger.Info("session open")
	if cfg.Health != nil {
		cfg.Health.Beats().Opened()
	}

	lastRecv := newStamp()
	l.spawn(func() { l.sendLoop(ctx, cancel, lastRecv) })
	l.spawn(func() { l.healthLoop(ctx) })
	l.spawn(func() { l.cacheLoop(ctx) })
	l.spawn(func() { l.machineReportLoop(ctx) })
	l.spawn(func() { l.supervisorLoop(ctx) })
	l.spawn(func() { l.budgetLoop(ctx) })
	l.spawn(func() { l.policyLoop(ctx) })

	for {
		msg, err := l.stream.Receive()
		if err != nil {
			if ctx.Err() != nil {
				return nil
			}
			return classify(err)
		}
		lastRecv.set()
		got := time.Now()
		if hb := msg.GetHeartbeat(); hb != nil && cfg.Health != nil {
			cfg.Health.Beats().Replied(hb.GetSentAtUnixMs(), hb.GetEchoUnixMs(), got)
			continue
		}
		rerr := l.handle(ctx, msg)
		if cfg.Health != nil {
			cfg.Health.Beats().Busy(got, time.Now())
		}
		if rerr != nil {
			return rerr
		}
	}
}

func classify(err error) error {
	if isTooOld(err) {
		return ErrNeedsRecovery
	}
	if connect.CodeOf(err) == connect.CodeUnauthenticated {
		return ErrRemoved
	}
	if isPinError(err) {
		return ErrPinMismatch
	}
	return err
}

func applySettings(cfg Config, s *agentv1.MachineSettings) {
	cfg.Gate.SetSettings(SettingsFromProto(s), s.GetState())
	if err := cfg.cache().Save(SettingsFromProto(s), s.GetState()); err != nil {
		cfg.Logger.Warn("settings could not be cached", "err", err)
	}
}

type stamp struct {
	mu sync.Mutex
	t  time.Time
}

func newStamp() *stamp { return &stamp{t: time.Now()} }
func (s *stamp) set()  { s.mu.Lock(); s.t = time.Now(); s.mu.Unlock() }
func (s *stamp) age() time.Duration {
	s.mu.Lock()
	defer s.mu.Unlock()
	return time.Since(s.t)
}

// sendLoop sends heartbeats, load reports, periodic facts and drain status. When
// the controller has been silent for three heartbeats it ends the session so the
// agent reconnects (R5.35, R5.36).
func (l *link) sendLoop(ctx context.Context, cancel context.CancelFunc, lastRecv *stamp) {
	cfg := l.cfg
	hb := time.NewTicker(cfg.HeartbeatEvery)
	ld := time.NewTicker(cfg.LoadEvery)
	rd := time.NewTicker(cfg.RedetectEvery)
	dr := time.NewTicker(cfg.DrainPollEvery)
	defer hb.Stop()
	defer ld.Stop()
	defer rd.Stop()
	defer dr.Stop()
	fail := func(err error) bool {
		if err != nil {
			cancel()
			return true
		}
		return false
	}
	for {
		select {
		case <-ctx.Done():
			return
		case <-hb.C:
			if lastRecv.age() > 3*cfg.HeartbeatEvery {
				cancel()
				return
			}
			sentMs := time.Now().UnixMilli()
			if cfg.Health != nil {
				cfg.Health.Beats().Sent(sentMs)
			}
			if fail(l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_Heartbeat{Heartbeat: &agentv1.Heartbeat{SentAtUnixMs: sentMs}}})) {
				return
			}
			l.reprobeIfBroken(ctx, time.Now())
		case <-ld.C:
			rep, _ := cfg.Sampler.Latest()
			if fail(l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_LoadReport{LoadReport: loadToProto(rep, cfg.Gate.SlotsUsed())}})) {
				return
			}
			// The holder report is the lease heartbeat of the jobs that run here (scheduling R5.70).
			if fail(l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_HolderReport{HolderReport: runningReport(cfg.Gate.Running())}})) {
				return
			}
		case <-rd.C:
			if fail(l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_Facts{Facts: l.redetect(ctx)}})) {
				return
			}
		case <-dr.C:
			if fail(l.reportDrain()) {
				return
			}
		}
	}
}

func (l *link) setDrain(id string, runners ...string) {
	l.drainMu.Lock()
	l.drainID, l.drainRunners = id, runners
	l.drainMu.Unlock()
}

// reportDrain sends the drain status: the idle check and the hold are one step
// in Gate.Hold (R5.32). It sends nothing while no drain is in progress.
func (l *link) reportDrain() error {
	l.drainMu.Lock()
	id, runners := l.drainID, l.drainRunners
	l.drainMu.Unlock()
	if id == "" {
		return nil
	}
	idle, waiting := l.cfg.Gate.HoldRunners(runners)
	st := &agentv1.DrainStatus{CommandId: id, Idle: idle}
	for _, j := range waiting {
		st.WaitingFor = append(st.WaitingFor, jobToProto(j))
	}
	if err := l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_DrainStatus{DrainStatus: st}}); err != nil {
		return err // the drain stays set: the next poll sends the report again (CRSP409)
	}
	if idle {
		l.clearDrain(id) // the controller acts on this one report
	}
	return nil
}

// clearDrain ends the drain id only when it is still id: a newer Drain that came
// in while the report went out stays (CRSP409).
func (l *link) clearDrain(id string) {
	l.drainMu.Lock()
	if l.drainID == id {
		l.drainID, l.drainRunners = "", nil
	}
	l.drainMu.Unlock()
}

func (l *link) handle(ctx context.Context, msg *agentv1.SessionResponse) error {
	cfg := l.cfg
	switch m := msg.GetMessage().(type) {
	case *agentv1.SessionResponse_Heartbeat:
		// read in the receive loop, which stamps the arrival
	case *agentv1.SessionResponse_Settings:
		applySettings(cfg, m.Settings)
		l.kickPolicy()
	case *agentv1.SessionResponse_Drain:
		l.setDrain(m.Drain.GetCommandId(), m.Drain.GetRunnerNames()...)
		_ = l.reportDrain() // the first check right away
	case *agentv1.SessionResponse_Resume:
		l.setDrain("")
		cfg.Gate.Release()
	case *agentv1.SessionResponse_Redetect:
		l.reprobe(ctx)
		_ = l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_CommandResult{CommandResult: &agentv1.CommandResult{CommandId: m.Redetect.GetCommandId(), Ok: true, Outcome: "done"}}})
	case *agentv1.SessionResponse_ReportMachine:
		l.spawn(func() { l.reportMachine(ctx, m.ReportMachine.GetCommandId()) })
	case *agentv1.SessionResponse_AddRunner, *agentv1.SessionResponse_StopRunner, *agentv1.SessionResponse_ConfirmCacheTrust,
		*agentv1.SessionResponse_RemoveRunner, *agentv1.SessionResponse_DrainRunner:
		l.runnerCmd(ctx, msg)
	case *agentv1.SessionResponse_ListenerControl:
		l.listenerControl(ctx, m.ListenerControl)
	case *agentv1.SessionResponse_UpdateRunnerFiles:
		l.spawn(func() { l.updateFiles(ctx, m.UpdateRunnerFiles) })
	case *agentv1.SessionResponse_ImageAction:
		l.spawn(func() { l.imageAction(ctx, m.ImageAction) })
	case *agentv1.SessionResponse_StartEngine:
		l.spawn(func() {
			l.fixWithin(m.StartEngine.GetCommandId(), engineFixLimit, silentReasonWithin(cfg.sys(), "Docker", engineFixLimit), func() { l.startEngine(ctx, m.StartEngine) })
		})
	case *agentv1.SessionResponse_FixContainerDns:
		l.spawn(func() {
			l.fixWithin(m.FixContainerDns.GetCommandId(), FixLimit, silentFixReason(cfg.sys(), "Docker"), func() { l.fixContainerDNS(ctx, m.FixContainerDns) })
		})
	case *agentv1.SessionResponse_RestartRunnerServices:
		l.spawn(func() { l.restartRunnerServices(ctx, m.RestartRunnerServices) })
	case *agentv1.SessionResponse_CleanDisk:
		l.spawn(func() {
			l.fixWithin(m.CleanDisk.GetCommandId(), engineFixLimit, silentReasonWithin(cfg.sys(), "Docker", engineFixLimit), func() { l.cleanDisk(ctx, m.CleanDisk) })
		})
	case *agentv1.SessionResponse_PeerReconnect:
		l.spawn(func() { l.peerReconnect(ctx, m.PeerReconnect) })
	case *agentv1.SessionResponse_PoolLayer:
		l.spawn(func() { l.poolLayer(ctx, m.PoolLayer) })
	case *agentv1.SessionResponse_RunHostCommand:
		l.spawn(func() { l.runHostCommand(ctx, m.RunHostCommand) })
	case *agentv1.SessionResponse_DepsCheck:
		go l.depsCheck(m.DepsCheck)
	case *agentv1.SessionResponse_DepsInstall:
		l.depsInstall(ctx, m.DepsInstall)
	case *agentv1.SessionResponse_DepsUndo:
		l.depsUndo(ctx, m.DepsUndo)
	case *agentv1.SessionResponse_DepsRestartHost:
		l.depsRestartHost(m.DepsRestartHost)
	case *agentv1.SessionResponse_ScanRunnerLeftovers:
		l.spawn(func() { l.scanLeftovers(ctx, m.ScanRunnerLeftovers) })
	case *agentv1.SessionResponse_RemoveRunnerLeftovers:
		l.spawn(func() { l.removeLeftovers(ctx, m.RemoveRunnerLeftovers) })
	case *agentv1.SessionResponse_MeasureCaches:
		l.spawn(func() { l.reportCaches(ctx, m.MeasureCaches.GetCommandId()) })
	case *agentv1.SessionResponse_RunnerHygiene:
		l.applyHygiene(ctx, m.RunnerHygiene)
	case *agentv1.SessionResponse_WipeCache:
		l.wipes.start(ctx, m.WipeCache)
	case *agentv1.SessionResponse_UpdateAgent:
		l.handleUpdate(ctx, m.UpdateAgent)
	case *agentv1.SessionResponse_RestartAgent:
		l.handleRestart(ctx, m.RestartAgent)
	case *agentv1.SessionResponse_EnsureImageAnswer:
		cfg.Registry.onAnswer(m.EnsureImageAnswer)
	case *agentv1.SessionResponse_RegistryGrant:
		cfg.Registry.onToken(m.RegistryGrant)
	case *agentv1.SessionResponse_MachineRemoved:
		return ErrRemoved
	}
	return nil
}

func (c Config) cacheFS() runnercache.FS {
	if c.CacheFS != nil {
		return c.CacheFS
	}
	return runnercache.OSFS{}
}

// reportCaches measures every runner's cache folders and sends the report. The
// agent measures and reports; the controller lists (web-console R5.25).
func (l *link) reportCaches(ctx context.Context, commandID string) {
	rep := &agentv1.CacheReport{
		CommandId: commandID, MeasuredAtUnixMs: time.Now().UnixMilli(),
		Caches: MeasureCaches(ctx, l.cfg.Caches, l.cfg.cacheFS()),
	}
	_ = l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_CacheReport{CacheReport: rep}})
	// The clean-up state of each persistent runner goes with it (runners R5.91).
	l.reportClean(ctx)
}

// cacheLoop reports once when the session opens and then every CacheEvery.
func (l *link) cacheLoop(ctx context.Context) {
	l.reportCaches(ctx, "")
	t := time.NewTicker(l.cfg.CacheEvery)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			l.reportCaches(ctx, "")
		}
	}
}

// machineReportLoop reports once when the session opens and then every
// RedetectEvery.
func (l *link) machineReportLoop(ctx context.Context) {
	l.reportMachine(ctx, "")
	t := time.NewTicker(l.cfg.RedetectEvery)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			l.reportMachine(ctx, "")
		}
	}
}
