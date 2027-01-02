// CRSP735 WP-C2: the words of the Runners list and the runner page (listed in design-system next-version content).
export const RUNNER_WORDS = {
  listTitle: 'Runners',
  allRunners: 'All runners',
  search: 'Search runners',
  keepName: 'Keep downloaded dependencies',
  keepScope: 'Pool default',
  keepDefault: 'Yes',
  tabs: 'Runners sections',
  issuesTitle: 'Runner setup issues',
  issuesEmpty: 'No runner has a setup issue.',
  tickHint: 'Tick runners to pause or resume them.',
  // LOOK393 (D713): the fleet list is read only; runners are made and removed on the machine page.
  searchLabel: 'Search runners',
  searchPlaceholder: 'Name or label',
  empty:
    'No runners yet. Windows and macOS machines get runners from their machine page. Linux jobs need none.',
  openMachines: 'Open Machines',
  noMatch: (n: number) =>
    `${n} runners are hidden by the search and the filters. Clear them to see all.`,
  clear: 'Clear search and filters',
  selectAll: (n: number) => `Select all ${n}`,
  clearTicks: 'Clear',
  pause: 'Pause',
  resume: 'Resume',
  pauseN: (n: number) => `Pause ${n} ${n === 1 ? 'runner' : 'runners'}`,
  resumeN: (n: number) => `Resume ${n} ${n === 1 ? 'runner' : 'runners'}`,
  noPause: 'None of the ticked runners can be paused.',
  noResume: 'None of the ticked runners is paused.',
  // LOOK509: one list of every runner record, the two kinds named.
  kindSlot: 'Pool slot',
  kindRegistration: 'GitHub registration',
  kindHeader: 'Kind',
  nameHeader: 'Name',
  repoHeader: 'Repo',
  wholeOrg: 'Whole organisation',
  stateHeader: 'State',
  labelsHeader: 'Labels',
  lastJobHeader: 'Last job',
  whyHeader: 'Why',
  slotOf: 'Pool slot:',
  notMadeByCrsp: 'Not made by crsp',
  notMadeReason: 'Made by hand on GitHub. crsp cannot start or clean it.',
  noJob: 'No job running',
  counts: (n: number, slots: number, regs: number) =>
    `${n} ${n === 1 ? 'runner' : 'runners'}: ${slots} pool ${slots === 1 ? 'slot' : 'slots'}, ${regs} ${regs === 1 ? 'registration' : 'registrations'}`,
  kindHelp:
    'A pool slot is a runner crsp made and runs on a machine. A GitHub registration is the entry GitHub lists for a runner on a repository. One slot can have several registrations.',
  allKinds: 'Every kind',
  allRepos: 'Every repository',
  allStates: 'Every state',
  stateOnline: 'Online',
  stateBusy: 'Busy',
  stateOffline: 'Offline',
  statePaused: 'Paused',
  removeRegistration: 'Remove registration',
  removing: 'Removing',
  removeTitle: (name: string) => `Remove the registration ${name}?`,
  removeLine1: (name: string, repo: string) =>
    `The registration ${name} on GitHub for ${repo}.`,
  removeLine2: 'Nothing runs it now. No job is lost.',
  removeFailed: 'Could not remove the registration.',
} as const;

// LOOK363 (owner D626): the words of the Remove a runner wizard.
export const REMOVE_WORDS = {
  title: 'Remove a runner',
  steps: ['Confirm', 'Removing', 'Done'],
  guideConfirm: 'Look at what goes. Nothing is removed until you press Remove.',
  guideRunning: 'The steps are fixed. Each one is done before the next starts.',
  intro: (name: string, machine: string) => `Remove ${name} from ${machine}. This goes:`,
  registration: (repo: string) => `Its registration on GitHub for ${repo}`,
  service: (unit: string) => `Its service on the machine: ${unit}`,
  files: (path: string, cache: string) =>
    `Its files in ${path}, with its dependency cache (${cache})`,
  record: 'Its record in crsp',
  kept: 'Nothing is kept. crsp can make the runner again.',
  remove: 'Remove',
  removing: 'Removing',
  cancel: 'Cancel',
  close: 'Close',
  resume: 'Resume',
  stepOf: (k: number, n: number, name: string) => `Step ${k} of ${n}: ${name}`,
  stopping: 'Stopping after this step',
  stoppedNote: (k: number, n: number, name: string) =>
    `Removal stopped before step ${k} of ${n}. ${name} is still there, partly removed, and takes no new job. Resume goes on from that step.`,
  failedNote: (k: number, n: number, step: string, reason: string) =>
    `Step ${k} of ${n} did not finish: ${step}. ${reason} Nothing after it ran. Retry goes on from this step.`,
  done: (name: string) => `${name} is removed`,
  doneNote: 'Its registrations, services, files and record are gone.',
  toRunners: 'Open Runners',
  gone: 'No such runner.',
  statusRunning: (k: number, n: number) => `Removing: step ${k} of ${n}`,
  statusStopped: (k: number, n: number) => `Removal stopped before step ${k} of ${n}`,
  statusFailed: (k: number, n: number) => `Removal failed at step ${k} of ${n}`,
  open: 'Open',
  openWhy: 'The removal is on its way.',
} as const;

// CRSP921: "Start time" on the page of a Windows VM runner. The part names are the doctor's (machine.vm.start), in sentence case.
const STAGE_WORD: Record<string, string> = {
  disk: 'Making the job disk',
  create: 'Creating the VM',
  fence: 'Closing the network',
  boot: 'Booting Windows',
  guest: 'Waiting for the runner service in the VM',
};
export const stageWord = (name: string): string => STAGE_WORD[name] ?? name;

export const VM_START_WORDS = {
  title: 'Start time',
  lead: 'Each Windows job starts its own virtual machine. This is where that wait goes.',
  usual: 'Usual start',
  aim: 'Aim',
  longest: 'Longest part',
  basedOn: 'Read from',
  starts: (n: number) => `the last ${n} ${n === 1 ? 'start' : 'starts'} on this machine`,
  withinAim: ', within the aim',
  overAim: ', over the aim',
  fewBelow: 10,
  few: (n: number) =>
    `Only ${n} ${n === 1 ? 'start' : 'starts'} so far. The usual time firms up as more jobs start.`,
  slow: (part: string) =>
    `Windows jobs start slower than the aim. The longest part is ${part}. The cause is the image, the disk or this machine, so there is nothing to press here.`,
  none: 'No Windows job has started a virtual machine on this machine yet. The times show here after the first one.',
  whereTitle: 'Where the start time goes',
  latestTitle: 'Latest starts',
  stageShort: {
    disk: 'Disk',
    create: 'Create',
    fence: 'Network',
    boot: 'Boot',
    guest: 'Runner',
  },
} as const;
