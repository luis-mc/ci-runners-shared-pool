// CRSP735 WP-C2: the words of the Runners list and the runner page (listed in design-system next-version content).
export const RUNNER_WORDS = {
  listTitle: 'Runners',
  allRunners: 'All runners',
  search: 'Search runners',
  keepName: 'Keep downloaded dependencies',
  keepScope: 'Pool default',
  keepDefault: 'Yes',
  addRunners: 'Add runners',
  tabs: 'Runners sections',
  issuesTitle: 'Runner setup issues',
  issuesEmpty: 'No runner has a setup issue.',
  tickHint: 'Tick runners to pause, resume or remove them.',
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
  files: (path: string, cache: string) => `Its files in ${path}, with its dependency cache (${cache})`,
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
