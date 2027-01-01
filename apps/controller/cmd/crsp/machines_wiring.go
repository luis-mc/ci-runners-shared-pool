package main

import (
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machinehealth"
	"log/slog"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentinstallers"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/caches"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/config"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/depsetup"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/depstore"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/logs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/mirror"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/packages"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/settings"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store/logsdb"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/tlsca"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/update"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/webui"
)

// Environment names of the agent link, beside the CRSP_* configuration.
const (
	envAgentAddr  = "CRSP_AGENT_ADDR"  // where the agent link listens, default 0.0.0.0:8461
	envPublicHost = "CRSP_PUBLIC_HOST" // the name agents use for this controller
	defaultAgent  = "0.0.0.0:8461"
)

// compactEvery is how often the Docker disk compact policy is looked at.
const compactEvery = 5 * time.Minute

// machinesRuntime is the machines area of a running controller.
type machinesRuntime struct {
	Service *machines.Service
	Caches  *caches.Service
	// Hub is the one cache hub of the pool (caches R5.73 to R5.80).
	Hub *mirror.Service
	// Link carries runner commands to remote agents and holds their machine reports.
	Link *agentlink.Link
	// Deps runs the dependency setup jobs (CRSP248).
	Deps *depsetup.Service
	// Health keeps the machine health reports and serves the job stats (OPS83).
	Health *machinehealth.Service
	CA     *tlsca.Authority
	// PublicHost is the name agents and runners use for this controller (CRSP_PUBLIC_HOST, else the host name).
	PublicHost string
	// Packages holds the release packages that downloaded installers fetch; nil for a development build.
	Packages *packages.Store
	// AgentInstallers holds the agent installers of the release (CRSP304); nil for a development build.
	AgentInstallers *agentinstallers.Store
	// DepStore is the controller's own copy of the dependencies a machine without internet installs from (DEP15).
	DepStore *depstore.Service
	// Secrets is the secret store of the controller, read by the config export.
	Secrets secrets.Store
	// LogStore is logs.db and LogWriter its fail-open writer (observability R6.9, R6.10); nil when logs.db
	// could not open, in which case agent log lines are dropped and the controller runs on.
	LogStore  *logsdb.DB
	LogWriter *logs.FailOpen
	stop      func()
}

// Close stops the link, the controller's own agent and the periodic work.
func (m *machinesRuntime) Close() { m.stop() }

// startMachines makes the controller's CA, serves the agent link (TLS 1.3, port
// 8461), and starts the controller's own agent, which joins without a code over
// loopback like any other agent (machines R5.1, R5.2, decision 0004).
func startMachines(ctx context.Context, cfg config.Config, logger *slog.Logger, idle *idleHook, rec audit.Recorder, db *store.Store, pool func(context.Context) (machines.PoolDefaults, error)) (*machinesRuntime, error) {
	secretsDir := filepath.Join(cfg.DataDir, "secrets", "controller")
	store, err := agent.NewFileStore(secretsDir)
	if err != nil {
		return nil, err
	}
	host, _ := os.Hostname()
	public := os.Getenv(envPublicHost)
	listenHost := concreteListenHost(cfg.ListenAddr)
	if public == "" {
		public = host
		// The address chosen in the console is the one runners reach.
		if cfg.ListenFromSetting && listenHost != "" {
			public = listenHost
		}
	}
	// The certificate covers every name and address the controller is reached at,
	// the chosen listen address too; a certificate that lacks one is made again.
	hosts := []string{public, host}
	if listenHost != "" {
		hosts = append(hosts, listenHost)
	}
	// Every address of this computer on a network: a join command carries the one on the subnet of the machine to join (CRSP827).
	// A new certificate covers them; a kept one is not made again for them (they change, and an upgrade keeps the owner's files).
	var lan []string
	for _, p := range machines.SystemPrefixes() {
		lan = append(lan, p.Addr().String())
	}
	ca, err := tlsca.LoadOrCreate(ctx, tlsca.Options{Dir: filepath.Join(cfg.DataDir, "tls"), Secrets: store, Hosts: hosts, ExtraHosts: lan})
	if err != nil {
		return nil, err
	}
	addr := os.Getenv(envAgentAddr)
	if addr == "" {
		addr = defaultAgent
	}
	_, portStr, err := net.SplitHostPort(addr)
	if err != nil {
		return nil, err
	}
	port, err := strconv.Atoi(portStr)
	if err != nil {
		return nil, err
	}

	// The release packages a downloaded installer fetches (machines R5.65): only
	// for a stable release build, and only when the console is reachable from
	// another machine.
	var pkgs *packages.Store
	var pkgSource machines.PackageSource
	consoleURL := ""
	if _, ok := update.ParseVersion(version); ok {
		pkgs = &packages.Store{Source: update.GitHubSource{Base: cfg.Addresses.GitHubAPIURL, Version: version}, Dir: filepath.Join(cfg.DataDir, "packages")}
		pkgSource = pkgs
		if lh, lp, err := net.SplitHostPort(cfg.ListenAddr); err == nil && !webui.IsLoopback(lh) {
			consoleURL = "https://" + net.JoinHostPort(public, lp)
		}
	}

	// The agent installers an SSH push installs and a manual command links to (CRSP304).
	agentInst := newAgentInstallers(cfg.DataDir, version, cfg.Addresses.GitHubAPIURL)
	var agentSource machines.AgentInstallerSource
	if agentInst != nil {
		agentSource = agentInstallerSource{store: agentInst, console: consoleURL}
		// Download once, keep: the installers are cached in the background so the controller can hand them out offline later.
		go func() {
			pctx, cancel := context.WithTimeout(ctx, 15*time.Minute)
			defer cancel()
			if done, err := agentInst.Prefetch(pctx); err != nil {
				logger.Warn("agent installers: not all cached", "cached", len(done), "err", err)
			} else {
				logger.Info("agent installers cached", "count", len(done))
			}
		}()
	}

	// An SSH join to Windows downloads from the controller's own package
	// endpoint when there is one, else from the GitHub release (CRSP123).
	var winPackages machines.WindowsPackageSource = releasePackages{version: version, apiBase: cfg.Addresses.GitHubAPIURL}
	if pkgSource != nil && consoleURL != "" {
		winPackages = controllerPackages{sums: pkgSource, console: consoleURL}
	}

	// The pool lives in the database, so an update or a restart keeps every machine, setting and key (OPS59).
	repo, err := openMachineRepo(ctx, logger, cfg.DataDir, db, rec)
	if err != nil {
		return nil, err
	}
	svc := machines.New(machines.Options{
		Repo: repo, ControllerAddress: public, AgentPort: port, Fingerprint: ca.Fingerprint(),
		OnIdle: idle.call, OnCancel: idle.onCancel, PoolDefaults: pool, SSH: machines.NewSSHRunner(), MinProtocol: minAgentProtocol,
		Packages: pkgSource, ConsoleURL: consoleURL, WindowsPackages: winPackages, AgentInstallers: agentSource,
	})
	hub := newMirrorService(cfg, db, rec, svc, logger)
	cs := caches.New(caches.Options{Machines: svc, Audit: rec, Mirrors: hub, HolderID: cachesHolder})
	lk := agentlink.New(svc)
	pinned, err := depsetup.Load()
	if err != nil {
		return nil, fmt.Errorf("the pinned installer list: %w", err)
	}
	deps := depsetup.NewService(depsetup.Options{Link: lk, Repo: db.DepsJobs(), Audit: depsAudit{rec: rec}, Machines: depsetup.MachinesFrom(svc), List: pinned,
		Log: func(msg string, kv ...any) { logger.Warn(msg, kv...) }})
	lk.Deps = deps
	hs := newHealthService(db, svc, version)
	svc.SetPresenceObserver(hs)
	svc.SetHostRunner(lk)
	// logs.db is its own file (R6.10); failing to open it never stops the controller (R6.9).
	var logStore *logsdb.DB
	var logWriter *logs.FailOpen
	var onLogBatch func(context.Context, string, *agentv1.LogBatch)
	if ls, err := logsdb.Open(ctx, cfg.DataDir); err != nil {
		logger.Warn("logs.db did not open; agent log lines are not kept", "err", err)
	} else {
		logStore, logWriter = ls, logs.NewFailOpen(ls)
		onLogBatch = agentlink.LogSink{Out: logWriter}.LogBatch
	}
	svc.SetHooks(machines.Hooks{ControllerVersion: version, OnLogBatch: onLogBatch,
		// Protocol version 3, the registry path, is offered only when a registry core can open (REG11).
		Registry: registryAvailable(),
		// Protocol version 4: the agents send the CPU and memory of each job (OPS66, ci-run-insights R5.19).
		OnJobSamples: agentlink.ResourceSink{Batches: db.Resources()}.JobSamples,
		OnHello:      func(ctx context.Context, id string, h *agentv1.Hello) { cs.OnHello(ctx, id, h); lk.OnHello(id) },
		OnMessage: func(ctx context.Context, id string, m *agentv1.SessionRequest, reply func(*agentv1.SessionResponse)) bool {
			return lk.OnMessage(id, m) || cs.OnMessage(ctx, id, m, reply) || hs.OnMessage(ctx, id, m)
		}})

	ln, err := (&net.ListenConfig{}).Listen(ctx, "tcp", addr)
	if err != nil {
		return nil, err
	}
	depStore := newDepStore(cfg.DataDir, cfg.Addresses, agentInst)
	depStore.Audit = func(ctx context.Context, actor, action, id string, details map[string]any) {
		_ = rec.Record(ctx, audit.Actor{Login: actor, Source: audit.SourceWeb}, action, audit.Target{Type: "dependency", ID: id}, details)
	}
	svc.SetDepFilesHandler(depStore.Store.Handler())
	mountRecovery(svc, ca, cfg.Addresses.GitHubAPIURL, version)
	link := machines.NewLinkServer(addr, ca, svc)
	go func() {
		logger.Info("agent link listening", "addr", ln.Addr().String())
		if err := link.Serve(tls.NewListener(ln, ca.ServerTLS())); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("agent link stopped", "err", err)
		}
	}()

	runCtx, cancel := context.WithCancel(ctx)
	go svc.Run(runCtx, 5*time.Second, func(err error) { logger.Warn("machines tick", "err", err) })

	// The controller's own machine: the same Join and Session, over loopback.
	agentDir := filepath.Join(cfg.DataDir, "agent")
	if err := os.MkdirAll(agentDir, 0o700); err != nil {
		cancel()
		_ = link.Close()
		return nil, err
	}
	// Whether the owner took this PC out of the pool survives a restart (CRSP496).
	credFile := filepath.Join(agentDir, "local-join")
	svc.SetThisPC(thisPCFile{path: filepath.Join(agentDir, "out-of-pool"), renew: func() error {
		return writeLocalCredential(context.WithoutCancel(ctx), svc, credFile)
	}}, host)
	if err := writeLocalCredential(ctx, svc, credFile); err != nil {
		cancel()
		_ = link.Close()
		return nil, err
	}
	agentStore, err := agent.NewFileStore(filepath.Join(agentDir, "secrets"))
	if err != nil {
		cancel()
		_ = link.Close()
		return nil, err
	}
	loop := net.JoinHostPort("127.0.0.1", portStr)
	done := make(chan struct{})
	// A separately installed crsp-agent on this host that already joined wins:
	// the built-in agent is skipped, so the PC is one machine (R5.1).
	if name, dup, derr := svc.SeparateAgentOnHost(ctx, host); derr == nil && dup {
		logger.Info("the controller's own agent is skipped: this computer is already in the pool through a separately installed agent", "machine", name)
		close(done)
	} else {
		go refreshLocalCredential(runCtx, logger, svc, credFile)
		// The controller holds its own agent's gate directly, so a drain of this
		// machine never waits on a message of the built-in agent (CRSP409).
		sampler := load.NewSampler(agent.OSSys{})
		gate := agent.NewGate(sampler)
		svc.SetLocalHold(func(runners []string) (bool, []machines.JobRef) { return gate.HoldRunners(runners) })
		go func() {
			defer close(done)
			defer svc.SetLocalHold(nil) // the built-in agent stopped or was skipped: drains go through the link
			acfg := agent.Config{
				Controller: loop, Pin: ca.Fingerprint(), LocalCredentialFile: credFile, Secrets: agentStore, DataDir: agentDir,
				Version: version, Logger: logger.With("component", "local-agent"), Caches: agentCacheSource(), DiskFloorGiB: diskFloorFor(cfg),
				Images: agentImageSource(), Redactor: secretRedactor, Sampler: sampler, Gate: gate, PoolUse: poolUseHealth, DockerJobsProbe: dockerJobsProbe, TimingProbe: agent.ProbeGithub, GitRunner: agent.OSRunnerGit{},
			}
			// The runner hooks of this computer's own runners call this agent: without a
			// socket a controller-only install refuses every job-started and job-completed call (CRSP720).
			acfg.HookSocket, acfg.JobDBFor = agentHookSocket(), agentJobDBFor
			// The controller's own machine heals its runner services too: a stopped
			// one (a boot before crsp could give the list right) starts again (R5.182).
			if h, ok := agentRunners(agentDir).(backend.ServiceHealer); ok {
				acfg.Healer = h
			}
			if err := agent.Run(runCtx, acfg); err != nil {
				if strings.Contains(err.Error(), machines.LocalDuplicateMarker) {
					logger.Info("the controller's own agent is skipped: this computer is already in the pool through a separately installed agent", "reason", err.Error())
					return
				}
				logger.Error("the controller's own agent stopped", "err", err)
			}
		}()
	}
	return &machinesRuntime{Service: svc, Caches: cs, Hub: hub, Link: lk, Deps: deps, Health: hs, CA: ca, PublicHost: public, Packages: pkgs, AgentInstallers: agentInst, DepStore: depStore, Secrets: store, LogStore: logStore, LogWriter: logWriter, stop: func() {
		cancel()
		_ = link.Close()
		<-done
		if logWriter != nil {
			logWriter.Close()
			_ = logStore.Close()
		}
	}}, nil
}

// poolDefaults gives machines the Budgets settings for a machine that joins.
func poolDefaults(set *settings.Service) func(context.Context) (machines.PoolDefaults, error) {
	return func(ctx context.Context) (machines.PoolDefaults, error) {
		p, err := set.GetPool(ctx)
		if err != nil {
			return machines.PoolDefaults{}, err
		}
		return machines.PoolDefaults{
			BudgetMemoryPct: p.BudgetMemoryPct, BudgetCPUPct: p.BudgetCPUPct,
			SizeSlotsFromMachine: p.SizeSlotsFromMachine, JobSlots: p.DefaultJobSlots,
			DrainTimeoutMinutes: p.DrainTimeoutMinutes,
		}, nil
	}
}

// diskFloorFor turns the controller's setting into the agent's: the config
// holds 0 for "no floor", the agent takes a negative value for that.
func diskFloorFor(cfg config.Config) int {
	if cfg.DiskFloorGiB <= 0 {
		return -1
	}
	return cfg.DiskFloorGiB
}

// localCredentialEvery is how often the one-time credential file is renewed. The
// credential lives ten minutes; the agent reads the file again whenever the
// controller refuses its key, so the file never holds an expired one (R5.1).
const localCredentialEvery = 5 * time.Minute

// writeLocalCredential makes a one-time local credential and writes it, mode
// 0600, where the controller's own agent reads it.
func writeLocalCredential(ctx context.Context, svc *machines.Service, path string) error {
	cred, err := svc.LocalCredential(ctx)
	if err != nil {
		return err
	}
	return os.WriteFile(path, []byte(cred), 0o600)
}

func refreshLocalCredential(ctx context.Context, logger *slog.Logger, svc *machines.Service, path string) {
	t := time.NewTicker(localCredentialEvery)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			if err := writeLocalCredential(ctx, svc, path); err != nil && ctx.Err() == nil {
				logger.Warn("could not renew the local credential", "err", err)
			}
		}
	}
}

// packageServer is the API's view of the package store; a nil store stays a nil interface.
func packageServer(mr *machinesRuntime) api.PackageServer {
	if mr == nil || mr.Packages == nil {
		return nil
	}
	return mr.Packages
}

// agentInstallerService is the API's view of the agent installer store; a nil store stays a nil interface.
func agentInstallerService(mr *machinesRuntime) api.AgentInstallerService {
	if mr == nil || mr.AgentInstallers == nil {
		return nil
	}
	return mr.AgentInstallers
}

// concreteListenHost is the host of a listen address that names one address of
// this machine: not loopback, not a wildcard, not empty.
func concreteListenHost(listen string) string {
	h, _, err := net.SplitHostPort(listen)
	if err != nil {
		return ""
	}
	h = strings.Trim(h, "[]")
	if ip := net.ParseIP(h); ip == nil || ip.IsLoopback() || ip.IsUnspecified() {
		return ""
	}
	return h
}

// openMachineRepo opens the database-backed pool and, once, imports the
// machines.json an older controller wrote: the file is renamed to a backup and
// never deleted (OPS59). Every machine action also goes to the console audit log.
func openMachineRepo(ctx context.Context, logger *slog.Logger, dataDir string, db *store.Store, rec audit.Recorder) (machines.Repository, error) {
	d, err := machines.OpenDurableRepo(ctx, db.MachinePersister())
	if err != nil {
		return nil, err
	}
	file := filepath.Join(dataDir, machines.MachinesFile)
	snap, ok, err := machines.ReadSnapshotFile(file)
	if err != nil {
		return nil, err
	}
	if ok {
		imported, err := d.Import(ctx, snap)
		if err != nil {
			return nil, err
		}
		if imported {
			backup := file + ".imported-" + time.Now().UTC().Format("20060102T150405Z")
			if err := os.Rename(file, backup); err != nil {
				logger.Warn("machines.json was imported but could not be renamed", "err", err)
			}
			_ = d.Audit(ctx, "system", "machine.import", "machines.json", fmt.Sprintf("%d machines imported, file kept as a backup", len(snap.Machines)))
			logger.Info("machines imported from machines.json into the database", "machines", len(snap.Machines))
		}
	}
	return auditedRepo{DurableRepo: d, rec: rec}, nil
}

// auditedRepo writes the audit entries of the machines service to the console
// audit log as well as to the repository's own list.
type auditedRepo struct {
	*machines.DurableRepo
	rec audit.Recorder
}

func (a auditedRepo) Audit(ctx context.Context, actor, action, subject, detail string) error {
	if audit.Covered(ctx) {
		return nil // a Doctor fix writes the one row itself
	}
	_ = a.DurableRepo.Audit(ctx, actor, action, subject, detail)
	src := audit.SourceSystem
	if actor == "agent" {
		src = audit.SourceAgent
	}
	return a.rec.Record(ctx, audit.Actor{Login: actor, Source: src}, action, audit.Target{Type: "machine", ID: subject}, map[string]any{"summary": detail})
}

// depsAudit writes the consent, undo and restart rows of dependency setup to the audit log (DEP4, DEP10).
type depsAudit struct{ rec audit.Recorder }

func (a depsAudit) Audit(ctx context.Context, actor, action, machineID string, details map[string]any) error {
	return a.rec.Record(ctx, audit.Actor{Login: actor, Source: audit.SourceWeb}, action, audit.Target{Type: "machine", ID: machineID}, details)
}

// thisPCFile keeps "this PC is out of the pool" as a marker file next to the
// built-in agent's files (CRSP496). It holds no secret. Taking it back in writes a
// fresh local credential, so the waiting agent joins on its next try.
type thisPCFile struct {
	path  string
	renew func() error
}

func (f thisPCFile) OutOfPool() bool {
	_, err := os.Stat(f.path)
	return err == nil
}

func (f thisPCFile) SetOutOfPool(out bool) error {
	if !out {
		if err := os.Remove(f.path); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
		if f.renew != nil {
			return f.renew()
		}
		return nil
	}
	return os.WriteFile(f.path, []byte("out of the pool\n"), 0o600)
}
