// LOOK368 (owner decisions D87 to D96, research RES23 sections 3 and 4): the words of the runner model. Linux jobs run
// in a fresh container each time; Windows and macOS jobs run on a persistent runner, cleaned between jobs. They go in
// content.md, "Runner model words". Data in, words out: no markup here.

export type System = 'linux' | 'windows' | 'macos';
export type SizeName = 'small' | 'medium' | 'large';

export const SYSTEM_WORD: Record<System, string> = {
  linux: 'Linux',
  windows: 'Windows',
  macos: 'macOS',
};

/** D88: how each system runs its jobs, one plain line, never a Type question. */
export const HOW_LINE: Record<System, string> = {
  linux: 'Linux jobs: a container for each job',
  windows: 'Windows jobs: cleaned between jobs',
  macos: 'macOS jobs: cleaned between jobs',
};
/** A Linux machine without Docker keeps its runner on the machine itself (no container to start). */
export const HOW_LINE_NO_DOCKER =
  'Linux jobs: run on the machine itself, cleaned between jobs (no Docker here)';

/**
 * The size words (RES23 Q2, LOOK372 D647; LOOK394 D720): a Windows or macOS runner's size is the Largest job one of its jobs may
 * be. It reserves nothing: the machine's one CI budget is shared by all its jobs.
 */
export const SIZE_WORD: Record<SizeName, string> = {
  small: 'Small: up to 2 CPUs, 4 GB',
  medium: 'Medium: up to 4 CPUs, 8 GB',
  large: 'Large: up to 8 CPUs, 16 GB',
};
export const LARGEST_JOB = 'Largest job';
export const LARGEST_JOB_HELP =
  "The most one job on this runner may use. It reserves nothing: every job shares the machine's one CI budget.";
/**
 * CRSP935: the machine's Runners tab says what the size is. The column is Job limit (the size's name); the line above the table
 * says once what each size lets one job take from the machine's shared CI budget. It reserves nothing per runner.
 */
export const JOB_LIMIT = 'Job limit';
export const SIZE_NAME: Record<SizeName, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};
export const jobLimitLine = (sizes: readonly SizeName[]): string => {
  const one = (size: SizeName) =>
    `${plural(SIZE_NEED[size].cpus, 'CPU')}, ${SIZE_NEED[size].gb} GB`;
  const order = (['small', 'medium', 'large'] as const).filter((x) => sizes.includes(x));
  const share = "of the machine's shared CI budget. Nothing is reserved for a runner.";
  return order.length === 1
    ? `One job can use up to ${one(order[0]!)} ${share}`
    : `One job can use up to ${order.map((x) => `${one(x)} (${SIZE_NAME[x]})`).join(', ')} ${share}`;
};
/** The cap as a short phrase: "up to 4 CPUs, 8 GB". */
export const upTo = (size: SizeName): string => {
  const n = SIZE_NEEDS[size];
  return `up to ${plural(n.cpus, 'CPU')}, ${n.gb} GB`;
};
/** D647: what one job or persistent runner of a size holds. */
export const SIZE_NEED: Record<SizeName, { cpus: number; gb: number }> = {
  small: { cpus: 2, gb: 4 },
  medium: { cpus: 4, gb: 8 },
  large: { cpus: 8, gb: 16 },
};
const SIZE_NEEDS = SIZE_NEED;
export const SIZE_SHORT: Record<SizeName, string> = {
  small: 'small',
  medium: 'medium',
  large: 'large',
};

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;
export const jobsWord = (n: number) => plural(n, 'job');
export const cpusWord = (n: number) => plural(n, 'CPU');

export const MODEL_WORDS = {
  // Machine page (D89, D92, D95)
  paneTitle: 'Jobs on this machine',
  runsTitle: 'This machine runs',
  howWord: { container: 'ephemeral', kept: 'persistent', none: 'none yet' } as const,
  budgetName: 'CI budget',
  /** LOOK373 (D651): the Repositories list, column "Runs on", for a repository on the pool. */
  runsOnFresh: 'Ephemeral container',
  runsOnKeptOrFresh: 'Persistent runner or ephemeral container',
  /** D646: the CI budget in CPUs and GB of the machine, never a percent. */
  budget: (cpus: number, totalCpus: number, gb: number, totalGb: number) =>
    `Jobs may use ${cpus} of ${totalCpus} CPUs and ${gb} of ${totalGb} GB`,
  budgetShort: (cpus: number, totalCpus: number, gb: number, totalGb: number) =>
    `${cpus} of ${totalCpus} CPUs, ${gb} of ${totalGb} GB`,
  budgetMeasured: (cpus: number, gb: number) =>
    `Recommended: ${cpusWord(cpus)} and ${gb} GB, from 7 days of measured use.`,
  budgetMeasuring: (hoursLeft: number) =>
    `Measuring this machine's own use: a recommendation in ${hoursLeft} h. Until then crsp keeps to 2 CPUs and 4 GB for new jobs.`,
  basisName: 'Basis',
  basis: { measured: 'measured', measuring: 'measuring' } as const,
  /** D721: one line per system, the most jobs of it at once. */
  atOnceName: (os: System, wsl: boolean) =>
    `${SYSTEM_WORD[os]} jobs${os === 'linux' && wsl ? ' (WSL 2)' : ''}`,
  atOnce: (n: number) => `up to ${n} at once`,
  atOnceLine: (os: System, n: number, wsl: boolean) =>
    `${SYSTEM_WORD[os]} jobs${os === 'linux' && wsl ? ' (WSL 2)' : ''}: up to ${n} at once`,
  useTitle: 'CI budget in use now',
  useWord: (os: System) => `${SYSTEM_WORD[os]} jobs (CPUs)`,
  useFree: 'Free (CPUs)',
  /** LOOK395: said against the CI budget, so it is not read as the machine's own CPUs (the Budget line says "of 10 CPUs"). */
  useLabel: (used: number, cpus: number, gb: number, usedGb: number) =>
    `${used} of ${cpus} CPUs and ${usedGb} of ${gb} GB of the CI budget in use`,
  /** LOOK395 (D723, D725): the clusters of the Overview and the Budget tab. */
  nowTitle: 'Now',
  jobsTitle: 'Jobs',
  useTabTitle: 'In use now',
  nowStatus: 'Status',
  nowBudget: 'Budget',
  nowDisk: 'Disk',
  nowRunners: 'Runners',
  nowBudgetLine: (used: number, cpus: number, waiting: number) =>
    `${used} of ${cpus} CPUs in use, ${waiting} waiting`,
  nowDiskLine: (free: string, days: string | undefined) =>
    `${free} free${days ? `, full in about ${days} days` : ''}`,
  nowDiskUnknown: 'not reported',
  nowRunnersNone: 'none',
  factsHardware: 'Hardware',
  factsSoftware: 'Software',
  factsPower: 'Power',
  factsMachineTitle: 'Machine',
  waitingName: 'Waiting',
  waitingLine: (jobs: number, os: System, cpus: number) =>
    `${jobs} ${SYSTEM_WORD[os]} ${jobs === 1 ? 'job' : 'jobs'} (needs ${plural(cpus, 'CPU')})`,
  waitingNone: 'No job waits for room.',
  /** LOOK395: names only the systems this machine runs; one system has no split sentence. */
  oneBudget: (systems: readonly System[]) => {
    const [a, b] =
      systems.length > 1
        ? [systems[0], systems[systems.length - 1]]
        : [undefined, undefined];
    return a && b
      ? `One budget for all jobs. Nothing is reserved for a runner or a system: ${SYSTEM_WORD[b]} jobs use the room ${SYSTEM_WORD[a]} jobs leave, and the other way round.`
      : 'One budget for all jobs. Nothing is reserved for a runner.';
  },
  limitAbove: (name: string, n: number, cpus: number) =>
    `${name}: ${n} at once is more than the CI budget can run. A job needs at least 1 CPU and the budget has ${plural(cpus, 'CPU')}. Use ${cpus} or fewer.`,
  limitMin: (name: string) => `${name}: at least 1 at once.`,
  busyDone: 'You get a notice when it starts. Nothing else to do.',
  linuxUpTo: (n: number) => `up to ${jobsWord(n)} at once`,
  noKeptYet: (os: System) =>
    `No persistent ${SYSTEM_WORD[os]} runner yet: one is added when a repository needs it.`,
  keptCount: (n: number, size: SizeName) => `Largest job ${upTo(size)}`,
  recycleLine: (jobs: number, days: number) =>
    `They start clean again after ${jobsWord(jobs)} or ${plural(days, 'day')}.`,

  // Machines list (LOOK372, D651): what each machine runs, one short line per system, and its CI budget (D646).
  colJobsRun: 'Jobs it runs',
  colBudget: 'CI budget',
  listFresh: (os: System) => `${SYSTEM_WORD[os]}: ephemeral containers`,
  listKept: (os: System, n: number) =>
    `${SYSTEM_WORD[os]}: ${plural(n, 'persistent runner')}`,
  // LOOK426 (R4-5): a Mac runs its jobs in ephemeral Tart VMs (as Runners and Done say); a Windows machine with no runner yet is the spare.
  listFreshVms: (os: System, n: number) =>
    `${SYSTEM_WORD[os]}: ${plural(n, 'ephemeral Tart VM')}`,
  listNoKept: (os: System) =>
    `${SYSTEM_WORD[os]}: spare, takes jobs when the others are busy`,
  // LOOK426 (R4-5): a guest's CI budget names the host whose cores it shares.
  budgetShares: (host: string, cores: number, others: string) =>
    `shares ${host}'s ${cores} cores with ${others}`,

  // Add a machine (D91)
  containersQuestion: 'Run Linux jobs in ephemeral containers on this machine?',
  containersYes: 'Yes, a fresh container for each job (recommended)',
  containersNo: 'No, keep a Linux runner on the machine',
  containersNoHelp:
    'Choose No only for a machine you trust with every repository: files stay between jobs.',
  // D650: a Windows machine with Docker in WSL2 asks the same one question.
  containersWslHelp:
    'Docker runs in WSL2 here. Linux jobs run in its containers; Windows jobs keep running on Windows itself.',
  containersWslNo: 'No, this machine runs only Windows jobs',
  canRun: 'This machine can run',
  saveAndOpen: 'Save and open the machine',

  // Add runners (D88, D89)
  linuxNoRunners:
    'Linux jobs need no runners: each job gets a fresh container on a machine with Docker, within its CI budget.',
  linuxDisabled: 'Linux jobs need no runners: each job gets a fresh container.',
  keptOnly: 'Add runners is for persistent Windows and macOS runners.',
  // LOOK384 (D678): no dead end; a Linux-only machine is greyed on the Machine step, and a machine that runs Linux
  // containers says so on the System step.
  linuxOnlyMachine:
    'Linux jobs need no runners here: each job starts in a fresh container. Nothing to add.',
  // LOOK392: opened for one machine; Linux-only machines get one message, never the later steps.
  openMachine: 'Open the machine',
  openNamed: (name: string) => `Open ${name}`,
  changeMachine: 'Change',
  pickAnother: 'Pick a machine that runs Windows or macOS.',
  linuxJobsToo: 'Linux jobs',
  linuxAlsoHere:
    'Linux jobs run on this machine too, each in a fresh container. They need no runners.',
  noMac: 'No machine runs macOS. Add a Mac first.',
  noWindows: 'No machine runs Windows. Add a Windows machine first.',
  sizeName: LARGEST_JOB,
  sizeHelp:
    'The most one job on the runner may use. Recommended from the jobs that will use it.',

  // Turn the pool on: Review (D90, D96)
  reviewTitle: (repo: string) => `What ${repo} needs`,
  reviewLead:
    'crsp read the workflow files. One Apply does all of this; nothing changes before.',
  linuxJobs: (n: number, sizes: string, machine: string, upTo: number) =>
    `${jobsWord(n)} on Linux: run in a fresh container (sizes: ${sizes}) on ${machine}, up to ${upTo} at once.`,
  linuxNoMachine: (n: number) =>
    `${jobsWord(n)} on Linux: no machine with Docker runs Linux jobs yet. They wait.`,
  needsKept: (n: number, os: System) =>
    `${jobsWord(n)} on ${SYSTEM_WORD[os]}: need a persistent ${SYSTEM_WORD[os]} runner.`,
  addKept: (os: System, machine: string, size: SizeName) =>
    `Add 1 persistent ${SYSTEM_WORD[os]} runner on ${machine}, largest job ${upTo(size)}`,
  addKeptHelp: (machines: number) =>
    machines === 1
      ? 'Ticked: this is the one machine that fits.'
      : `${machines} machines fit: pick one, then tick it.`,
  machineName: 'Machine',
  keptReady: (n: number, os: System, machine: string) =>
    `${jobsWord(n)} on ${SYSTEM_WORD[os]}: run on the persistent runner of ${machine}.`,
  noMachine: (n: number, os: System) =>
    `${jobsWord(n)} on ${SYSTEM_WORD[os]}: no machine runs ${SYSTEM_WORD[os]}. ${n === 1 ? 'It waits' : 'They wait'}.`,
  publicKept: (n: number, os: System) =>
    `${jobsWord(n)} on ${SYSTEM_WORD[os]}: a public repository never uses persistent runners. ${n === 1 ? 'It waits' : 'They wait'}.`,
  hostedInstead: (n: number) =>
    n === 1 ? 'Open Where jobs run for this job' : 'Open Where jobs run for these jobs',
  hostedHelp: 'GitHub bills these minutes to the repository owner.',
  hostedLabel: (n: number, label: string) =>
    `${jobsWord(n)} name ${label}: they still run on GitHub.`,
  openSwitch: 'Open switch pull request',
  cantTell: (n: number, what: string) =>
    `${jobsWord(n)}: crsp cannot tell where ${n === 1 ? 'it runs' : 'they run'} (${what}).`,
  openDoctor: 'Open Doctor',
  addMachine: 'Add a machine',
  // D648, D649 (LOOK372): jobs no machine can take: no machine of their system, or larger than every CI budget.
  tooLarge: (n: number, os: System, size: SizeName) =>
    `${jobsWord(n)} on ${SYSTEM_WORD[os]} ${n === 1 ? 'asks' : 'ask'} for size ${SIZE_SHORT[size]}.`,
  whereTooLarge: (
    size: SizeName,
    largest?: { machine: string; cpus: number; gb: number },
  ) =>
    largest
      ? `Size ${SIZE_SHORT[size]} is larger than every CI budget (largest: ${cpusWord(largest.cpus)} and ${largest.gb} GB on ${largest.machine})`
      : `Size ${SIZE_SHORT[size]} is larger than every CI budget`,
  answerTooLarge: (size: SizeName) =>
    `Size ${SIZE_SHORT[size]} needs ${SIZE_NEED[size].cpus} CPUs and ${SIZE_NEED[size].gb} GB, more than any machine's CI budget. Recommended: GitHub-hosted, as today. Or raise a budget, or add a bigger machine, in Machines.`,
  answerLabelSize: (os: System, size: SizeName, repo: string, n: number) =>
    `${SYSTEM_WORD[os]} jobs of ${repo}, size ${SIZE_SHORT[size]} (${jobsWord(n)})`,
  openMachines: 'Open Machines',
  status: {
    ready: 'ready',
    adds: 'adds',
    waits: 'waits',
    github: 'on GitHub',
    cantTell: "can't tell",
  } as const,
  // LOOK422 (D781): crsp sets up and sizes the runners itself, so the button never says it adds one.
  applyAdds: (_n: number) => '',

  // LOOK370 (owner), LOOK422 (D781, D788, D805): one Review for every repository: where the jobs run (one table by system, crsp
  // sets up and sizes the runners, nothing to answer), the pull requests, and what stays in GitHub. Done reads the same table again.
  whereTitle: 'Where the jobs run',
  whereCaption: 'Jobs by system',
  whereLead:
    'crsp sets up and sizes the runners. A job no machine can take yet keeps its runs-on line and stays on GitHub, as today.',
  colSystem: 'System',
  colRepository: 'Repository',
  colJobs: 'Jobs',
  colRunsOn: 'Runs on',
  colState: 'State',
  // LOOK418 (F12): no "(4 medium)", no "up to 6 at once": the jobs column says how many, the machine is named.
  // LOOK426 (D808, R4-2): while the planned machine joins, the jobs run meanwhile on a Ready machine that can take them.
  whereLinux: (
    machine: string,
    _sizes: string,
    _upTo: number,
    ready = true,
    meanwhile?: string,
  ) =>
    `A fresh container for each job, on ${machine}${ready ? '' : meanwhile ? ` (on ${meanwhile} until ${machine} is ready)` : ` (starts when ${machine} is ready)`}`,
  // LOOK424 (R3-6): a job that needs KVM goes only to a machine that has it; with none, one row says how to get it.
  whereLinuxKvm: (machine: string, ready = true, meanwhile?: string) =>
    `A fresh container with KVM for each job, on ${machine}${ready ? '' : meanwhile ? ` (on ${meanwhile} until ${machine} is ready)` : ` (starts when ${machine} is ready)`}`,
  whereNeedsKvm: (machine?: string) =>
    `Stays on GitHub (needs KVM, and no machine has it: turn on /dev/kvm for ${machine ?? 'a Linux machine'} in Proxmox, or add a machine that has it)`,
  whereLinuxNone: 'Stays on GitHub (no machine with Docker runs Linux jobs yet)',
  whereKept: (machine: string, ready = true) =>
    `A runner on ${machine}${ready ? '' : ` (starts when ${machine} is ready)`}`,
  whereKeptNew: (machine: string, ready = true) =>
    ready
      ? `A runner on ${machine}, set up and sized by crsp`
      : `A runner on ${machine}, set up when ${machine} is ready`,
  whereNoMachine: (os: System) =>
    `Stays on GitHub (no machine runs ${SYSTEM_WORD[os]} yet)`,
  wherePublic: 'Stays on GitHub (a public repository never uses persistent runners)',
  whereTooBig: (size: SizeName, os: System = 'linux') =>
    `Stays on GitHub (size ${SIZE_SHORT[size]} needs ${SIZE_NEED[size].cpus} CPUs and ${SIZE_NEED[size].gb} GB, more than any ${SYSTEM_WORD[os]} machine here has)`,
  addFor: (os: System) =>
    os === 'macos'
      ? 'Add a Mac'
      : os === 'windows'
        ? 'Add a Windows machine'
        : 'Add a Linux machine',
  addBigger: 'Add a bigger machine',
  state: {
    ready: 'ready',
    stays: 'stays on GitHub',
    waits: 'waits',
    after: 'runs after the merge',
    runs: 'runs on the pool',
    waitsRunner: 'waits for its runner',
    startsWhenReady: 'starts when its machine is ready',
    notSaved: 'setting not saved',
  } as const,
  notTakenTitle: 'Not moved to the pool',
  notTakenHosted: (repo: string, n: number, label: string) =>
    `${repo}: ${jobsWord(n)} name ${label}, so ${n === 1 ? 'it stays' : 'they stay'} on GitHub until the switch pull request is merged.`,
  notTakenCantTell: (repo: string, n: number, what: string) =>
    `${repo}: crsp cannot tell where ${n === 1 ? '1 job runs' : `${n} jobs run`} (${what}).`,
  // Done of Turn on (LOOK370, LOOK422 N6): what runs now, what runs after the merge, what stays; never one tense for both.
  doneOn: (repos: number) =>
    `The pool is on for ${plural(repos, 'repository', 'repositories')}.`,
  doneNow: (n: number) => `${n === 1 ? '1 job runs' : `${n} jobs run`} on the pool now.`,
  doneAfter: (n: number, prs: number) =>
    `${prs === 1 ? '1 pull request is' : `${prs} pull requests are`} open. After ${prs === 1 ? 'it is' : 'they are'} merged, ${n === 1 ? '1 job runs' : `${n} jobs run`} on the pool.`,
  // LOOK424 (R3-8, D807): one sentence for each machine that is not ready, with its job total.
  doneWaitMachine: (n: number, machine: string) =>
    `${jobsWord(n)} ${n === 1 ? 'starts' : 'start'} when ${machine} is ready.`,
  doneStay: (n: number) =>
    `${n === 1 ? '1 job keeps its runs-on line and stays' : `${n} jobs keep their runs-on lines and stay`} on GitHub: no machine can take ${n === 1 ? 'it' : 'them'} yet.`,
  // LOOK426 (D808): what a machine does now for the jobs of a machine that is still joining; they move when it is ready.
  doneMeanwhile: (n: number, machine: string, planned: string) =>
    `${machine} runs ${jobsWord(n)} until ${planned} is ready, then ${n === 1 ? 'it moves' : 'they move'} there.`,
  // LOOK424 (R3-8): the machine that has no job now is the spare.
  doneSpare: (machines: readonly string[]) =>
    `${machines.join(', ')} ${machines.length === 1 ? 'has' : 'have'} no job now: crsp uses ${machines.length === 1 ? 'it' : 'them'} when the others are busy.`,
  doneNotSaved: (repo: string) =>
    `The setting of ${repo} is not saved yet: its jobs still run where they ran. Run Turn on again to save it.`,
  // LOOK418 (D779, D798, D799, D800), LOOK422 (D805): the Review's pull requests, public and secrets panes; the Done's pull request table and first job.
  prTitle: 'Pull requests',
  prCaption: 'Pull requests by repository',
  prLead:
    'Each changes only the runs-on lines to crsp labels. The jobs above run on the pool once the pull requests are merged.',
  prLine: (lines: number) =>
    `Changes ${lines} runs-on ${lines === 1 ? 'line' : 'lines'} to crsp's labels`,
  // The Review folds its detail (under 3 screens at 393 px): one line each, the table opens from it.
  prFold: (n: number, lines: number) =>
    `${n === 1 ? '1 pull request' : `${n} pull requests`} change ${lines} runs-on ${lines === 1 ? 'line' : 'lines'}: see each`,
  needsFold: (n: number) =>
    `${n === 1 ? '1 repository has' : `${n} repositories have`} needs: see each`,
  prOpened: 'Open',
  prMerged: 'Merged',
  prNeedsReview: 'Needs a review on GitHub',
  colPullRequest: 'Pull request',
  mergeThem: 'Merge them for me',
  mergingThem: 'Merging',
  mergeLead:
    'Merge them on GitHub, or press the button: crsp merges each one. A repository that asks for a review stays open for you.',
  openOnGitHub: 'Open on GitHub',
  publicTitle: 'Public repositories',
  publicOrg: (names: readonly string[]) =>
    `${names.join(', ')} ${names.length === 1 ? 'is' : 'are'} public. crsp changes one organization setting so the runner group of the pool can serve ${names.length === 1 ? 'it' : 'them'}. Pull requests from forks run on GitHub-hosted runners, never on your machines.`,
  secretsTitle: 'Secrets',
  secretsAll: (list: readonly { repo: string; names: readonly string[] }[]) =>
    `${list.map((x) => `${x.repo} uses ${x.names.join(', ')}`).join('; ')}. They stay in GitHub: each job gets them when it starts and they are gone when it ends. crsp never reads or stores them.`,
  needsTitle: 'What these jobs need',
  needsCaption: 'Needs by repository',
  colNeeds: 'Needs',
  /** The Review's one line per repository: its systems, their jobs and where each runs. */
  repoWhere: (parts: readonly { system: string; jobs: number; where: string }[]) =>
    parts
      .map(
        (p) =>
          `${p.system}, ${p.jobs === 1 ? '1 job' : `${p.jobs} jobs`}: ${p.where.charAt(0).toLowerCase()}${p.where.slice(1)}`,
      )
      .join('; '),
  firstJobTitle: 'First job',
  firstJobCaption: 'Test jobs',
  // LOOK424 (R3-8): the tense follows the pull requests: while one is open it says so, once all are merged it says nothing about them.
  firstJobLead: (prsOpen: number) =>
    prsOpen === 0
      ? "A small job of crsp's own runs on the pool now, so you see it work."
      : `A small job of crsp's own runs on the pool now, so you see it work before ${prsOpen === 1 ? 'the pull request is' : 'the pull requests are'} merged.`,
  runTestJob: 'Run a test job now',
  runningTestJob: 'Starting the test job',
  colMachine: 'Machine',
  jobQueued: 'Queued',
  jobRunning: 'Running',
  jobPassed: 'Passed',
  jobFailed: 'Failed',
  jobOnMachine: (m: string) => `On ${m}`,
  jobWaitMachine: 'Waiting for a machine',
  openInPool: 'Open in Pool',
  prsTitle: 'Pull requests',
  doneSentenceIssues: (n: number) =>
    `${n} ${n === 1 ? 'thing needs' : 'things need'} you before the jobs run on the pool.`,
  openRunners: 'Open Runners',
  openQueue: 'Open Pool, Repositories',

  // Repository page (D87, D96)
  howTitle: 'How jobs run',
  keepCaches: 'Keep caches between jobs (private repositories only)',
  keepCachesHelp:
    "Linux jobs of this repository use one persistent container: tools, dependencies and build output stay. Only this repository's jobs use it.",
  keepCachesOn: 'Linux jobs: persistent container, caches stay between jobs',
  publicNoKeep:
    'Public repository: every Linux job runs in a fresh container, and Windows and macOS jobs never use persistent runners. They wait or run on GitHub-hosted.',

  // Pool configuration (D94, D95)
  advancedTitle: 'Persistent runners',
  recycleJobs: 'Start a persistent runner clean after',
  recycleJobsHelp: 'crsp drains it, then registers it again from clean.',
  recycleDays: 'Or after',
  // LOOK403 (D733): Job timeout on the Pool page says what crsp does at the time.
  timeoutReports: 'crsp reports a job that runs longer; it does not stop it.',
  timeoutStops: 'crsp stops a job that runs longer.',
  timeoutSwitch: 'Stop the job at this time',
} as const;

/** Q13 (RES23): one plain reason why a job waits, ranked, each with one action. */
export type ModelWait =
  | { id: 'no_system'; system: System }
  | { id: 'no_label'; label: string }
  | { id: 'too_large'; size: SizeName; largest: SizeName; system?: System }
  | { id: 'busy'; ahead: number }
  | { id: 'offline'; machine: string; machine_id: string }
  | { id: 'public_kept'; system: System };

export function modelWait(w: ModelWait): {
  word: string;
  sentence: string;
  next: string;
  /** D649: a second way out, beside the one action. */
  fallback?: string;
} {
  switch (w.id) {
    case 'no_system':
      return {
        word: `No machine runs ${SYSTEM_WORD[w.system]}`,
        sentence: `No machine in the pool offers ${SYSTEM_WORD[w.system]}, and the pool is set to not send those jobs to other places, so the job fails. Add a ${SYSTEM_WORD[w.system]} machine, or change that in Where jobs run.`,
        next: 'Open Where jobs run',
      };
    case 'no_label':
      return {
        word: `No runner carries ${w.label}`,
        sentence: `The job asks for the label ${w.label}, and no machine in the pool has it.`,
        next: 'Open switch pull request',
      };
    case 'too_large':
      return {
        word: `Size ${SIZE_SHORT[w.size]} does not fit`,
        sentence: `Size ${SIZE_SHORT[w.size]} (${SIZE_NEED[w.size].cpus} CPUs, ${SIZE_NEED[w.size].gb} GB) does not fit any machine's CI budget: the largest takes ${SIZE_SHORT[w.largest]}. Raise a machine's budget or add a bigger machine, or let a place in Where jobs run take it.`,
        next: 'Open Machines',
        fallback: 'Open Where jobs run',
      };
    case 'busy':
      return {
        word: 'All machines are busy',
        sentence: `All machines are busy: ${jobsWord(w.ahead)} ahead. It starts when one ends.`,
        next: 'Wait for a slot',
      };
    case 'offline':
      return {
        word: 'The machine is offline',
        sentence: `${w.machine} is offline, and it is the only machine that fits.`,
        next: 'Open the machine',
      };
    case 'public_kept':
      return {
        word: 'Public repository',
        sentence: `A public repository never uses persistent runners, so its ${SYSTEM_WORD[w.system]} jobs wait. A place in Where jobs run can take them.`,
        next: 'Open Where jobs run',
      };
  }
}

/**
 * LOOK388 (owner D689): where a machine's jobs run, by job system. They go in content.md, "Where jobs run (LOOK388)"; LOOK407 (D745) renamed the section "How jobs run" so the words "Where jobs run" name only the pool tab.
 * KVM and Firecracker are not here: under the runner model Linux jobs run in fresh containers (D87), so they are no place jobs run.
 */
export const BACKEND_WORDS = {
  section: 'How jobs run',
  linuxTitle: 'Linux jobs run in',
  windowsTitle: 'Windows jobs run on',
  macosTitle: 'macOS jobs run on',
  notUsable: 'Not usable on this machine.',
  word: {
    docker: 'Docker',
    podman: 'Podman',
    nerdctl: 'nerdctl',
    wsl2: 'WSL 2',
    hyperv: 'Hyper-V',
    tart: 'Tart',
    persistent: 'This machine itself',
    kvm: 'KVM',
    firecracker: 'Firecracker',
  } as Record<string, string>,
  /** The words of one choice: the place, and what it does for that system. */
  place: (name: string, group: 'linux' | 'windows' | 'macos'): string => {
    switch (name) {
      case 'docker':
        return group === 'linux' ? 'Docker: a fresh container for each job' : 'Docker';
      case 'podman':
        return 'Podman: a fresh container for each job';
      case 'nerdctl':
        return 'nerdctl: a fresh container for each job';
      case 'wsl2':
        return 'WSL 2: where Docker runs on this PC';
      case 'hyperv':
        return 'Hyper-V: found, no Windows VM jobs yet';
      case 'tart':
        return 'Tart: a macOS VM, one ready';
      default:
        return group === 'linux'
          ? 'This machine itself: a persistent Linux runner (no container engine here)'
          : `This machine itself: persistent ${group === 'windows' ? 'Windows' : 'macOS'} runners, cleaned between jobs`;
    }
  },
  tick: (names: string[]) => `Tick ${names.join(', ')}`,
  // LOOK391: more than one job system is there; crsp uses the one Get ready set up and says so, with no tick to make.
  usesOne: (name: string) =>
    `crsp uses ${name} for these jobs. It is the one Get ready set up.`,
  unticked: (names: string[]) =>
    `${names.join(', ')} ${names.length === 1 ? 'is' : 'are'} installed and works on this machine, but is not turned on. Tick it and press Save so this machine can run its jobs.`,
} as const;

/**
 * LOOK385 (owner D680): the words of the machine page tabs. They go in content.md, "Machine page tab words".
 * Overview shows, Runners lists the persistent runners, Settings and Disks hold the fields (each saves its own), Events is the log.
 */

/**
 * LOOK413 (owner D768 to D771): the words of the simplified machine page: one slider for the share of the PC, one pause control,
 * the disk as one row, what crsp found as read-only text, and the few settings crsp works out itself under Advanced. They go in
 * content.md, "Machine page, one share and no Save (LOOK413)".
 */
export const MACHINE_ONE_WORDS = {
  menuLabel: 'Actions',
  restart: 'Restart the agent',
  remove: 'Remove from pool',
  // The share (D768)
  shareTitle: 'Share of this PC for CI',
  // LOOK454: the frame says "Share of this PC for CI"; the slider says the short word.
  shareLabel: 'Share',
  /** LOOK463 (D824): two sliders, the CPUs and the memory the jobs may use; the jobs at once are said on the Runners tab only. */
  shareCpusLabel: 'CPUs for jobs',
  shareMemoryLabel: 'Memory for jobs',
  shareCpusValue: (n: number, total: number) => `${n} of ${total} CPUs`,
  shareMemoryValue: (n: number, total: number) => `${n} of ${total} GB`,
  shareCpusHelp: 'The most CPUs all CI jobs on this PC may use together.',
  shareMemoryHelp: 'The most memory all CI jobs on this PC may use together.',
  savedCpus: (n: number, total: number) => `CPUs for jobs: ${n} of ${total}`,
  savedMemory: (n: number, total: number) => `Memory for jobs: ${n} of ${total} GB`,
  seeRunsAtOnce: 'See what runs at once',
  shareUnknown:
    'This machine has not told crsp its CPUs and memory yet. The sliders show when it does.',
  shareHelp:
    'crsp works out the CPUs, the memory and the jobs at once from this share and the sizes of your jobs.',
  wslPending: (cap: number, running: number) =>
    `WSL memory cap set to ${cap} GB; WSL restarts when the ${running} running Linux ${running === 1 ? 'job ends' : 'jobs end'}`,
  wslRestarted: (cap: number) =>
    `WSL memory cap set to ${cap} GB; WSL restarted, no Linux job was running`,
  wslApplied: (cap: number) => `WSL memory cap is ${cap} GB`,
  wslRestarting: (cap: number) => `Restarting WSL to set the memory cap to ${cap} GB.`,
  wslFailed: (why?: string) => `The WSL memory cap was not set. ${why ?? ''}`.trim(),
  workTitle: 'When it takes jobs',
  workLabel: 'Mode',
  take: 'Take jobs',
  pause: 'Pause until…',
  battery: 'Pause on battery',
  takeHelp: 'Takes jobs at any time, on battery too.',
  pauseHelp: 'Takes no new job. The jobs that run finish.',
  batteryHelp: 'Takes jobs, and none while it runs on battery.',
  untilLabel: 'Pause until',
  untilHour: 'In 1 hour',
  untilResume: 'I resume it',
  savedTake: 'Take jobs',
  savedBattery: 'Pause on battery',
  savedPauseHour: 'Paused for 1 hour',
  savedPauseResume: 'Paused until you resume',
  // The disk (D771)
  diskTitle: 'Disk',
  diskAuto: 'crsp cleans old images and caches by itself when free space is low.',
  diskFree: (free: string, pct: string, total: string) =>
    `${free} free of ${total} (${pct})`,
  diskFull: (days: number) =>
    `This disk is full in about ${days} days and cleaning cannot free enough. Add disk space or remove files you no longer need.`,
  diskUnknown: 'Not reported yet',
  // Found on this machine (read only)
  foundTitle: 'Found on this machine',
  foundWsl: 'WSL 2',
  foundDocker: 'Docker',
  foundPodman: 'Podman',
  foundNerdctl: 'nerdctl',
  foundTart: 'Tart',
  foundHyperV: 'Hyper-V',
  foundWindows: 'Windows jobs',
  foundMac: 'macOS jobs',
  foundLinux: 'Linux jobs',
  version: (v: string) => `Version ${v}`,
  notInstalled: 'Not installed',
  installedUnused: (v: string | undefined) =>
    `${v ? `Version ${v}, ` : ''}installed, not used`,
  hypervOff: 'Hyper-V off · crsp cannot run Windows VM jobs yet',
  hypervOn: (v: string | undefined) =>
    `${v ? `Version ${v}, ` : ''}on · crsp cannot run Windows VM jobs yet`,
  windowsOnMachine: 'Run on persistent runners on this machine, cleaned between jobs',
  macOnMachine: 'Run on persistent runners on this machine, cleaned between jobs',
  linuxOnMachine:
    'Run on a persistent Linux runner on this machine (no container engine here)',
  linuxContainers: (engine: string) => `Run in a fresh ${engine} container for each job`,
  // Advanced (D768, D771)
  advTitle: 'Advanced',
  advIntro: 'crsp works these out. Change one only when it is wrong for this machine.',
  advColSetting: 'Setting',
  advColNow: 'Now',
  advColChange: 'Change',
  advChange: 'Change',
  automatic: 'Automatic',
  advDrain: 'Time to finish running jobs',
  advHook: 'Wait for the job-started hook',
  advCap: 'CPU cap while someone uses the PC',
  advFloor: 'Free disk to keep',
  advCapNone: 'Not supported on macOS yet',
  advFloorOff: 'Off in config.toml on this machine',
  min: (n: number) => `${n} min`,
  pct: (n: number) => `${n}%`,
  gb: (n: number) => `${n} GB`,
  savedAdv: (what: string, now: string) => `${what}: ${now}`,
  undoneAdv: 'Put back',
} as const;

/** LOOK463 (owner D825): the Components tab of a machine. Words in content.md, "Components tab, LOOK463". */
export const COMPONENT_WORDS = {
  title: 'Components',
  caption: (machine: string) => `Components of ${machine}`,
  colName: 'Component',
  colState: 'State',
  colVersion: 'Version',
  colNeeds: 'Needed by',
  state: {
    installed: 'Installed',
    running: 'Running',
    stopped: 'Stopped',
    missing: 'Missing',
    silent: 'Does not answer',
    notneeded: 'Not needed',
    /** CRSP848: the Git row and the runner app row say whether a newer version exists. */
    current: 'Up to date',
    outdated: 'Update available',
  },
  /** CRSP848: Git and the runner app (the GitHub Actions runner program crsp downloads) can be updated; the row button is Update. */
  git: 'Git',
  runnerApp: 'Runner app',
  update: 'Update',
  updateBusy: 'Updating',
  newerWhy: (latest: string) => `Version ${latest} is out.`,
  updateFailed: (name: string, reason: string) => `${name} was not updated. ${reason}`,
  updateWaiting: (name: string) =>
    `${name} waits for a job to end. Press Update again when it has.`,
  updateNoReason: 'The machine gave no reason.',
  /** CRSP937: Git that comes from the machine's distribution is as new as its package manager offers. */
  gitFromDistribution: (version: string) =>
    `Git comes from this machine's distribution: ${version} is the newest it offers.`,
  updateGitDone: (version: string) =>
    version ? `Git is now ${version}.` : 'Git was updated.',
  /** CRSP839 (D826): every row has its own button; it acts on that component only. */
  colAction: 'Action',
  setUp: 'Set up',
  setUpBusy: 'Setting up',
  startDocker: 'Start Docker',
  startDockerBusy: 'Starting Docker',
  startDockerFailed: 'Docker did not start.',
  /** Why Docker's Set up waits on a Windows machine. */
  dockerNeedsWsl: 'Docker needs WSL 2 first. Set up WSL 2.',
  stoppedWhy: 'It is installed but not running.',
  notNeededWhy: (name: string) =>
    `Nothing on this machine uses ${name}. It becomes a problem only when a runner or a setting needs it.`,
  stoppedTitle: (name: string) => `${name} is stopped`,
  wsl2: 'WSL 2',
  docker: 'Docker engine',
  podman: 'Podman',
  hyperv: 'Hyper-V',
  tart: 'Tart',
  kvm: 'KVM',
  agent: 'crsp agent',
  needsLinux: (what: string) => `Linux containers need ${what}.`,
  needsWindowsVm: 'Windows virtual machines need it.',
  needsMacVm: 'macOS virtual machines need it.',
  needsAll: 'Every runner needs it.',
  missingWhy: 'It is not installed.',
  silentWhy: 'It is installed but does not answer.',
  versionNotReported: 'not reported',
  silentTitle: (name: string) => `${name} does not answer`,
  allReady: (machine: string) =>
    `${machine} has everything its runners and settings need.`,
  someMissing: (machine: string, n: number) =>
    `${machine} needs ${n} ${n === 1 ? 'component' : 'components'} that ${n === 1 ? 'is' : 'are'} not ready. Each row has its own button.`,
  issueTitle: (name: string) => `${name} is missing`,
  openComponents: 'Open Components',
  seeComponents: 'See Components',
} as const;

/**
 * LOOK393 (owner D712 to D717), cut down by LOOK419 (D781): crsp places and sizes the runners itself, so the machine's Runners tab
 * is a read-only list. They go in content.md, "Runners from the machine words".
 */
export const KEPT_WORDS = {
  // Linux machines (D712, D717)
  linuxFresh: (n: number) =>
    `Linux jobs run in a fresh container each time, up to ${n} at once.`,
  linuxFreshPlain: 'Linux jobs run in a fresh container each time.',
  linuxKept:
    'Repositories that keep caches use the runner below for their Linux jobs. crsp placed it itself.',
  linuxNoDocker:
    'Linux jobs on this machine run on the runners below, which crsp placed itself.',
  /** LOOK410 (D754): the Kind column of the runners list, in place of a tag beside the name. */
  kindHeader: 'Kind',
  kindFresh: 'Ephemeral',
  kindPersistent: 'Persistent (keeps caches)',
  kindPersistentPlain: 'Persistent',
  noRunnersYet: 'No runner is made on this machine yet.',
  resizing: (size: string) =>
    `Draining, then recycled with largest job ${size}; a running job finishes first`,
} as const;

/** LOOK508: the two runner numbers in one phrase, for the Runners tab heading and the machine's Overview tab. */
const rulesLine = (rules: number, running: number) =>
  `${rules} ${rules === 1 ? 'rule' : 'rules'}, ${running} running now`;

/**
 * LOOK461 (owner D821, D822): crsp SUGGESTS the runners of a machine and the person looks, changes and approves; nothing is made before
 * that. The words of the machine's Runners tab and of the Add a machine step "Runners". They go in content.md, "Runner proposal words, LOOK461".
 */
export const PROPOSAL_WORDS = {
  title: 'Runners crsp suggests',
  /** LOOK498: once runners are made the pane is no longer a suggestion: one heading that fits the lead under it. */
  titleMade: 'Change the runners',
  /** LOOK508: the heading of the machine's Runners tab counts both: the rules (a system that has runners set) and the runners running a job now. */
  rulesLine,
  heading: (rules: number, running: number) => `Runners: ${rulesLine(rules, running)}`,
  stepName: 'Runners',
  /** LOOK508: the line that says what a Linux machine does: no runner to keep, one fresh container for each job. */
  linuxHow: 'Linux jobs run in a fresh container each time',
  isSuggestion: "This is crsp's suggestion.",
  /** LOOK512: the one primary button of the Runners pane is always "Apply changes"; the status line under it says what it will do. */
  apply: 'Apply changes',
  applying: 'Applying',
  applied: (n: number) => `Applied. ${n} runner ${n === 1 ? 'rule' : 'rules'} saved.`,
  /** LOOK512: the lead of the pane names the button that is in the pane's bottom row. */
  leadPane:
    'Change a count or a size, then press Apply changes below. Nothing changes before that.',
  leadPanePending: (machine: string) =>
    `crsp looked at ${machine} and suggests these runners. Nothing is made until you press Apply changes below.`,
  /** LOOK512: banners of the Runners tab. */
  offlineWhy: 'The machine is offline.',
  offlineWaiting: (machine: string) =>
    `Waiting for ${machine} to come back; nothing to change here.`,
  offlineApply: (machine: string) => `Apply changes waits for ${machine} to come back.`,
  jobNoRunner: (repo: string, n: number, system: string) =>
    `${n === 1 ? 'A queued job' : `${n} queued jobs`} in ${repo} ${n === 1 ? 'gets' : 'get'} no runner: this machine makes no ${system} runner. Set a number below, then press Apply changes.`,
  perJobRule: (what: string, n: number) =>
    `${what} \u00b7 a fresh container or VM for each job \u00b7 up to ${n} at once`,
  madeTitle: 'Made on this machine',
  reviewTitle: 'Runners',
  makingFromReview: (machine: string) => `Making the runners you chose for ${machine}`,
  reviewKept: (system: string) => `Kept ${system} runners`,
  reviewKeptHelp: (n: number) =>
    `About ${n}, from the CPUs and memory crsp expects this machine to have. It is checked again when the machine has joined.`,
  reviewSize: 'Size per job',
  reviewNone: 'None for now',
  reviewLinux:
    'Linux jobs run in a fresh container each time. crsp works out how many run at once.',
  reviewLater: "Change this later on the machine's Runners tab.",
  doneFit: (asked: number, got: number, system: string) =>
    `${asked} asked, ${got} fit: this machine has room for ${got} ${system} ${got === 1 ? 'runner' : 'runners'}.`,
  caption: (machine: string) => `Runners crsp suggests for ${machine}`,
  /** LOOK498: the lead names the button that is really there ("Add 2 runners"), never one that is not. */
  leadPending: (machine: string, button: string) =>
    `crsp looked at ${machine} and suggests these runners. Nothing is made until you press ${button}.`,
  leadMade: (button: string) =>
    `These are the runners made on this machine. Press ${button} to make your changes. Nothing changes before that.`,
  countOver: (fits: number, size: string) =>
    fits === 0
      ? `no ${size} runner fits your share`
      : `your share holds ${fits} ${size} ${fits === 1 ? 'runner' : 'runners'}`,
  /** The reason of the button while a runner is not online: the numbers are the made ones, but the runners are not settled. */
  notSettled: (n: number) =>
    `${n} ${n === 1 ? 'runner is' : 'runners are'} not online yet. Nothing else has changed.`,
  colSystem: 'System',
  colKind: 'Kind',
  colHow: 'How it runs',
  colCount: 'How many',
  colSize: 'Size per job',
  colWhy: 'Why',
  off: 'Off',
  upTo: (n: number) => `Up to ${n} at once`,
  count: (n: number) => String(n),
  notOffered: 'Not offered',
  countLabel: (system: string, how: string) => `How many, ${system}, ${how}`,
  sizeLabel: (system: string, how: string) => `Size per job, ${system}, ${how}`,
  sizeOption: (name: string, cpus: number) => `${name} ${cpus} CPU`,
  /** LOOK463 (D823): a size the share cannot hold says why in its own label, for example "Large: needs 8 CPUs; your share is 5". */
  sizeNeedsCpus: (name: string, need: number, share: number) =>
    `${name}: needs ${need} CPUs; your share is ${share}`,
  sizeNeedsGb: (name: string, need: number, share: number) =>
    `${name}: needs ${need} GB; your share is ${share}`,
  capLabel: (system: string, how: string) => `Never bigger than, ${system}, ${how}`,
  capNone: 'Automatic',
  capOption: (name: string, cpus: number) => `At most ${name} ${cpus} CPU`,
  autoSize: (cpus: number, gb: number) =>
    `Each job gets the size it needed before, as many at once as fit in your share (${cpus} CPUs, ${gb} GB).`,
  jobSizesLink: 'Job sizes',
  makesNoRunner: (why: string) => `crsp makes no runner for this line now. ${why}`,
  notOfferedLine: (system: string, why: string) => `${system} is not offered: ${why}`,
  verdictOkWord: 'OK',
  verdictOverWord: 'Warning',
  verdictOk: (cpus: number, shareCpus: number, gb: number, shareGb: number) =>
    `Fits: at most ${cpus} of ${shareCpus} CPUs and ${gb} of ${shareGb} GB in use when every runner here has a job.`,
  verdictOver: (cpus: number, gb: number) =>
    `Over your share by ${[cpus > 0 ? `${cpus} ${cpus === 1 ? 'CPU' : 'CPUs'}` : '', gb > 0 ? `${gb} GB` : ''].filter(Boolean).join(' and ')}: some jobs will wait. Lower a count or a size, or`,
  verdictAction: 'raise the share in Settings',
  simTitle: 'What can run at once',
  simCaption: (machine: string) => `Combinations that fit the share of ${machine}`,
  simColRunners: 'Runners at once',
  simColCpus: 'CPUs',
  simColGb: 'GB',
  simUsed: (used: number, share: number) => `${used} of ${share}`,
  simKind: (n: number, system: string, size: string) => `${n} ${system} (${size})`,
  simVm: (n: number, system: string) => `${n} ${system} VM ${n === 1 ? 'job' : 'jobs'}`,
  simLinux: (n: number, cpus: string) =>
    `${n} Linux ${n === 1 ? 'job' : 'jobs'} of ${cpus}`,
  simNoLinux: 'no Linux jobs',
  simNone: (system: string) => `no ${system} runners`,
  simOne: (text: string, cpus: number, cpuShare: number, gb: number, gbShare: number) =>
    `At most ${text} at once, using ${cpus} of ${cpuShare} CPUs and ${gb} of ${gbShare} GB.`,
  jobTooBig: (
    system: string,
    cpus: number,
    gb: number,
    size: string,
    hCpus: number,
    hGb: number,
  ) =>
    `Your ${system} jobs need ${cpus} CPUs and ${gb} GB; a ${size} runner holds ${hCpus} CPUs and ${hGb} GB, so they would not fit. Choose a bigger size.`,
  jobShareHolds: (system: string, cpus: number, share: number, runners: number) =>
    `Your ${system} jobs need ${cpus} CPUs; your share holds ${share}, so ${runners === 0 ? 'not even 1 runner of that size' : `at most ${runners} ${runners === 1 ? 'runner' : 'runners'} of that size`}.`,
  simLead:
    'Every row fits your share. The numbers change when you change a count, a size or the share.',
  learnedFrom: (list: readonly { system: string; cpus: number; gb: number }[]) =>
    `From your jobs' sizes: ${list.map((x, i) => `${i === 0 ? 'a typical' : 'a'} ${x.system} job needs ${x.cpus} CPUs and ${x.gb} GB`).join('; ')}.`,
  learnedNone: (system: string) =>
    `No job sizes learned yet for ${system}; crsp sizes after the first runs.`,
  readyToMake: 'Ready to make.',
  capacityWhat: {
    'linux-container': 'Linux containers',
    'windows-vm': 'Windows VMs',
    'macos-tart': 'macOS Tart VMs',
  } as Record<string, string>,
  colRunner: 'Runner',
  turnedOff: 'The runners on this machine were turned off.',
  capacityCaption: (machine: string) => `Runners on ${machine}`,
  makeBusy: (i: number, n: number) => `Adding runner ${i} of ${n}`,
  makeChanges: 'Making the changes',
  back: "Use crsp's suggestion",
  makeNone: 'No changes',
  willOn: (what: string) => `turn on ${what}`,
  willOff: (what: string) => `turn off ${what}`,
  willLimit: (what: string) => `change the most jobs at once of ${what}`,
  willAdd: (n: number, system: string) =>
    `add ${n} ${system} ${n === 1 ? 'runner' : 'runners'}`,
  willRemove: (n: number, system: string) =>
    `remove ${n} ${system} ${n === 1 ? 'runner' : 'runners'}`,
  willChange: (system: string) => `change the size of ${system} runners`,
  willLine: (list: string) => `Will ${list}.`,
  removeBusy: (i: number, n: number) => `Removing runner ${i} of ${n}`,
  nothingChanged: 'Nothing has changed since the runners were made.',
  chooseOne: 'Choose at least one runner.',
  differenceTitle: 'crsp suggests a change',
  makeIt: 'Make it',
  makeItBusy: 'Making it',
  keepAsIs: 'Keep as is',
  keepBusy: 'Keeping',
  madeLine: (n: number, machine: string) =>
    `${n} ${n === 1 ? 'runner' : 'runners'} made on ${machine}.`,
  doneMade: 'Runners made',
  doneNone: "No runner was made. Make them later on the machine's Runners tab.",
  loadFailed: 'the suggested runners',
} as const;

/**
 * LOOK511 (owner 29 Dec): a Linux container line has no "How many". It is one fresh container for each job, so the number is only a limit
 * on containers at once, and the controller works it out from the machine's share and the job sizes (`at_once`). The line is On or Off; a
 * read-only line says what it works out; the optional limit sits in the fold "Advanced". They go in content.md, "Linux containers on or off
 * words, LOOK511".
 */
export const LINUX_WORDS = {
  /** The name of the switch (pressing it works it) and the title of its column. */
  switchLabel: 'Containers',
  /** Why the switch cannot be pressed, in a few words (the whole reason is the line under the table). */
  tooSmallShort: 'The share is too small',
  missingShort: 'Not set up',
  upTo: (jobs: number, cpus: number, gb: number, jobCpus: number, jobGb: number) =>
    `Up to ${jobs === 1 ? '1 job' : `${jobs} jobs`} at once (${cpus} ${cpus === 1 ? 'CPU' : 'CPUs'}, ${gb} GB share; a typical Linux job needs ${jobCpus} CPUs and ${jobGb} GB)`,
  /** The typical job the share is measured against. */
  typical: (jobCpus: number, jobGb: number) =>
    `A typical Linux job needs ${jobCpus} CPUs and ${jobGb} GB.`,
  /** The same with a lowered limit: what the limit says first, then what would fit. */
  upToLowered: (jobs: number, fit: number, cpus: number, gb: number) =>
    `Up to ${jobs === 1 ? '1 job' : `${jobs} jobs`} at once, lowered by you (${cpus} ${cpus === 1 ? 'CPU' : 'CPUs'}, ${gb} GB share would fit ${fit})`,
  onMeans:
    'On: crsp makes a fresh container for each queued job as it comes, up to what fits in the share.',
  offMeans: 'Off: Linux jobs do not run in containers on this machine.',
  /** The share holds no typical job. */
  tooSmall: (cpus: number, gb: number, jobCpus: number, jobGb: number) =>
    `Cannot be turned on: this machine's share (${cpus} ${cpus === 1 ? 'CPU' : 'CPUs'}, ${gb} GB) is smaller than one typical Linux job (${jobCpus} CPUs and ${jobGb} GB). Raise the share, or lower the job size in Job sizes.`,
  tooSmallFix: 'Raise the share in Settings',
  /** Docker (or WSL 2) is missing: the switch is disabled with the reason, and Set up goes to Components. */
  missingReason: (why: string) => `Cannot be turned on: ${why}`,
  setUp: 'Set up',
  advanced: 'Advanced',
  capLabel: 'Most jobs at once',
  capAuto: 'Automatic',
  capOption: (n: number) => (n === 1 ? '1 job' : `${n} jobs`),
  capHelp:
    'Lower this only to leave room on the machine. Automatic follows the share and the job sizes.',
  sizeCell: 'Each job gets the size it needed before',
} as const;

/**
 * LOOK510 (owner 29 Dec; ported by CRSP920): removing runners is one change with one progress. The headline names the runner and its step,
 * one bar counts the steps of the whole change, a table shows the steps of the runner that goes now, the pane is locked until it ends, and
 * a failed or stopped removal stays on screen until Close. The step names come from the controller's own plan (`REMOVE_WORDS` of the
 * runner page). They go in content.md, "Removing runners words, LOOK510".
 */
export const REMOVAL_WORDS = {
  caption: (runner: string) => `Steps to remove ${runner}`,
  colStep: 'Step',
  colState: 'State',
  headline: (
    n: number,
    runner: string,
    k: number,
    step: number,
    total: number,
    what: string,
  ) =>
    `Removing ${n} ${n === 1 ? 'runner' : 'runners'}: ${runner}${n > 1 ? ` (${k} of ${n})` : ''}, step ${step} of ${total}: ${what}`,
  stoppingHeadline: (
    n: number,
    runner: string,
    k: number,
    step: number,
    total: number,
    what: string,
  ) =>
    `Stopping after this step: ${runner}${n > 1 ? ` (${k} of ${n})` : ''}, step ${step} of ${total}: ${what}`,
  progressLabel: (done: number, all: number) => `${done} of ${all} steps done`,
  removingN: (n: number) => `Removing ${n} ${n === 1 ? 'runner' : 'runners'}`,
  lockedWhy: (n: number) =>
    `Removing ${n} ${n === 1 ? 'runner' : 'runners'}: the runners cannot be changed until it ends. Press Stop to end it.`,
  lockedNote: 'The runners cannot be changed while they are being removed.',
  stop: 'Stop',
  stopBusy: 'Stopping',
  stopping:
    'The step that runs now finishes first; the runners not started stay untouched.',
  stepState: {
    waiting: 'waiting',
    running: 'now',
    done: 'done',
    failed: 'failed',
    skipped: 'skipped',
  },
  stoppedTitle: (done: number, n: number) =>
    `Stopped. ${done} of ${n} ${n === 1 ? 'runner' : 'runners'} removed.`,
  stoppedRest: (removed: string, left: string) =>
    `Removed: ${removed || 'none'}. Left untouched: ${left || 'none'}.`,
  failedTitle: (runner: string, what: string) =>
    `${runner} was not removed: ${what} failed.`,
  noReason: 'The controller gave no reason.',
  failedRetry: (names: string) =>
    `Press Try again to continue with ${names}. The steps already done are not repeated.`,
  tryAgain: 'Try again',
  doneTitle: (n: number, names: string) =>
    `${n} ${n === 1 ? 'runner' : 'runners'} removed: ${names}.`,
  close: 'Close',
  lost: 'The console could not read the removal. Close this and open Runners again.',
} as const;
