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
  linux: 'Linux jobs: fresh container each time',
  windows: 'Windows jobs: persistent runner, cleaned between jobs',
  macos: 'macOS jobs: persistent runner, cleaned between jobs',
};
/** A Linux machine without Docker keeps its runner on the machine itself (no container to start). */
export const HOW_LINE_NO_DOCKER = 'Linux jobs: persistent runner, cleaned between jobs (no Docker here)';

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
  'The most one job on this runner may use. It reserves nothing: every job shares the machine\'s one CI budget.';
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
  howWord: { container: 'fresh', kept: 'kept', none: 'none yet' } as const,
  budgetName: 'CI budget',
  /** LOOK373 (D651): the Repositories list, column "Runs on", for a repository on the pool. */
  runsOnFresh: 'Fresh container',
  runsOnKeptOrFresh: 'Persistent runner or fresh container',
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
  nowDiskLine: (free: string, days: string | undefined) => `${free} free${days ? `, full in about ${days} days` : ''}`,
  nowDiskUnknown: 'not reported',
  nowRunnersLine: (kept: number, busy: number) => `${kept} kept, ${busy} busy`,
  nowRunnersNone: 'none kept',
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
    const [a, b] = systems.length > 1 ? [systems[0], systems[systems.length - 1]] : [undefined, undefined];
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
    `No kept ${SYSTEM_WORD[os]} runner yet: one is added when a repository needs it.`,
  keptCount: (n: number, size: SizeName) =>
    `${plural(n, `persistent runner`)}, largest job ${upTo(size)}`,
  addRunners: 'Add runners',
  recycleLine: (jobs: number, days: number) =>
    `Persistent runners start clean again after ${jobsWord(jobs)} or ${plural(days, 'day')}.`,

  // Machines list (LOOK372, D651): what each machine runs, one short line per system, and its CI budget (D646).
  colJobsRun: 'Jobs it runs',
  colBudget: 'CI budget',
  listFresh: (os: System) => `${SYSTEM_WORD[os]}: fresh containers`,
  listKept: (os: System, n: number) => `${SYSTEM_WORD[os]}: ${plural(n, 'persistent runner')}`,
  listNoKept: (os: System) => `${SYSTEM_WORD[os]}: no persistent runner yet`,

  // Add a machine (D91)
  containersQuestion: 'Run Linux jobs in fresh containers on this machine?',
  containersYes: 'Yes, a fresh container for each job (recommended)',
  containersNo: 'No, keep a Linux runner on the machine',
  containersNoHelp: 'Choose No only for a machine you trust with every repository: files stay between jobs.',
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
  keptOnly: 'Add runners is for kept Windows and macOS runners.',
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
  linuxAlsoHere: 'Linux jobs run on this machine too, each in a fresh container. They need no runners.',
  noMac: 'No machine runs macOS. Add a Mac first.',
  noWindows: 'No machine runs Windows. Add a Windows machine first.',
  sizeName: LARGEST_JOB,
  sizeHelp: 'The most one job on the runner may use. Recommended from the jobs that will use it.',

  // Turn the pool on: Review (D90, D96)
  reviewTitle: (repo: string) => `What ${repo} needs`,
  reviewLead: 'crsp read the workflow files. One Apply does all of this; nothing changes before.',
  linuxJobs: (n: number, sizes: string, machine: string, upTo: number) =>
    `${jobsWord(n)} on Linux: run in a fresh container (sizes: ${sizes}) on ${machine}, up to ${upTo} at once.`,
  linuxNoMachine: (n: number) =>
    `${jobsWord(n)} on Linux: no machine with Docker runs Linux jobs yet. They wait.`,
  needsKept: (n: number, os: System) =>
    `${jobsWord(n)} on ${SYSTEM_WORD[os]}: need a kept ${SYSTEM_WORD[os]} runner.`,
  addKept: (os: System, machine: string, size: SizeName) =>
    `Add 1 kept ${SYSTEM_WORD[os]} runner on ${machine}, largest job ${upTo(size)}`,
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
  whereTooLarge: (size: SizeName, largest?: { machine: string; cpus: number; gb: number }) =>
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
  applyAdds: (n: number) => (n === 0 ? '' : ` and add ${plural(n, 'persistent runner')}`),

  // LOOK370 (owner): one Review for every repository: where the jobs run (one table by system), your answers (each on
  // the recommended one), and what the pool does not take. Done reads the same table back with what is true now.
  whereTitle: 'Where the jobs run',
  whereLead: 'Each repository gets one setting for each system. The pull request below changes only its runs-on lines.',
  colSystem: 'System',
  colRepository: 'Repository',
  colJobs: 'Jobs',
  colRunsOn: 'Runs on',
  colState: 'State',
  // LOOK418 (F12): no "(4 medium)", no "up to 6 at once": the jobs column says how many, the machine is named.
  whereLinux: (machine: string, _sizes: string, _upTo: number) => `A fresh container for each job, on ${machine}`,
  whereLinuxNone: 'No machine with Docker runs Linux jobs yet',
  whereKeptNew: (machine: string, size: SizeName) =>
    `New persistent runner on ${machine}, largest job ${upTo(size)}`,
  whereKept: (machine: string) => `Persistent runner on ${machine}`,
  whereHosted: 'GitHub-hosted, as today',
  whereHostedSize: (size: SizeName) => `GitHub-hosted, as today (size ${SIZE_SHORT[size]})`,
  whereNoMachine: (os: System) => `No machine runs ${SYSTEM_WORD[os]}`,
  wherePublic: 'A public repository never uses persistent runners',
  whereNoKept: (os: System) => `No kept ${SYSTEM_WORD[os]} runner`,
  state: {
    ready: 'ready',
    adds: 'adds a runner',
    hosted: 'not on the pool',
    waits: 'waits',
    runs: 'runs on the pool',
    waitsRunner: 'waits for its runner',
    notSaved: 'setting not saved',
  } as const,
  answersTitle: 'Your answers',
  answerLabel: (os: System, repo: string, n: number) =>
    `${SYSTEM_WORD[os]} jobs of ${repo} (${jobsWord(n)})`,
  answerKept: (os: System, machine: string | undefined) =>
    machine
      ? `No kept ${SYSTEM_WORD[os]} runner yet. Recommended: add one on ${machine}.`
      : `No kept ${SYSTEM_WORD[os]} runner yet. Recommended: add one, on the machine you pick.`,
  answerNoMachine: (os: System) =>
    `No machine runs ${SYSTEM_WORD[os]}. Recommended: GitHub-hosted, as today. GitHub bills the minutes to the owner. Or add a ${SYSTEM_WORD[os]} machine; until then the jobs wait.`,
  answerPublic: 'A public repository never uses persistent runners. Recommended: GitHub-hosted, as today.',
  answerAdd: 'Add runner',
  answerHosted: 'GitHub-hosted',
  answerWait: 'Wait',
  notTakenTitle: 'Not moved to the pool',
  notTakenHosted: (repo: string, n: number, label: string) =>
    `${repo}: ${jobsWord(n)} name ${label}, so ${n === 1 ? 'it stays' : 'they stay'} on GitHub-hosted until the switch pull request is merged.`,
  notTakenCantTell: (repo: string, n: number, what: string) =>
    `${repo}: crsp cannot tell where ${n === 1 ? '1 job runs' : `${n} jobs run`} (${what}).`,
  // Done of Turn on (LOOK370): one true sentence, the table read again, one next step.
  doneOn: (repos: number, onPool: number) =>
    `The pool is on for ${plural(repos, 'repository', 'repositories')}. ${onPool === 1 ? '1 job runs' : `${onPool} jobs run`} on the pool now.`,
  doneWaitRunner: (n: number, os: System, machine: string) =>
    `${jobsWord(n)} on ${SYSTEM_WORD[os]} ${n === 1 ? 'waits' : 'wait'} until the persistent runner on ${machine} is online.`,
  doneWaitNone: (n: number) =>
    `${jobsWord(n)} ${n === 1 ? 'waits' : 'wait'}: no machine can take ${n === 1 ? 'it' : 'them'} yet.`,
  doneNotSaved: (repo: string) =>
    `The setting of ${repo} is not saved yet: its jobs still run on GitHub-hosted. Run Turn on again to save it.`,
  doneNextTitle: 'What now?',
  doneNext: 'Push a commit or re-run a job: its jobs that use the pool show in Pool, Repositories.',
  // LOOK418 (D779, D798, D799, D800): the Review's pull request, public and secrets panes; the Done's pull request table and first job.
  prTitle: 'Pull requests',
  prLead: 'Turn on opens one pull request per repository. It changes only the runs-on lines to crsp labels. You merge it on GitHub; crsp never merges.',
  prLine: (lines: number) => `Changes ${lines} runs-on ${lines === 1 ? 'line' : 'lines'} to crsp's labels`,
  prOpened: 'Opened: merge it on GitHub',
  prMerged: 'Merged',
  colPullRequest: 'Pull request',
  colChange: 'Change',
  publicTitle: 'Public repositories',
  publicOrg: (n: number) =>
    `${n === 1 ? 'This repository is' : 'These repositories are'} public. crsp changes one organization setting so the runner group of the pool can serve public repositories. Pull requests from forks run on GitHub-hosted runners, never on your machines.`,
  secretsTitle: 'Secrets',
  secretsLine: (repo: string, names: readonly string[]) =>
    `${repo} uses ${names.join(', ')}. They stay in GitHub: each job gets them when it starts, in its own fresh container or VM, and they are gone when it ends. crsp never reads or stores them.`,
  secretsNone: (repo: string) => `${repo} uses no secrets in its workflows.`,
  factsTitle: 'What these jobs need',
  firstJobTitle: 'First job',
  firstJobLead: 'Run a small test job on the pool now, to see it work. Nothing else is needed.',
  runTestJob: 'Run a test job now',
  runningTestJob: 'Starting the test job',
  colMachine: 'Machine',
  jobQueued: 'Queued',
  jobRunning: 'Running',
  jobPassed: 'Passed',
  jobOnMachine: (m: string) => `On ${m}`,
  jobWaitMachine: 'Waiting for a machine',
  openInPool: 'Open in Pool',
  prsTitle: 'Pull requests',
  doneSentenceIssues: (n: number) => `${n} ${n === 1 ? 'thing needs' : 'things need'} you before the jobs run on the pool.`,
  openRunners: 'Open Runners',
  openQueue: 'Open Pool, Repositories',

  // Repository page (D87, D96)
  howTitle: 'How jobs run',
  keepCaches: 'Keep caches between jobs (private repositories only)',
  keepCachesHelp:
    "Linux jobs of this repository use one kept container: tools, dependencies and build output stay. Only this repository's jobs use it.",
  keepCachesOn: 'Linux jobs: kept container, caches stay between jobs',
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
        return 'Hyper-V: a Windows VM, one kept ready';
      case 'tart':
        return 'Tart: a macOS VM, one kept ready';
      default:
        return group === 'linux'
          ? 'This machine itself: a kept Linux runner (no container engine here)'
          : `This machine itself: kept ${group === 'windows' ? 'Windows' : 'macOS'} runners, cleaned between jobs`;
    }
  },
  tick: (names: string[]) => `Tick ${names.join(', ')}`,
  // LOOK391: more than one job system is there; crsp uses the one Get ready set up and says so, with no tick to make.
  usesOne: (name: string) => `crsp uses ${name} for these jobs. It is the one Get ready set up.`,
  unticked: (names: string[]) =>
    `${names.join(', ')} ${names.length === 1 ? 'is' : 'are'} installed and works on this machine, but is not turned on. Tick it and press Save so this machine can run its jobs.`,
} as const;

/**
 * LOOK385 (owner D680): the words of the machine page tabs. They go in content.md, "Machine page tab words".
 * Overview shows, Runners lists the persistent runners, Settings and Disks hold the fields (each saves its own), Events is the log.
 */
export const MACHINE_TAB_WORDS = {
  label: 'Machine sections',
  overview: 'Overview',
  runners: 'Runners',
  events: 'Events',
  /** LOOK413 (D771): Issues moved to Doctor; the Overview has one link. */
  issueLink: (n: number) => (n === 1 ? '1 issue · Open in Doctor' : `${n} issues · Open in Doctor`),
  addRunners: 'Add runners',
  eventsTitle: 'Events on this machine',
  eventsEmpty:
    'Nothing has been recorded for this machine yet. It is new: its first events show here.',
  eventsWhen: 'When',
  eventsWhat: 'What',
  eventsLasted: 'Lasted',
  eventsWhy: 'Why / Who',
  eventsNote: 'The newest 50 times of the last 30 days, and what was done on this machine:',
  uptimeSeeAll: 'See every time it took no jobs',
  eventsCaption: (name: string) => `Events on ${name}`,
} as const;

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
  shareLabel: 'Share of this PC for CI',
  shareHelp: 'crsp works out the CPUs, the memory and the jobs at once from this share and the sizes of your jobs.',
  shareValue: (n: number) => `${n}%`,
  jobsPhrase: (parts: readonly { n: number; os: string }[]) => {
    const list = parts.filter((p) => p.n > 0).map((p) => `${p.n} ${p.os}`);
    const last = parts.filter((p) => p.n > 0).pop()?.n ?? 0;
    return `${list.join(' and ')} ${last === 1 ? 'job' : 'jobs'}`;
  },
  shareLine: (jobs: string, cpus: number, totalCpus: number, gb: number, totalGb: number) =>
    `About ${jobs} at once · ${cpus} of ${totalCpus} CPUs · ${gb} of ${totalGb} GB`,
  shareByHand: 'The CPUs or the memory were set by hand under Advanced.',
  wslLine: (cap: number, running: number) =>
    running > 0
      ? `WSL memory cap set to ${cap} GB; WSL restarts when the ${running} running Linux ${running === 1 ? 'job ends' : 'jobs end'}`
      : `WSL memory cap set to ${cap} GB; WSL restarted, no Linux job was running`,
  savedShare: (n: number) => `Share of this PC: ${n}%`,
  // When it takes jobs (D771)
  workTitle: 'When it takes jobs',
  workLabel: 'This machine',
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
  diskFree: (free: string, pct: string, total: string) => `${free} free of ${total} (${pct})`,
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
  installedUnused: (v: string | undefined) => `${v ? `Version ${v}, ` : ''}installed, not used`,
  hypervOff: 'Hyper-V off · crsp turns it on when Windows VM jobs start (one restart)',
  hypervOn: (v: string | undefined) => `${v ? `Version ${v}, ` : ''}on · crsp uses it when Windows VM jobs start`,
  windowsOnMachine: 'Run on persistent runners on this machine, cleaned between jobs',
  macOnMachine: 'Run on persistent runners on this machine, cleaned between jobs',
  linuxOnMachine: 'Run on a persistent Linux runner on this machine (no container engine here)',
  linuxContainers: (engine: string) => `Run in a fresh ${engine} container for each job`,
  // Advanced (D768, D771)
  advTitle: 'Advanced',
  advSummary: 'Override what crsp works out, and the few settings that rarely change',
  advIntro: 'crsp works these out. Change one only when it is wrong for this machine.',
  advColSetting: 'Setting',
  advColNow: 'Now',
  advColChange: 'Change',
  advChange: 'Change',
  automatic: 'Automatic',
  advCpus: 'CPUs for jobs',
  advMemory: 'Memory for jobs',
  advDrain: 'Time to finish running jobs',
  advHook: 'Wait for the job-started hook',
  advCap: 'CPU cap while someone uses the PC',
  advFloor: 'Free disk to keep',
  advCapNone: 'Not supported on macOS yet',
  advFloorOff: 'Off in config.toml on this machine',
  advCpusNow: (n: number, total: number, hand: boolean) => `${n} of ${total}${hand ? ' (by hand)' : ''}`,
  advMemoryNow: (n: number, total: number, hand: boolean) => `${n} of ${total} GB${hand ? ' (by hand)' : ''}`,
  min: (n: number) => `${n} min`,
  pct: (n: number) => `${n}%`,
  gb: (n: number) => `${n} GB`,
  followShare: 'Automatic (follow the share)',
  savedAdv: (what: string, now: string) => `${what}: ${now}`,
  undoneAdv: 'Put back',
} as const;

/**
 * LOOK393 (owner D712 to D717): the words of runners made from the machine. One part draws the Persistent runners fields on Add a
 * machine's Review and on the machine's Runners tab. They go in content.md, "Runners from the machine words".
 */
export const KEPT_WORDS = {
  // The fields, one part on both pages
  countAdd: 'Runners to add',
  countReview: 'Persistent runners',
  countReviewAbout: 'Persistent runners (about)',
  countHelp: 'Each persistent runner runs one job at a time.',
  none: 'None for now',
  noneHelp: 'The machine joins with no persistent runner. Add them later on its Runners tab.',
  aboutHelp: 'About means an estimate from what the scan found. Joining checks the largest job against the real CI budget.',
  // The Add form of the Runners tab
  addTitle: 'Add runners',
  add: (n: number) => `Add ${n} kept ${n === 1 ? 'runner' : 'runners'}`,
  adding: 'Adding',
  addingProgress: (done: number, total: number) => `Adding runner ${Math.min(done + 1, total)} of ${total}`,
  added: (n: number, machine: string) => `${n} kept ${n === 1 ? 'runner' : 'runners'} added to ${machine}.`,
  addFailed: (why: string) => `Could not add the runners. ${why}`,
  zero: 'Add at least 1 runner.',
  filled: 'The link filled in the number, the size and the labels. Change them if you like, then press Add.',
  labelsNote: (labels: string) => `Labels: ${labels}.`,
  // Linux machines (D712, D717)
  linuxFresh: (n: number) => `Linux jobs run in a fresh container each time, up to ${n} at once.`,
  linuxFreshPlain: 'Linux jobs run in a fresh container each time.',
  linuxKept: 'Repositories that keep caches use the runner below for their Linux jobs. crsp placed it itself, so it has no Add or Remove.',
  linuxNoDocker: 'Linux jobs on this machine run on the runners below, which crsp placed itself. They have no Add or Remove.',
  /** LOOK410 (D754): the Kind column of the runners list, in place of a tag beside the name. */
  kindHeader: 'Kind',
  kindFresh: 'Fresh',
  kindPersistent: 'Persistent (keeps caches)',
  kindPersistentPlain: 'Persistent',
  placed: 'Placed by crsp',
  placedHeader: 'Action',
  noRunnersYet: (system: string) => `No kept ${system} runner yet. Add some below.`,
  // Change size (D716)
  changeSize: 'Change largest job',
  sizeTitle: (name: string) => `Change the largest job of ${name}`,
  sizeHelp: 'crsp drains the runner, then makes it again with the new largest job. A running job finishes first.',
  sizeLabel: LARGEST_JOB,
  save: 'Save',
  saving: 'Saving',
  cancel: 'Cancel',
  changingSize: 'Its largest job is changing.',
  sizeSame: 'It already has this largest job.',
  resizing: (size: string) =>
    `Draining, then recycled with largest job ${size}; a running job finishes first`,
  remove: 'Remove',
  removing: 'It is being removed.',
  // Add a machine: Review and Done (D712)
  reviewLine: (n: number, size: string, about: boolean) =>
    `${about ? 'About ' : ''}${n} kept ${n === 1 ? 'runner' : 'runners'}, largest job ${size}`,
  making: (name: string) => `Making the persistent runners on ${name}.`,
  madeTitle: 'Persistent runners',
  made: (n: number, name: string) => `${n} kept ${n === 1 ? 'runner' : 'runners'} made on ${name}.`,
  tooBig: (name: string, size: string, budget: string) =>
    `Largest job ${size} is above the whole CI budget of ${name} (${budget}), so no runner was made. Pick a smaller largest job on its Runners tab.`,
  sizeAboveBudget: (name: string, size: string, budget: string) =>
    `${name}: largest job ${size} is above the whole CI budget (${budget}). Choose a smaller largest job, or raise the share of the PC for CI on the machine's Overview.`,
  atOnceNote: (os: string, n: number) => `${os} jobs run up to ${n} at once on this machine, whatever the number of runners.`,
  noneMade: (name: string) => `No persistent runner was made on ${name}. Add them on its Runners tab.`,
  // Links that used to open Add runners (D715)
  noMachineFor: (system: string) => `No machine runs ${system} jobs yet. Add one, and its runners come with it.`,
  addMachineFor: (system: string) => `Add a machine for ${system} jobs`,
  placingTitle: 'Finding the machine',
} as const;
