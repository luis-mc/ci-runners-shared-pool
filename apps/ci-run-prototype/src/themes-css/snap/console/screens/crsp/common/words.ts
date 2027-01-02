// CRSP724 WP0 (prototype LOOK212 `words.ts`): the fixed words of the CRSP, Pool and Setup pages, in one place. Every word
// here is in `docs/design-system/next-version/content.md` ("CRSP, Pool and Setup words"); a new word is added to both.
import { dur, repoShort } from './format';
import type { JobView, RunDef } from './model/types';

// CRSP957: the words of "Runs on".
export const RUNS_ON_WORDS = {
  runsOn: 'Runs on',
  mine: 'My machines',
  github: 'GitHub-hosted',
  aws: 'AWS',
  all: 'All',
  planned: (target: string) => `Not started, planned: ${target}`,
  cancelOnGitHub: 'Cancel on GitHub',
} as const;

export const WORDS = {
  // States and times of a job and a step.
  wait: 'Waiting for a runner',
  noRunner: 'no runner',
  // LOOK281 (D521): Jobs > Timeline and the boards, one row or card per job or run.
  jobWaitsForRunner: 'waiting for a runner',
  jobNeedsLabels: 'needs',
  jobOn: 'on',
  // LOOK283: the Full screen button of the live views.
  fullScreen: 'Full screen',
  exitFullScreen: 'Exit full screen',
  fullScreenFilters: 'Filters on',
  boardWaiting: 'Waiting',
  boardRunning: 'Running',
  boardDone: 'Done',
  boardEmptyColumn: 'Nothing here.',
  boardMore: 'Newest shown. The rest are in History.',
  stateLabel: 'State',
  stateAll: 'All',
  stateRunning: 'Running',
  stateWaiting: 'Waiting',
  stateFailed: 'Failed',
  // LOOK315 (D546), LOOK319 (D555): the Radar's three motion switches, in its filter line.
  motionLabel: 'Motion',
  motionTrails: 'Trails',
  motionProgress: 'Progress rings',
  motionSweep: 'Sweep',
  motionPulse: 'Pulse',
  // LOOK314 (D548): the Board's State buttons are its columns (Waiting, Running, Done) and Failed.
  stateDone: 'Done',
  statePassed: 'Passed',
  stateTimedOut: 'Timed out',
  stateCancelled: 'Cancelled',
  noJobBoard: 'No job matches. Change the filters to see more.',
  noRunBoard: 'No run matches. Change the filters to see more.',
  notStarted: 'not started',
  notQueued: 'not queued yet',
  skipped: 'skipped',
  resultUnknown: 'result not known yet',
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
  stepLegend: 'Press a step to open its log.',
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
  noRepoMatch: 'No repository matches. Choose All or clear the search to see them.',
  noLiveJob: 'No job is waiting or running here. Change the filters to see more.',
  noFinishedRun:
    'No finished run matches. Choose All or another repository, machine or runner to see them.',
  noFinishedJob:
    'No finished job matches. Choose All or another repository, machine or runner to see them.',
  noPickedRun: 'No run is picked. Pick one or more runs above.',
  // The one collapsed section at the end of a page that holds what the screen has no place for (CRSP724).
  more: 'More',
  moreLead: 'Everything else crsp keeps for this page.',
  // Pool configuration: only "Only my machines" works (CRSP724).
  notBuilt: 'Not built yet',

  // LOOK268 / LOOK271 (owner D507): the one tab row of Runs and the run header of a timeline.
  runsViewTimeline: 'Timeline',
  runsViewRadar: 'Radar',
  runsViewMap: 'Pool map',
  runsViewBoard: 'Board',
  /** Run header of a timeline: "started 07:58:12". */
  timelineStarted: 'started',
  /** LOOK276 (D510): the Flow tab and the flow of a run. */
  runsViewFlow: 'Flow',
  flowLabel: 'Flow of the run',
  flowEmpty: 'This run has no jobs yet.',
  flowAllJobs: 'All jobs',
  flowShowAll: 'Show all jobs',
  flowHide: 'Hide jobs',
  flowBlocked: 'Waiting for pending jobs',
  flowAfter: 'after',
  flowNoRun: 'No run to show. Pick one in Timeline.',
} as const;

/** How the run was started: `ready PR` and its number, `push to main`. */
export const refOf = (run: RunDef): string =>
  run.ref ??
  (run.pr
    ? `PR #${run.pr.number}`
    : `${run.event === 'push' ? 'push' : run.event} to ${run.branch}`);

/** The workflow and its run number: "CI #2731"; the workflow alone while the number is unknown (never the run id). */
export const workflowRun = (run: Pick<RunDef, 'workflow' | 'number'>): string =>
  run.number ? `${run.workflow} #${run.number}` : run.workflow;

/** A run in words, title first: "Fix cache key on Windows · CI #2731 · moobable". A run without a title of its own
 * names its workflow once. */
export const runLabel = (run: RunDef): string =>
  [run.title === run.workflow ? '' : run.title, workflowRun(run), repoShort(run.repo)]
    .filter(Boolean)
    .join(' · ');

/** A run in a breadcrumb or a link inside a job: "#2731 Fix cache key on Windows". */
export const runWord = (run: Pick<RunDef, 'number' | 'title'>): string =>
  run.number ? `#${run.number} ${run.title}` : run.title;

/** The time of a job in words, for a list cell or a timeline line: "waits 40 s", "not queued yet", "4 min 12 s". */
export function jobTimeWord(j: JobView): string {
  if (j.state === 'upcoming') return WORDS.notQueued;
  if (j.state === 'skipped') return WORDS.skipped;
  if (j.state === 'unknown') return WORDS.resultUnknown;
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

/** CRSP770 (prototype LOOK222 `TOP_WORDS`): the count facts on a list page's title line ("5 runs going · 3 jobs
 * waiting"): each the word after a number, one form or [one, many]. */
export const TOP_WORDS = {
  going: 'going',
  waiting: 'waiting',
  failed: 'failed',
  done: 'done',
  running: 'running',
  stuck: 'stuck',
  finished: 'finished',
  runsGoing: ['run going', 'runs going'],
  jobsWaiting: ['job waiting', 'jobs waiting'],
  repositories: ['repository', 'repositories'],
} as const;

/** CRSP770 (prototype LOOK216 `TAB_WORDS`): the tab rows of Repositories, Runs and Jobs, and the Jobs Issues tab. */
export const TAB_WORDS = {
  live: 'Live',
  history: 'History',
  list: 'List',
  timeline: 'Timeline',
  view: 'View',
  show: 'Show',
  showRuns: 'Runs',
  showJobs: 'Jobs',
  stuck: 'Stuck jobs',
  stuckEmpty: 'No job is stuck. Every waiting job waits for a free slot.',
  failedHour: 'Failed in the last hour',
  failedHourEmpty: 'No job failed or timed out in the last hour.',
  allFailed: 'Every failed job',
  // LOOK260 (D458): the picture views of Runs and Jobs, after List and Timeline, in the fixed order of the row.
  steps: 'Steps',
  board: 'Board',
  radar: 'Radar',
  tree: 'Tree',
  table: 'Table',
  map: 'Pool map',
  gates: 'Gates',
  telemetry: 'Telemetry',
  yard: 'Yard',
  session: 'Session',
  worksheet: 'Worksheet',
} as const;

/** The live mark's sentence of a list page (its tooltip and accessible name). */
export const liveText = (at: string): string =>
  `Live. Last change ${at}, from the runner (GitHub confirms in a few seconds).`;
