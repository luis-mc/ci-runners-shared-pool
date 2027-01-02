package doctor

import (
	"context"
	"errors"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/leftovers"
)

// Env is what a check may read (spec 7.1). Every source is read-only; a
// check never writes through it (R5.7).
type Env struct {
	// Now is the time of the run. Checks use it, never time.Now, so tests are exact.
	Now   time.Time
	Scope Scope
	Fleet Fleet
	// GitHub is nil when the App is not set up; GitHub checks then skip.
	GitHub GitHub
	// KVM is nil when no agent reports KVM; the kvm checks then skip.
	KVM KVMSource
	// VM is nil when the VM backend of this machine is not read (the live
	// controller does not read it; `crsp vm doctor` does); the vm checks then skip.
	VM VMSource
	// Engines is nil when no agent reports its container engine; machine.engine then skips.
	Engines EngineSource
	// ContainerDNS is nil when no agent reports its pool containers' resolver; machine.container.dns then skips.
	ContainerDNS ContainerDNSSource
	// PoolHealth is nil when no agent reports its pool supervisor; machine.pool.supervisor and machine.kernel.lockup then skip (CRSP965).
	PoolHealth PoolHealthSource
	// RunnerLimits is nil when no agent reports its runner services' jobs; machine.runner.oldlimit then skips (CRSP832).
	RunnerLimits RunnerLimitSource
	// GitHubTiming is nil when no agent reports its time to GitHub; machine.github.timing then skips (CRSP832).
	GitHubTiming GitHubTimingSource
	// GitRunner is nil when no agent reports git as the runner account; machine.git.timing and machine.git.mirror then skip (CRSP869, CRSP870).
	GitRunner GitRunnerSource
	// MirrorRepos is nil when the git mirror is not read; machine.git.mirror then skips (CRSP870).
	MirrorRepos MirrorReposSource
	// VMStarts is nil when no agent reports start times of Windows VM jobs; machine.vm.start then reports nothing (CRSP901).
	VMStarts VMStartSource
	// Demand is nil when the demand source is not running; demand.quiet then skips.
	Demand DemandSource
	// Ephemeral says whether the pool can make an ephemeral runner; nil makes
	// repo.ephemeral_capacity skip.
	Ephemeral EphemeralSource
	// Postgres is nil when no Postgres server is read; runner.postgres_logins then skips.
	Postgres PostgresSource
	// Timers says whether crsp's job and run timers enforce; nil makes
	// timers.mode skip.
	Timers TimerSource
	// RunnerPin is the pinned runner version against the newest release; nil
	// makes runner.pin_age skip.
	RunnerPin RunnerPinSource
	// AgentPackages says what agent installers the release of this controller holds; nil makes
	// install.agent_packages skip.
	AgentPackages AgentPackageSource
	// ListenerGate says whether the listener gate enforces; nil makes
	// listener.gate skip.
	ListenerGate GateSource
	// PoolName is the pool's name label; RunnerPrefix starts the name of every
	// runner the product makes (default "crsp-").
	PoolName string
	// SessionWait is how long after a restart a refused session is expected
	// (pool setting session_wait_minutes); zero means 3 minutes.
	SessionWait  time.Duration
	RunnerPrefix string

	memo *memo
}

// DefaultRunnerPrefix starts the name of runners the product makes.
const DefaultRunnerPrefix = "crsp-"

// Prefix returns the runner name prefix in use.
func (e Env) Prefix() string {
	if e.RunnerPrefix != "" {
		return e.RunnerPrefix
	}
	return DefaultRunnerPrefix
}

type memoEntry struct {
	once sync.Once
	val  any
	err  error
}

type memo struct {
	mu sync.Mutex
	m  map[string]*memoEntry
}

// Memo runs fn once per key in one run and returns its result to every
// caller, so a full run reads each repository's variables, workflow files and
// runner list once (R6.2). Without a run (nil memo) it just calls fn.
func (e Env) Memo(key string, fn func() (any, error)) (any, error) {
	if e.memo == nil {
		return fn()
	}
	e.memo.mu.Lock()
	ent, ok := e.memo.m[key]
	if !ok {
		ent = &memoEntry{}
		e.memo.m[key] = ent
	}
	e.memo.mu.Unlock()
	ent.once.Do(func() { ent.val, ent.err = fn() })
	return ent.val, ent.err
}

// ErrUnreachable is returned by a source that could not be reached (an agent
// that is offline, GitHub that does not answer). A check turns it into skip (R5.5).
var ErrUnreachable = errors.New("unreachable")

// GitHub is the part of the GitHub adapter the doctor reads with.
type GitHub interface {
	GetApp(ctx context.Context) (github.App, error)
	GetInstallation(ctx context.Context, installationID int64) (github.Installation, error)
	ListRunners(ctx context.Context, installationID int64, scope github.RunnerScope) ([]github.Runner, error)
	ListVariables(ctx context.Context, installationID int64, owner, repo string) ([]github.Variable, error)
	ListWorkflowFiles(ctx context.Context, installationID int64, owner, repo string, etags map[string]string) ([]github.WorkflowFile, error)
}

// Fleet is the controller's own data: machines, runners and repositories.
type Fleet interface {
	Machines(ctx context.Context) ([]Machine, error)
	// Runners lists the runners the product manages, from the database.
	Runners(ctx context.Context) ([]Runner, error)
	// Services lists the runner services found in the OS service list of a
	// machine, asked from its agent (R5.11). ErrUnreachable when the agent does not answer.
	Services(ctx context.Context, machineID string) ([]OSService, error)
	// Repositories lists repositories that have the pool on.
	Repositories(ctx context.Context) ([]Repository, error)
}

// CacheUsage is what an agent measured of one runner's cache folder: the bytes
// it holds and its declared cap (0 when it has none).
type CacheUsage struct {
	MachineID, RunnerName string
	// Kind is tool_cache or rust_cache.
	Kind      string
	Size, Cap int64
}

// CacheFleet is the optional part of Fleet that lists the measured caches
// (caches R5.42). A Fleet that does not have it makes the cache checks skip.
type CacheFleet interface {
	Caches(ctx context.Context) ([]CacheUsage, error)
}

// LeftoverFleet is the optional part of Fleet that scans a machine for runner
// leftovers no controller owns (R5.48). The scan reads only. ErrUnreachable
// when the agent does not answer; any other error is shown as the reason the
// check skipped. A Fleet that does not have it makes machine.runner_leftovers skip.
type LeftoverFleet interface {
	Leftovers(ctx context.Context, machineID string) (leftovers.Scan, error)
}

// Machine is a machine as the checks need it.
type Machine struct {
	ID, Name, OS string
	Online       bool
	// IsController is true for the PC that runs the controller (CRSP908): some fixes do nothing there.
	IsController bool
	LastSeen     time.Time
	// State is active, drained, draining or removing.
	State string
	// Load is nil when no sample exists yet.
	Load *Load
	// BudgetMemoryPct and BudgetCPUPct are the machine's load budget.
	BudgetMemoryPct, BudgetCPUPct int
	// OverBudgetSince is when the load went over the budget and stayed; zero when under it.
	OverBudgetSince time.Time
	// LoadWarnSince is when the machine went over its budget with jobs running
	// and the controller's load watch raised its warning; zero when none (scheduling R5.77).
	LoadWarnSince time.Time
	// RunningJobs name the jobs that hold a slot ("repo job").
	RunningJobs []string
	// DiskFreeBytes and DiskTotalBytes describe the work volume; nil when unknown.
	DiskFreeBytes, DiskTotalBytes *int64
	// PauseReason is why the machine takes no new jobs ("disk_low", "paused",
	// "on_battery", ...); empty while it accepts.
	PauseReason string
	// DiskFloorGiB is the free-disk floor in force on the machine, in GiB
	// (runners R5.83); 0 when unknown or off.
	DiskFloorGiB int
	// LargestFolders names the biggest crsp folders on the machine ("path size"),
	// biggest first, for the disk finding (R5.37); empty when not reported.
	LargestFolders []string
	// Admin is true when the doctor on this machine runs with administrator
	// rights, for checks that need them (R5.13). Reported by the agent.
	Admin bool
	// LightSlots is the machine's light slot setting (scheduling R5.1).
	LightSlots int
	// JobSlots is the machine's job slot setting and GateMaxWaitMin its hold
	// limit; 0 means unknown. RunnerPeak is the most runners one repository
	// can use on the machine (pool runners plus its own), RunnerPeakRepo the
	// repository that has them; empty when only pool runners exist
	// (scheduling R5.73, R5.75).
	JobSlots, GateMaxWaitMin int
	RunnerPeak               int
	// LinuxRunners is how many Linux pool runners the machine has and
	// LinuxRunnersUsable how many of them can take a job (runner.linux).
	LinuxRunners, LinuxRunnersUsable int
	// LinuxPoolWedged is true when a Linux pool runner of the machine failed
	// because the pool container does not answer (OPS120): only a restart of
	// Docker Desktop clears it.
	LinuxPoolWedged bool
	RunnerPeakRepo  string
	// DockerCompact is the Docker disk compact policy and what the agent
	// reported; nil when the machine has no Docker disk file to compact.
	DockerCompact *DockerCompact
	// PoolMemory is the pool size and the memory of the machine, against what
	// the PC itself uses (machine.pool.memory, OPS61); zero when not known.
	PoolMemory PoolMemory
	// ResetSigns say why the machine's settings or runners may have gone back
	// to the defaults: a rejoin, default settings after chosen ones, runner
	// records of a machine that is not in the pool (machine.reset, R5.61).
	ResetSigns []string
	// CPUCap is what the agent last said about the CPU cap; nil when it said nothing (machine.cpucap).
	CPUCap *CPUCap
}

// CPUCap is the CPU cap of a machine as its agent reported it (machines R5.64).
type CPUCap struct {
	// WantedPct is the cap chosen in the settings; AppliedPct the one the report is about.
	WantedPct, AppliedPct int
	// State is applied, applying, failed or not_supported.
	State string
	// Detail is the agent's sentence for a failed or unsupported cap.
	Detail string
}

// PoolMemory is what the machine.pool.memory check reads (machines R5.68).
type PoolMemory struct {
	// TotalBytes is the memory of the machine.
	TotalBytes int64
	// PoolGiB is the configured pool memory; 0 when none is set.
	PoolGiB float64
	// WSLCapBytes is the `.wslconfig` memory cap; 0 when the file sets none.
	WSLCapBytes int64
	// HostP95Bytes is the 7-day p95 of the memory the PC uses without the pool.
	// HostReady is true once the agent has 24 hours of samples.
	HostP95Bytes int64
	HostReady    bool
	// Verdict is the controller's own pool-size check (machines R5.58, R5.68) for the saved size: the same answer the
	// Runners tab shows (LOOK496). Nil only in a test that has no controller behind it.
	Verdict *PoolVerdict
}

// PoolVerdict is the result of the controller's pool-size check for the size a machine has now.
type PoolVerdict struct {
	// Known is false while the controller lacks the figures (no facts or no load yet); the check then says nothing.
	Known bool
	// OK is true when the size fits. Reason says why not, in the controller's words.
	OK     bool
	Reason string
	// RoomGiB is what the PC can spare for the pool.
	RoomGiB float64
}

// DockerCompact is what the machine.docker.compact check reads (caches R5.51 to R5.54).
type DockerCompact struct {
	// Enabled is the policy: on, or automatic with a disk file.
	Enabled bool
	// CanCompact is true when the agent has the administrator rights.
	CanCompact bool
	// FileBytes and UsedBytes are the sizes the agent reported.
	FileBytes, UsedBytes int64
	UsedKnown            bool
}

// Load is the newest load sample.
type Load struct {
	MemoryPct, CPUPct float64
	MemoryKnown       bool
	CPUKnown          bool
	SampledAt         time.Time
	// MemoryWarn and MemoryHold are the host memory pressure (machine.memory.high, CRSP978).
	MemoryWarn, MemoryHold bool
	// WSLVMBytes is what WSL holds (0 without WSL), CrspBytes what crsp holds beside it.
	WSLVMBytes, CrspBytes int64
}

// Runner is a runner the product manages.
type Runner struct {
	ID, Name    string
	MachineID   string
	MachineName string
	OS          string
	Kind        string // persistent or ephemeral
	// State is the runner's own state in the product: paused and draining mean
	// it was told to take no new job, so its listener and service are stopped
	// on purpose and GitHub lists it offline (runners R5.4, doctor R5.69).
	State string
	// UncleanReason is why the clean-up after a job failed; the runner takes
	// no new job until it is clean (runners R5.90).
	UncleanReason string
	// Labels are the labels the runner carries.
	Labels []string
	// LegacyLight is true for a light runner an older version made; the
	// reconcile removes it (decision D110). LightRemovalProblem is why the last
	// try to remove it failed; empty while no try failed.
	LegacyLight         bool
	LightRemovalProblem string
	// GitHubRunnerID is set once registered.
	GitHubRunnerID int64
	// CreatedAt is when crsp made the runner; zero when unknown. A runner younger than registerGrace may not be on
	// GitHub's list yet (LOOK496).
	CreatedAt time.Time
	// ServiceName is the OS service name of a persistent runner.
	ServiceName string
	// InstallationID and Scope say where it registered.
	InstallationID int64
	Scope          github.RunnerScope
	// FolderReadable is false when the agent could not read the runner folder
	// (it is locked to the runner's account, R5.13).
	FolderReadable bool
	// HookProblems lists problems with the job hooks found by the agent: a
	// missing hook, a .cmd hook, one in a user profile (R5.14). Empty is fine.
	HookProblems []string
	// HookProbe is what the agent saw when it ran the runner's job-started hook
	// as the service account in probe mode; nil when it did not run it (R5.29).
	HookProbe *HookProbe
	// ListenerKnown is true when the agent looked for the runner's listener
	// processes (Runner.Listener started from the runner folder). ListenerPIDs
	// are their process ids; ServiceRunning is the service state (R5.30).
	ListenerKnown  bool
	ListenerPIDs   []int
	ServiceRunning bool
	// SessionRefused is true when the listener's recent output says "a session
	// for this runner already exists"; RestartedAt is when the pool, VM or
	// service of the runner was last started (runners R5.67, doctor R5.39).
	SessionRefused bool
	RestartedAt    time.Time
	// ToolCache is what the agent saw in the runner's tool cache; nil when it
	// did not look (R5.35).
	ToolCache *ToolCacheProbe
	// CacheWrite is what the agent saw when it tried to write the shared tool
	// folders as the runner's own user; nil when it did not look (caches R5.57).
	CacheWrite *CacheWriteProbe
	// Tools is what the agent saw of the common tools on the runner's PATH as
	// its service sees it; nil when it did not look (doctor R5.63).
	Tools *ToolsProbe
	// ToolPlan is the tool plan of the runner's repository set against the machine's tool store (Windows and
	// macOS, runners R5.119); nil when the agent did not look or the OS has no store.
	ToolPlan *ToolPlanProbe
	// SymlinkWanted is true when the machine or label setting asks for the
	// symbolic link right for this runner (runners R5.14). Symlink is what the
	// agent read; nil when it did not look (R5.42).
	SymlinkWanted bool
	Symlink       *SymlinkProbe
	// Logon is what the agent saw of the service account's right to log on as
	// a service and of the service itself, after it gave the right again; nil
	// when it did not look (runners R5.89, doctor R5.45).
	Logon *LogonProbe
}

// LogonProbe is what the agent saw of one Windows runner service: the account,
// whether it holds SeServiceLogonRight, and whether the service runs.
type LogonProbe struct {
	Service string
	Account string
	// Known is false when the agent could not read the rights of the account.
	Known bool
	// Held is true when the account holds SeServiceLogonRight.
	Held bool
	// Running is true when the service runs.
	Running bool
	// Problem is why the service did not start after the agent's one retry.
	Problem string
}

// SymlinkProbe is what the agent read about the symbolic link right of a
// Windows runner's account. It only reads; Developer Mode is never turned on.
type SymlinkProbe struct {
	// Held is true when the account holds SeCreateSymbolicLinkPrivilege.
	Held bool
	// DeveloperMode is true when Windows Developer Mode is on (a non-admin
	// account can then link without the right).
	DeveloperMode bool
	// Err is set when the agent could not read the right.
	Err string
}

// SymlinkProbeFrom maps what an agent reported about symbolic links to the
// probe of a runner (R5.42). known false gives nil, so the check skips. The
// agent can link either by the right or by Developer Mode; when it can link
// and Developer Mode is off, it is the right that holds.
func SymlinkProbeFrom(known, canLink, developerMode bool, errText string) *SymlinkProbe {
	if !known {
		if errText == "" {
			return nil
		}
		return &SymlinkProbe{Err: errText}
	}
	return &SymlinkProbe{Held: canLink && !developerMode, DeveloperMode: developerMode}
}

// ToolsProbe is the common tools found on one runner's PATH. Err is set when
// the agent could not run the probe; the check then skips the runner.
type ToolsProbe struct {
	Err   string
	Tools []ToolProbe
}

// ToolPlanProbe is the tool plan against the tool store. Err is set when the agent could not make the plan
// (the scan failed, a tools: entry is wrong); the check then skips the runner.
type ToolPlanProbe struct {
	Err   string
	Items []ToolPlanItem
}

// ToolPlanItem is one tool and version of the plan and whether the store has it.
type ToolPlanItem struct {
	Tool, Version string
	Present       bool
	// Hint says what the owner does when the tool is missing and only the owner can add it: which Xcode to
	// install (the store never downloads Xcode).
	Hint string
}

// ToolProbe is one tool: found or not, and the first line of its version output.
type ToolProbe struct {
	Name    string
	Found   bool
	Version string
}

// CacheWriteProbe is the result of trying to create a file in each shared tool
// folder (cargo-target, cargo-home, rustup-home, xwin, ...) as the runner's own
// user. Root and Group are the shared tools folder and the group that owns it.
type CacheWriteProbe struct {
	Root  string
	Group string
	Dirs  []CacheDirProbe
}

// CacheDirProbe is one folder tried; Err is empty when the runner could write.
type CacheDirProbe struct {
	Dir string
	Err string
}

// ToolCacheProbe is what the agent found in a runner's tool cache (_work/_tool
// or the configured tool cache folder), seen as the runner's account.
type ToolCacheProbe struct {
	// Dir is the folder that was looked at.
	Dir string
	// Err is set when the account could not read a file there (for example
	// "Access is denied"). File is the file that failed.
	Err  string
	File string
	// OwnerKnown is true when the agent read the owner and inheritance of the
	// files instead of opening one. WrongOwner lists files whose owner is not
	// the runner account; NotInherited lists files with inheritance off.
	OwnerKnown   bool
	WrongOwner   []string
	NotInherited []string
}

// HookProbe is the result of one run of a runner's real job-started hook script
// as the runner's service account, with CRSP_HOOK_PROBE=1, so the probe takes
// no slot and starts no job (R5.29).
type HookProbe struct {
	// Err is set when the script could not be started at all (no PowerShell,
	// no /bin/sh, a script the account may not read or run).
	Err      string
	ExitCode int
	// Output is what the script printed, secrets removed by the redactor.
	Output string
}

// OSService is one runner service from the OS service list (R5.11).
type OSService struct {
	// Name is the service, unit or launchd label, such as "actions.runner.org-repo.name".
	Name string
	// RunnerName is the runner name parsed from Name.
	RunnerName string
	// Scope is "owner-repo" or the organization, parsed from Name.
	Scope string
	// Running is true when the service runs now.
	Running bool
	// Automatic is true when it starts with the machine. AutomaticKnown is
	// false when the OS did not say.
	Automatic      bool
	AutomaticKnown bool
}

// Repository is a repository with the pool on.
type Repository struct {
	ID             int64
	FullName       string
	Owner, Name    string
	InstallationID int64
	// DefaultBranch is where the workflows are read from.
	DefaultBranch string
	// Expected holds the value the product would write for each variable,
	// keyed by variable name, for OSes the policy enables. A JSON list.
	Expected map[string]string
	// EphemeralOnly is true when the repository's jobs go to ephemeral runners
	// only (github-integration R5.60).
	EphemeralOnly bool
	// Where is where the repository's jobs go now: "crsp", "hosted" or
	// "waiting"; HostedOSes are the OSes on GitHub-hosted runners, WaitingOSes
	// the ones whose jobs wait for a machine. FallbackOn is the setting
	// (github-integration R5.42 to R5.46).
	Where       string
	HostedOSes  []string
	WaitingOSes []string
	FallbackOn  bool
	// SwitchOpen is true when the repository's runs-on change goes by pull
	// request, or a Switch to crsp runners offer is open (jobs on GitHub-hosted
	// runners). Either needs the optional permissions of the pull request.
	SwitchOpen bool
}

// InScopeMachine is a helper for checks.
func (e Env) InScopeMachine(m Machine) bool { return e.Scope.MatchMachine(m.ID, m.Name) }

// InScopeRepository is a helper for checks.
func (e Env) InScopeRepository(r Repository) bool { return e.Scope.MatchRepository(r.ID) }

// KVMState is what the agent saw of KVM for one machine and pool (doctor
// R5.32, machines R5.53). A machine with KVM off in the pool is not listed.
type KVMState struct {
	Machine Machine
	// HostDevice is true when /dev/kvm exists on the host (the WSL VM on Windows).
	HostDevice bool
	// ContainerUsable is true when /dev/kvm opens inside a pool container.
	ContainerUsable bool
	// LabelPresent is true when the pool's runners carry the kvm label.
	LabelPresent bool
	// LoaderRunning is true when the privileged kvm loader service of the
	// compose file runs (WSL2 only).
	LoaderRunning bool
	// WaitedOut is true when the pool gave up waiting for /dev/kvm and started without it.
	WaitedOut bool
	// NestedKnown is false when .wslconfig could not be read; Nested is then ignored.
	NestedKnown, Nested bool
	// ModuleKnown is false when the WSL VM could not be asked; ModuleLoaded is
	// then ignored. ModuleLoaded is true when kvm_intel or kvm_amd is loaded in
	// the WSL VM (Windows only, machines R5.53).
	ModuleKnown, ModuleLoaded bool
}

// EngineState is the container engine an agent found on its machine (runners
// R5.47, machines R5.18).
type EngineState struct {
	Machine Machine
	// Kind is docker-wsl2-windows-cli, docker-wsl2-wsl, docker-desktop,
	// docker-native or none.
	Kind    string
	Usable  bool
	Version string
	Reason  string
	// WSLSilent is true when wsl.exe is there and does not answer (OPS147): the row says so in plain words,
	// with the one fix, and offers no button (the fix engine has no action that restarts the WSL service).
	WSLSilent bool
}

// EngineSource lists the engine per machine; ErrUnreachable when an agent does not answer.
type EngineSource interface {
	Engines(ctx context.Context) ([]EngineState, error)
}

// ContainerDNSPool is the resolver state of one pool container (CRSP719).
type ContainerDNSPool struct {
	Pool       string
	Persistent bool
	// Failing are the probe names its resolver does not answer.
	Failing []string
	// Servers are the resolvers it was made with; none is the engine's own.
	Servers []string
}

// ContainerDNSState is what one machine reported of its pool containers' DNS.
type ContainerDNSState struct {
	Machine Machine
	// CanFix is true when the agent understands the fix.
	CanFix bool
	Pools  []ContainerDNSPool
}

// ContainerDNSSource lists the pool containers' DNS per machine; ErrUnreachable when no agent answers.
type ContainerDNSSource interface {
	ContainerDNS(ctx context.Context) ([]ContainerDNSState, error)
}

// RunnerLimitState is what one machine reported of its runner services and their Windows jobs (CRSP832).
type RunnerLimitState struct {
	Machine Machine
	// CanFix is true when the agent understands the restart fix.
	CanFix bool
	// Services are all the runner services the agent looked at; Stuck are the ones in an old limit.
	Services int
	Stuck    []string
	// CPUPct is the lowest CPU limit in percent of all cores that a stuck service's old job holds, 0 when none is known;
	// Time is true when one of them also has a time limit (CRSP868).
	CPUPct int
	Time   bool
}

// RunnerLimitSource lists the runner services' job state per machine; ErrUnreachable when no agent answers.
type RunnerLimitSource interface {
	RunnerLimits(ctx context.Context) ([]RunnerLimitState, error)
}

// GitHubTimingState is how long the agent process of a machine took to resolve and connect to GitHub (CRSP832).
type GitHubTimingState struct {
	Machine Machine
	DNSMs   int64
	TLSMs   int64
	// Error is why a step failed; empty when both worked.
	Error string
}

// GitHubTimingSource lists the time to GitHub per machine; ErrUnreachable when no agent answers.
type GitHubTimingSource interface {
	GitHubTiming(ctx context.Context) ([]GitHubTimingState, error)
}

// GitRewrite is one `url.<Mirror>.insteadOf = <Upstream>` pair of a git config.
type GitRewrite struct {
	Mirror   string
	Upstream string
}

// GitRunnerState is what the agent of a machine saw when it ran git as the account of a runner service (CRSP869, CRSP870).
type GitRunnerState struct {
	Machine Machine
	// Account is the runner account git ran as.
	Account string
	// LsRemoteMs is the time of one `git ls-remote`; TimedOut says it hit the cap and was stopped.
	LsRemoteMs int64
	TimedOut   bool
	// LsRemoteError is why ls-remote failed for a reason other than time; empty when it worked.
	LsRemoteError string
	// RewritesKnown is false when the rewrites could not be read (RewritesError says why).
	RewritesKnown bool
	RewritesError string
	Rewrites      []GitRewrite
}

// GitRunnerSource lists git as the runner account per machine; ErrUnreachable when no agent answers.
type GitRunnerSource interface {
	GitRunner(ctx context.Context) ([]GitRunnerState, error)
}

// MirrorReposSource lists the repositories the git mirror holds (owner/repo).
type MirrorReposSource interface {
	MirrorRepos(ctx context.Context) ([]string, error)
}

// VMStartState is how long the start of Windows VM jobs took on a machine: the median over its latest starts and of
// each start stage (CRSP901, runners R5.161).
type VMStartState struct {
	Machine  Machine
	Count    int
	MedianMs int64
	TargetMs int64
	Stages   []VMStartStage
	// Slowest is the stage with the largest median.
	Slowest string
}

// VMStartStage is the median of one start stage, in milliseconds.
type VMStartStage struct {
	Name string
	Ms   int64
}

// VMStartSource lists the start times per machine that has started a Windows VM job; ErrUnreachable when no agent answers.
type VMStartSource interface {
	VMStarts(ctx context.Context) ([]VMStartState, error)
}

// KVMSource lists the KVM state per machine; ErrUnreachable when an agent does not answer.
type KVMSource interface {
	KVM(ctx context.Context) ([]KVMState, error)
}

// QuietDemand is a repository whose queued jobs for the pool the demand source
// has not seen for the allowed time (github-integration R5.37).
type QuietDemand struct {
	Repository string
	// Queued is how many queued jobs GitHub lists for the pool.
	Queued int
	// Since is when the quiet started.
	Since time.Time
	// Restarted is true once the controller restarted the demand loop for it.
	Restarted   bool
	RestartedAt time.Time
}

// EphemeralSource says whether an ephemeral pool ceiling slot exists on an
// online machine (doctor R5.47).
type EphemeralSource interface {
	EphemeralCapacity(ctx context.Context) (bool, error)
}

// UncleanLister is an optional part of Fleet: the runners with a failed
// clean-up, pool runners included (doctor R5.46). Without it the check reads
// Fleet.Runners.
type UncleanLister interface {
	UncleanRunners(ctx context.Context) ([]Runner, error)
}

// DemandSource lists the repositories whose demand source is quiet while jobs
// wait. The controller's watchdog keeps it; a check only reads it.
type DemandSource interface {
	QuietDemand(ctx context.Context) ([]QuietDemand, error)
}

// IngestHealth is the job poller's record of its rounds (CRSP663). Zero times mean no round has run yet.
type IngestHealth struct {
	Started, LastRound, LastSuccess time.Time
	LastError                       string
	LastErrorAt                     time.Time
	Repositories                    int
	// WaitUntil is the end of a rate-limit wait; zero when not waiting.
	WaitUntil time.Time
}

// IngestSource is the optional second half of Env.Demand: the controller's job poller says how its rounds went.
// Without it jobs.ingest skips.
type IngestSource interface {
	IngestHealth(ctx context.Context) (IngestHealth, error)
}

// TimerSource tells whether the timers stop jobs and cancel runs (enforce on)
// or only report (observe mode, scheduling R5.99). A check only reads it.
type TimerSource interface {
	TimersEnforced(ctx context.Context) (bool, error)
}

// GateSource tells whether the listener gate of persistent runners acts (enforce
// on) or only reports (observe mode, runners R5.134). A check only reads it.
type GateSource interface {
	GateEnforced(ctx context.Context) (bool, error)
}

// VMTool is one program the VM backend runs.
type VMTool struct {
	Name  string
	Found bool
}

// VMDisk is what the cache holds of one distro: the downloaded image, its
// prepared base disk and the package list that base was built with (caches
// R5.46).
type VMDisk struct {
	Distro string
	// ImagePresent is false when the cache has no image of the distro.
	ImagePresent bool
	// ImageChecked is false when the file could not be read to its end;
	// ImageOK is then ignored. ImageOK is true when the digest of the file
	// starts with the digest in its name.
	ImageChecked, ImageOK bool
	// BasePresent is true when the prepared base disk of the image exists.
	BasePresent bool
	// Packages is the manifest of the base disk; empty when it has none.
	Packages []string
}

// VMState is what the VM backend of one machine looks like (caches R5.46,
// `crsp vm doctor`).
type VMState struct {
	Machine Machine
	// Accelerator names the hypervisor this OS uses: KVM, Hyper-V or
	// Virtualization.framework. AccelKnown is false when it could not be asked.
	Accelerator         string
	AccelKnown, AccelOK bool
	AccelDetail         string
	Tools               []VMTool
	SeedTool            VMTool
	Disks               []VMDisk
	CacheDir            string
	// FreeKnown is false when the free space could not be read.
	FreeKnown             bool
	FreeBytes, FloorBytes int64
	// Bridge is the network bridge the VMs may use; BridgeKnown is false when
	// the OS has no such thing to ask or it could not be asked.
	Bridge                     string
	BridgeKnown, BridgePresent bool
	// Needed lists the packages the runners need in the base disk.
	Needed []string
}

// VMSource reads the VM backend of this machine.
type VMSource interface {
	VM(ctx context.Context) (VMState, error)
}

// PostgresLogin is a Postgres login of a pool's server and the shared owner
// role it belongs to (runners R5.97).
type PostgresLogin struct {
	Name, OwnerRole string
	// SelfGrant: createrole_self_grant is 'set, inherit' on the login (OPS54).
	SelfGrant bool
	// Attrs is the login's role attributes as a stable text; Members the roles
	// it is a member of, sorted. The check compares them across the logins of
	// one owner role.
	Attrs   string
	Members []string
}

// PostgresSource lists the runner logins of the pool's Postgres server
// (doctor R5.59). Read only; removing one is a separate action.
type PostgresSource interface {
	PostgresLogins(ctx context.Context) ([]PostgresLogin, error)
}

// RunnerPinStatus is what the daily runner-pin check last found.
type RunnerPinStatus struct {
	Known      bool
	Pinned     string
	Latest     string
	BehindDays int
}

// RunnerPinSource tells how far the pinned runner version is behind the newest
// release (operations R5.20). A check only reads it.
type RunnerPinSource interface {
	RunnerPin() RunnerPinStatus
}

// AgentPackageStatus is what the release this controller was built from holds for the agents (operations R5.128,
// R5.135). Version is the release; the lists name the targets (win-x64, linux-arm64.deb, ...) it lacks.
type AgentPackageStatus struct {
	Version         string
	MissingArchives []string
	MissingNative   []string
}

// AgentPackageSource reads the agent installers of the release. It returns an error when the release is not
// known (offline, no cache): the check then skips.
type AgentPackageSource interface {
	AgentPackages(ctx context.Context) (AgentPackageStatus, error)
}

// PoolHealthState is what one machine reported of its persistent pool (CRSP965).
type PoolHealthState struct {
	Machine Machine
	// BeatAge is how long ago the pool supervisor did its last tick.
	BeatAge time.Duration
	// LogRead says the kernel log was readable; Lockups are its soft-lockup lines about the pool.
	LogRead bool
	Lockups []string
}

// PoolHealthSource lists the pool health per machine; ErrUnreachable when no agent answers.
type PoolHealthSource interface {
	PoolHealth(ctx context.Context) ([]PoolHealthState, error)
}
