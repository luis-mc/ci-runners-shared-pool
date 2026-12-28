// CRSP735 WP-C2: the words of the Runners list and the runner page (listed in design-system next-version content).
export const RUNNER_WORDS = {
  listTitle: 'Runners',
  /** LOOK410 (D754, D757): the Kind column of the list. Every runner that keeps state is Persistent; only a Linux runner placed for Keep caches adds the words. */
  kindHeader: 'Kind',
  kindFresh: 'Fresh',
  kindPersistent: 'Persistent (keeps caches)',
  kindPersistentPlain: 'Persistent',
  allRunners: 'All runners',
  search: 'Search runners',
  keepName: 'Keep downloaded dependencies',
  keepScope: 'Pool default',
  keepDefault: 'Yes',
  // LOOK393 (D713): the fleet list is read only for making runners; they are made on the machine's Runners tab.
  /** LOOK508: Windows and macOS machines get their runners from their machine page; Linux jobs need none. */
  empty:
    'No runners yet. Windows and macOS machines get runners from their machine page. Linux jobs need none.',
  openMachines: 'Open Machines',
  /** LOOK498: the one plain line of the Runners page: there is no Add button here. */
  madeOnMachine: 'Runners are made on a machine.',
  searchLabel: 'Search runners',
  searchPlaceholder: 'Name or label',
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
  tabs: 'Runners sections',
  issuesTitle: 'Runner setup issues',
  issuesEmpty: 'No runner has a setup issue.',
  /** LOOK455, LOOK456 (D694, D816): the tabs of the runner page, Issues last. */
  sections: 'Runner sections',
  tab: { overview: 'Overview', settings: 'Settings', about: 'About' },
  issuesPane: 'Runner issues',
  issuesNone: 'This runner has no issue.',
  tickHint: 'Tick runners to pause, resume or remove them.',
} as const;

// CRSP809 (owner D626, prototype LOOK363): the words of the Remove a runner wizard (listed in design-system next-version content).
export const REMOVE_WORDS = {
  title: 'Remove a runner',
  steps: ['Confirm', 'Removing', 'Done'],
  guideConfirm: 'Look at what goes. Nothing is removed until you press Remove.',
  guideRunning: 'The steps are fixed. Each one is done before the next starts.',
  intro: (name: string, machine: string) => `Remove ${name} from ${machine}. This goes:`,
  cache: (size: string) => `Its dependency cache (${size})`,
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
    `Step ${k} of ${n} did not finish: ${step}. ${reason} Nothing after it ran. Try again goes on from this step.`,
  noReason: 'The controller gave no reason.',
  done: (name: string) => `${name} is removed`,
  doneNote: 'Its registrations, services, files and record are gone.',
  toRunners: 'Open Runners',
  gone: 'No such runner.',
  lost: 'The console did not answer. Close this and open the runner again.',
  alreadyGone: 'already gone',
  wait: (target: string) => `Wait for the job of ${target}`,
  unregister: (target: string) => `Take ${target} off GitHub`,
  stop: (target: string) => `Stop the service of ${target}`,
  files: (target: string) => `Delete the service and files of ${target}`,
  record: (target: string) => `Delete the record of ${target}`,
  statusRunning: (k: number, n: number) => `Removing: step ${k} of ${n}`,
  statusStopped: (k: number, n: number) => `Removal stopped before step ${k} of ${n}`,
  statusFailed: (k: number, n: number) => `Removal failed at step ${k} of ${n}`,
  open: 'Open',
  listRunning: (k: number, n: number) => `removing ${k}/${n}`,
  listStopped: 'removal stopped',
  listFailed: 'removal failed',
} as const;
