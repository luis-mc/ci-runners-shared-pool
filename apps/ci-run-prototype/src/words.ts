// LOOK212 (WP-B): the words of the run and job path, in one place (LOOK208 2.5; WP-D copies them into content.md).
// Folds LOOK207's WORDS207 and the words the lists, the run page and the job page wrote each their own way.
import { dur, repoShort, type JobView, type RunDef } from './data';

export const WORDS = {
  // States and times of a job and a step.
  wait: 'Waiting for a runner',
  notStarted: 'not started',
  notQueued: 'not queued yet',
  skipped: 'skipped',
  // Fact and column names.
  queueWait: 'Queue wait',
  queueWaitAll: 'Queue wait in all',
  waited: 'Waited',
  runningFor: 'Running for',
  took: 'Took',
  result: 'Result',
  ranOn: 'Ran on',
  needs: 'Needs',
  jobs: 'Jobs',
  machines: 'Machines',
  started: 'Started',
  ended: 'Ended',
  queued: 'Queued',
  finished: 'Finished',
  run: 'Run',
  job: 'Job',
  repo: 'Repository',
  ref: 'Branch or PR',
  machine: 'Machine',
  runner: 'Runner',
  status: 'Status',
  cpuNow: 'CPU now',
  cpuAvg: 'CPU on average',
  memPeak: 'Memory at its peak',
  disk: 'Disk written',
  // What a job used (per job only: a run spreads over machines).
  usageTitle: 'What this job used',
  usageLead: 'Measured on the runner while the job ran. Not the whole machine.',
  usageEmpty: 'Shown once the job starts on a runner.',
  // Timelines.
  stepLegend: 'Press a step to open its log below.',
  jobLegend: 'Press a job to open its log below.',
  lineLegend: 'Press a job to see its details.',
  noStepYet: 'The job has not started: no step has a time yet.',
  noJobYet: 'No job is queued yet.',
  // Actions.
  cancelRun: 'Cancel run',
  cancelling: 'Cancelling',
  forceCancel: 'Force cancel',
  rerunFailed: 'Re-run failed jobs',
  rerunAll: 'Re-run all jobs',
  rerunJob: 'Re-run this job',
  asking: 'Asking GitHub',
  onGitHub: 'See it on GitHub',
  everyJobPassed: 'Every job passed',
  // Empty lists.
  noLiveRun: 'No run is waiting or running here. Change the filters to see more.',
  noRepoRun: 'No run is waiting or running in this repository.',
  noLiveJob: 'No job is waiting or running here. Change the filters to see more.',
  noFinishedRun:
    'No finished run matches. Choose All or another repository, machine or runner to see them.',
  noFinishedJob:
    'No finished job matches. Choose All or another repository, machine or runner to see them.',
  noPickedRun: 'No run is picked. Pick one or more runs above.',
} as const;

/** How the run was started: `ready PR #866`, `push to main`. */
export const refOf = (run: RunDef): string =>
  run.ref ??
  (run.pr
    ? `PR #${run.pr.number}`
    : `${run.event === 'push' ? 'push' : run.event} to ${run.branch}`);

/** A run in words, title first: "Fix cache key on Windows · CI #2731 · moobable". */
export const runLabel = (run: RunDef): string =>
  `${run.title} · ${run.workflow} #${run.number} · ${repoShort(run.repo)}`;

/** A run in a breadcrumb or a link inside a job: "#2731 Fix cache key on Windows". */
export const runWord = (run: Pick<RunDef, 'number' | 'title'>): string =>
  `#${run.number} ${run.title}`;

/** The time of a job in words, for a list cell or a timeline line: "waits 40 s", "not queued yet", "4 min 12 s". */
export function jobTimeWord(j: JobView): string {
  if (j.state === 'upcoming') return WORDS.notQueued;
  if (j.state === 'skipped') return WORDS.skipped;
  if (j.state === 'waiting') return `waits ${dur(j.waited)}`;
  if (j.state === 'cancelled' && !j.elapsed) return 'cancelled in the queue';
  return dur(j.elapsed);
}

/** A job that never reached a runner says so in the log area. */
export function noLogWord(job: JobView): string | undefined {
  if (job.state === 'upcoming') return 'No log yet: the job is not queued yet.';
  if (job.state === 'waiting') return 'No log yet: the job waits for a runner.';
  if (job.state === 'skipped') return 'No log: the job was skipped.';
  if (job.state === 'cancelled' && !job.steps.some((s) => s.state !== 'pending'))
    return 'No log: the job was cancelled before a runner took it.';
  return undefined;
}

/** "2 running, 1 waiting, 3 passed": the jobs of a run by state, in a fixed order. */
export function jobCounts(jobs: readonly JobView[]): string {
  const order = [
    'running',
    'waiting',
    'upcoming',
    'failed',
    'timed out',
    'passed',
    'cancelled',
    'skipped',
  ] as const;
  const word = { upcoming: 'not queued yet' } as Record<string, string>;
  return order
    .map((s) => [s, jobs.filter((j) => j.state === s).length] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${n} ${word[s] ?? s}`)
    .join(', ');
}

/** LOOK213: the frame's top right, the Setup wizards and the Shared services tab. */
export const APP_VERSION = 'v0.1.71';
export const SETUP_WORDS = {
  versionTitle: 'App version. Opens Settings, Updates.',
  addTitle: 'Add a repository',
  addLead:
    'crsp opens a pull request that points its workflows at the pool. You merge it.',
  addRepo: 'Repository',
  addStart: 'Add repository',
  addNone: 'Every repository the crsp App sees is on the pool.',
  addGuide: 'Pick the repository. Nothing changes until you press Add.',
  addDone: 'is on the pool.',
  removeTitle: 'Remove a repository',
  removeLead:
    'Its jobs stop using your machines. You merge the pull request that puts its workflows back.',
  removeStart: 'Remove repository',
  removeFacts:
    '1 job runs now and finishes first. The pool keeps its other repositories.',
  removeGuide: 'Nothing changes until you press Remove.',
  removeDone: 'is off the pool.',
  stoppedNote: 'Stopped. What finished stays; Continue picks up where it stopped.',
  failedNote: 'Nothing else was changed. Try again runs the failed step again.',
  pausedAdd: 'Waiting for you to merge the pull request on GitHub.',
  pausedRemove:
    'Waiting for 1 running job to end. New jobs already go to GitHub-hosted runners.',
  reloadNote: 'Finished earlier. This is what the log kept.',
  cancel: 'Cancel',
  back: 'Back to repositories',
  continue: 'Continue',
  checkAgain: 'Check again',
  merged: 'I merged it',
  logEmpty: 'No log yet: nothing has started.',
} as const;

/** LOOK213: the Shared services tab of Setup. */
export const SHARED_WORDS = {
  title: 'Shared services',
  lead: 'What every machine and repository uses. Nothing needs you.',
  service: 'Service',
  state: 'State',
  line: 'Now',
} as const;

/** LOOK217: the shared service pages under Setup > Shared services, and the Image registry page. */
export const SERVICE_WORDS = {
  setup: 'Setup',
  viewer: 'Only an admin can change this.',
  live: 'Live',
  tabs: 'sections',
} as const;

export const REGISTRY_WORDS = {
  title: 'Image registry',
  tabImages: 'Images',
  tabMirror: 'Mirror',
  tabRetention: 'Retention',
  tabScans: 'Scans',
  tabSettings: 'Settings',
  working: 'working',
  readOnly: 'read-only, cleaning up',
  needsYou: 'needs you',
  image: 'Image',
  tags: 'Key',
  state: 'State',
  size: 'Size',
  unique: 'Only here',
  lastPull: 'Last pulled',
  pulls: 'Pulls, 7 d',
  usedBy: 'Used by',
  scan: 'Scan',
  act: 'Action',
  details: 'Layers',
  replace: 'Replace',
  replacing: 'Replacing',
  rollBack: 'Roll back',
  rollingBack: 'Rolling back',
  delete: 'Delete',
  deleting: 'Deleting',
  deleteQ: 'Delete this image?',
  inUseNo: 'A runner uses it now; it cannot be deleted.',
  scanAgain: 'Scan again',
  scanning: 'Scanning',
  cleanNow: 'Clean up now',
  cleaning: 'Cleaning up',
  layers: 'Layers',
  layer: 'Layer',
  from: 'From',
  sharedBy: 'Images that hold it',
  sbom: 'SBOM',
  packages: 'Packages',
  machines: 'Runners using it now',
  noImages: 'No image yet. The first machine that builds one pushes it here.',
  noVulns: 'No known vulnerability in any image.',
  upstream: 'Upstream',
  cached: 'Cached',
  hitRate: 'Hit rate',
  saved: 'Saved, 7 d',
  mirrorOn: 'Pull-through mirror',
  severity: 'Severity',
  vuln: 'Vulnerability',
  pkg: 'Package',
  have: 'Installed',
  fixed: 'Fixed in',
  inImages: 'In images',
  budgetStd: 'Standard images budget',
  budgetCustom: 'Custom images budget',
  unusedDays: 'Unused images, ask after',
  keepOldDays: 'Keep a replaced image',
  variantDays: 'Branch images, after merge',
  variantUnused: 'Branch images, unused',
  cleanupDay: 'Cleanup day',
  cleanupTime: 'Cleanup time',
  folder: 'Storage folder',
  mirrorFolder: 'Mirror folder',
  mirrorBudget: 'Mirror budget',
  recheck: 'Re-check a mirrored tag after',
  alone: 'Next cleanup removes alone',
  ask: 'Waits for your yes',
  lastClean: 'Last cleanup',
  defaultScope: 'Default',
  tooHigh: 'Both budgets together stay under half the free disk',
} as const;
