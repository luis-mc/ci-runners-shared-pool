// LOOK212 (WP-B): the words of the run and job path, in one place (LOOK208 2.5; WP-D copies them into content.md).
// Folds LOOK207's WORDS207 and the words the lists, the run page and the job page wrote each their own way.
import {
  DEFAULT_FILTER_BAR_WORDS,
  DEFAULT_NAME_FIELD_LABELS,
  DEFAULT_TABLE_SORT_WORDS,
  type FilterBarWords,
  type NameFieldLabels,
  type TableSortWords,
} from '@crsp/ui';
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
  // LOOK220 (D361): the lists grouped by run: one column holds the run and, indented under it, its jobs.
  runAndJob: 'Run and job',
  time: 'Time',
  noRunner: 'no runner',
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
  // LOOK226 (D373): the run picker of Runs > Timeline.
  runPickerName: 'Runs on the timeline',
  runPickerLead: 'Show',
  runPickerAll: 'Every run',
  /** Run header of a timeline: "started 07:58:12". */
  timelineStarted: 'started',
  runsLiveTimeline: 'Live timeline',
  runsLiveRadar: 'Live radar',
} as const;

/** How the run was started: `ready PR #866`, `push to main`. */
export const refOf = (run: RunDef): string =>
  run.ref ??
  (run.pr
    ? `PR #${run.pr.number}`
    : `${run.event === 'push' ? 'push' : run.event} to ${run.branch}`);

/** LOOK220: the open/close button of a run's jobs in a grouped list: "3 jobs". */
export const jobCount = (n: number): string => `${n} ${n === 1 ? 'job' : 'jobs'}`;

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
/** LOOK216: the tabs of Machines, Runners and Jobs, and the words of the Jobs Issues tab. */
export const TAB_WORDS = {
  list: 'List',
  defaults: 'Default settings',
  issues: 'Issues',
  live: 'Live',
  history: 'History',
  stuck: 'Stuck jobs',
  stuckEmpty: 'No job is stuck. Every waiting job waits for a free slot.',
  failedHour: 'Failed in the last hour',
  failedHourEmpty: 'No job failed or timed out in the last hour.',
  allFailed: 'Every failed job',
  runnerIssues: 'Runner setup issues',
  runnerIssuesEmpty: 'No runner has a setup issue.',
} as const;

/** LOOK222 (D363): the count facts on a page's title line ("11 going · 1 waiting · 1 failed"): each the word after a
 * number, one form or [one, many]. */
export const TOP_WORDS = {
  going: 'going',
  waiting: 'waiting',
  failed: 'failed',
  running: 'running',
  stuck: 'stuck',
  finished: 'finished',
  busy: 'busy',
  idle: 'idle',
  notTaking: 'not taking jobs',
  needLook: ['needs a look', 'need a look'],
  runsGoing: ['run going', 'runs going'],
  jobsWaiting: ['job waiting', 'jobs waiting'],
  repositories: ['repository', 'repositories'],
  machines: ['machine', 'machines'],
  runners: ['runner', 'runners'],
  setupIssues: ['setup issue', 'setup issues'],
  problems: ['problem', 'problems'],
  ok: 'ok',
  toFix: 'to fix',
  pass: 'pass',
  runsActive: ['run active', 'runs active'],
  jobsActive: ['job active', 'jobs active'],
  machinesOnline: ['machine online', 'machines online'],
  needYou: ['needs you', 'need you'],
  changesToMake: ['change to make', 'changes to make'],
  permsMissing: ['permission missing', 'permissions missing'],
} as const;

/** The label of an Issues tab: the word and its count. */
export const issuesLabel = (n: number): string => `${TAB_WORDS.issues} ${n}`;

export const APP_VERSION = 'v0.1.71';

/** LOOK224 (D367): the phone menu (component 2): the tab bar's More slot, its sheet and the row of the open area's pages. */
export const MENU_WORDS = {
  more: 'More',
  title: 'More',
  close: 'Close',
  commands: 'Commands',
  pages: '{area} sections',
};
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

/** LOOK214: Doctor, built around fixing: a status line, the To fix table, passing checks folded per group. */
export const DOCTOR_WORDS = {
  title: 'Doctor',
  toFix: 'To fix',
  fix: 'Fix',
  fixAll: (n: number) => `Fix all ${n}`,
  fixing: (n: number) => `Fixing ${n}`,
  safe: (n: number) => `${n} safe to fix at once.`,
  status: (fix: number, pass: number) =>
    fix ? `${fix} to fix, ${pass} pass` : `Nothing to fix, ${pass} pass`,
  passing: 'Passing',
  suggestionsLine: (n: number, min: number) =>
    `${n} ${n === 1 ? 'suggestion' : 'suggestions'} could save ${min} min a week`,
  groupPass: (group: string, n: number) => `${group} ${n} pass`,
  runAgain: 'Run checks again',
  runFirst: 'Run checks',
  checking: 'Checking',
  noRun: 'No check has run yet.',
  check: 'Check',
  fact: 'Now',
  severity: 'Level',
  what: 'Problem',
  why: 'Why',
  does: 'Fix does',
  saw: 'crsp saw',
  target: 'Target',
  admin: 'Needs an admin',
  adminYes: 'yes, on that machine',
  adminNo: 'no',
  command: 'Command',
  byHand: "I'll do it myself",
  checkAgain: 'I did this, check again',
  ready: 'Get this machine ready',
  cause: 'Caused by',
  help: 'Help',
  guide: 'Open the guide',
  viewer: 'Admins only.',
  confirmCancel: 'Cancel',
  lastCheck: 'Last full check',
  more: 'More',
  webhookAddress: 'Webhook address',
  webhookMode: 'Events',
  webhookModeValue: 'webhooks on, polling every 15 s as a fallback',
  leftoverDone: (n: number) => `The ${n} leftovers are handled.`,
} as const;

/** LOOK213: the Shared services tab of Setup. */
export const SHARED_WORDS = {
  title: 'Shared services',
  lead: 'What every machine and repository uses. Nothing needs you.',
  service: 'Service',
  state: 'State',
  line: 'Now',
} as const;

/** LOOK214: the words of the Help site (its topics live in helptopics214.tsx). */
export const HELP_WORDS = {
  title: 'Help',
  lead: 'How crsp works and how to do things with it.',
  menu: 'Help topics',
  search: 'Search topics',
  topics: 'Topics',
  onThisPage: 'On this page',
  previous: 'Previous',
  next: 'Next',
  nothing: 'Nothing matches. Clear the search to see every topic.',
  openIn: 'Open in the console',
  notFoundTitle: 'No such topic',
  notFoundText: 'There is no help topic at this address. Pick one from the list.',
  sections: {
    start: 'Getting started',
    concepts: 'Concepts',
    guides: 'Guides',
    reference: 'Reference',
  },
} as const;

/** LOOK215: Settings (four sections of SettingRows, owner 07 Dec) and its Audit log. */
export const SETTINGS_WORDS = {
  title: 'Settings',
  lead: 'App-wide settings. A change saves at once. Pool and machine values are in Setup.',
  scope: 'Default',
  saved: 'Saved',
  viewer: 'Only an admin changes settings.',
  viewerNote: 'You are a viewer: you can look, an admin changes settings.',
  installed: 'Installed',
  available: 'Available',
  upToDate: 'up to date',
  update: 'Update now',
  updating: 'Updating',
  checkUpdates: 'Check for updates',
  updated: 'Updated',
  backupNow: 'Back up now',
  backingUp: 'Backing up',
  exportConfig: 'Export config',
  lastBackup: 'Last backup',
  auditOpen: 'Audit log',
  lastChange: 'Last change',
  noChange: 'none yet',
  // The Audit log.
  auditTitle: 'Audit log',
  auditLead: 'Who changed what, newest first.',
  when: 'When',
  who: 'Who',
  what: 'What',
  source: 'From',
  person: 'People',
  machine: 'crsp and machines',
  auditEmpty: 'No change matches. Choose All or clear the search.',
  auditSearch: 'Search the audit log',
  // Setup > Pool configuration rows that moved out of Settings.
  poolTitle: 'Pool',
  poolName: 'Pool name',
  rename: 'Rename',
  renameReason: 'Type a new name.',
  githubTitle: 'GitHub App',
  githubLead: 'How crsp talks to GitHub. Webhooks and the App key.',
  replaceKey: 'Replace the App key',
  // LOOK218: the line at the top of Settings naming where the moved values live.
  movedLead: 'Pool values live in Setup:',
  movedPool: 'Pool configuration',
  movedDefaults: 'Machines > Default settings',
  movedInstallers: 'Agent installers',
  and: 'and',
  installers: 'Agent installers',
} as const;

/** LOOK215: Analytics and its sub-pages. */
export const ANALYTICS_WORDS = {
  title: 'Analytics',
  range: 'Range',
  suggestions: 'Suggestions',
  savings: 'Savings',
  compare: 'Compare',
  charts: 'Charts',
  elsewhere: 'Run elsewhere',
  more: 'More',
  saved: 'Saved',
  couldSave: 'Could save',
  passRate: 'Pass rate',
  poolBusy: 'Pool busy',
  waitingNow: 'Waiting now',
  slower: 'Slower',
  waitingWhy: 'Waiting why',
  runnerOrCode: 'Runner or code',
  change: 'Change',
  median: 'Median',
  trend: 'Trend',
  repo: 'Repository',
  machine: 'Machine',
  jobs: 'Jobs',
  minutes: 'Minutes',
  saves: 'Saves',
  confidence: 'Confidence',
  status: 'Status',
  action: 'Action',
  details: 'Details',
  apply: 'Apply',
  applying: 'Applying',
  applied: 'applied',
  open: 'open',
  hidden: 'hidden',
  hide: 'Hide 7 days',
  show: 'Show again',
  measured: 'Measured',
  why: 'Why',
  now: 'Now',
  after: 'After',
  steps: 'Steps',
  firstSeen: 'First seen',
  lastSeen: 'Last seen',
  noSuggestion: 'No suggestion matches. Choose All.',
  allGood: 'Nothing to save: every suggestion is applied or hidden.',
  byRepo: 'By repository',
  byMachine: 'By machine',
  view: 'View',
  rates:
    'Rates: Linux $0.008, Windows $0.016, macOS $0.08 a minute. Public repositories count minutes, not money.',
  onCrsp: 'On crsp',
  onGitHub: 'GitHub-hosted',
  runs: 'Runs',
  wouldCost: 'Would cost',
  job: 'Job',
  ranOn: 'Ran on',
  cost: 'Cost',
  reason: 'Reason',
  moveToPool: 'Move to the pool',
  keepOnPool: 'Keep on the pool',
  moving: 'Opening a pull request',
  moved: 'moved',
  noElsewhere: 'Every job of the range ran on the pool.',
  exportCsv: 'Export as CSV',
  labelsAskedFor: 'Labels asked for',
  slowEnd: 'Slow end',
  noLive: 'No jobs in this range.',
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
  // LOOK218 (D346): the build of an image version, folded into its row on the Images page.
  build: 'Build',
  building: 'building, step',
  of: 'of',
  buildFailed: 'build failed',
  built: 'built',
  last: 'last',
} as const;

export const SERVICES_B_WORDS = {
  // LOOK218 (D346): the status line of the one Images page.
  registry: 'registry',
  pulling: 'pulling',
  to: 'to',
  // LOOK218 (D347): the read-only Repositories tab of the GitHub App page.
  appSees: 'App can see it',
  actionsRead: 'Actions read',
  permsOkShort: 'ok',
  jobsArrive: 'Jobs arrive by',
  reposReadOnly:
    'What the GitHub App sees of each repository. Turn the pool on or off and set its rules on the repository page.',
  access: 'Access',
  add: 'Add',
  addPerson: 'Add a person',
  added: 'Added',
  adding: 'Adding',
  adminRole: 'Admin',
  after: 'after',
  afterRotate: 'After',
  afterWipe: 'After',
  ago: 'ago',
  allRepos: 'all repositories',
  allowedUsers: 'Allowed users',
  alreadyAllowed: 'This login is already on the list.',
  alreadyHooks: 'GitHub already sends webhooks.',
  answers: 'answers in 41 ms',
  appId: 'App id',
  aws: 'AWS EC2',
  base: 'Base',
  billedBy: 'Billed by',
  billedByAws: 'Your own cloud account',
  billedByGithub: 'GitHub, per minute',
  blocked: 'blocked until you grant it.',
  buildAgain: 'Build again',
  buildFailed: 'Build failed',
  buildRunning: 'build running',
  building: 'Building',
  built: 'Built',
  builtYes: 'built',
  byCopy: 'Show the change to copy',
  byPr: 'crsp opens a pull request',
  cache: 'Cache',
  cacheBudget: 'Cache budget',
  caches: 'caches',
  check: 'Check now',
  checking: 'Checking',
  cliTokens: 'CLI tokens',
  cloudTitle: 'Cloud connectors',
  comingLater: 'coming later',
  connector: 'Connector',
  cost: 'Cost',
  defaultScope: 'Default',
  details: 'Details',
  done: 'done',
  download: 'Download',
  emptyAlready: 'Already empty.',
  entries: 'Entries',
  event: 'Event',
  every5: 'every 5 min',
  exceptions: 'Repository exceptions',
  expires: 'Expires',
  failedWord: 'failed',
  failureClass: 'Failure class',
  failuresRow: 'Failures in a row',
  frees: 'Frees',
  githubTitle: 'GitHub App',
  grant: 'Grant',
  granted: 'granted',
  granting: 'Granting',
  health: 'Health check',
  hitRate: 'cache hit rate',
  hitsMisses: 'Hits / misses, 24 h',
  hookDown:
    'GitHub does not answer the webhook. New jobs are found by polling, up to 15 s late.',
  hosted: 'GitHub-hosted runners',
  hourly: 'checked hourly',
  image: 'Image',
  imagesTitle: 'Images',
  imagesUpToDate: 'images up to date',
  import: 'Import',
  imported: 'imported',
  importing: 'Importing',
  installation: 'Installation',
  installedOn: 'installed on',
  isMissing: 'is missing',
  job: 'Job',
  jobs7: 'Jobs sent, 7 d',
  justNow: 'just now',
  keyRotated: 'Key last rotated',
  labels: 'Labels',
  last: 'last',
  lastDelivery: 'Last delivery',
  lastEviction: 'Last eviction',
  lastOk: 'Last good delivery',
  lastSeen: 'Last seen',
  layers: 'Layers',
  letCrspDecide: 'Let crsp decide',
  level: 'Level',
  limit: 'limit',
  limitNear:
    'of the monthly limit is used. At the limit, waiting jobs stay on your machines.',
  logTail: 'Log tail, redacted',
  login: 'GitHub login',
  longest: 'Longest job sent away',
  machine: 'Machine',
  made: 'Made',
  mayGoAway: 'May go away',
  minutes: 'Minutes',
  missing: 'missing',
  mode: 'Mode',
  moneyMonth: 'this month',
  monthlyLimit: 'Monthly limit',
  most: 'Most runners at once',
  ms: 'Answer',
  needsYou: 'needs you',
  never: 'never',
  no: 'no',
  noDeliveries: 'No delivery yet.',
  noRepos: 'No repository yet. Install the App on a repository on GitHub.',
  noTokens: 'No CLI token.',
  none: 'none',
  noneSent: 'No job was sent away.',
  notAnswered: 'not answered',
  notRun: 'not run',
  of: 'of',
  off: 'off',
  on: 'on',
  perMinute: 'per minute',
  permission: 'Permission',
  permissions: 'Permissions',
  permsOk: 'OK',
  polling: 'polling, up to 15 s late',
  pool: 'Pool',
  poolName: 'Pool name',
  price: 'Price',
  profile: 'Profile',
  profilePerRepo: 'Image profile per repository',
  raiseTo: 'Raise to',
  ranOn: 'Ran on',
  rate: 'rate budget used',
  reason: 'Reason',
  reconcile: 'Reconcile',
  remove: 'Remove',
  removing: 'Removing',
  repositories: 'repositories',
  repository: 'Repository',
  result: 'Result',
  revoke: 'Revoke',
  revoking: 'Revoking',
  role: 'Role',
  rotateKey: 'Rotate key',
  rotateQ: 'Rotate the App key?',
  rotateText: 'The old key stays in use until GitHub accepts the new one.',
  rotating: 'Rotating',
  rule: 'Rule',
  runnersUnit: 'runners',
  runsOnCheck: 'runs-on check',
  runsOnHow: 'Change runs-on',
  sendAfter: 'Send a waiting job away',
  sendTest: 'Send a test delivery',
  sending: 'Sending',
  sentToday: 'jobs sent away today',
  size: 'Size',
  state: 'State',
  step: 'Step',
  steps: 'Steps',
  stepsLive: 'running',
  switchBack: 'Switch back to webhooks',
  switching: 'Switching',
  tabBuilds: 'Builds',
  tabCaches: 'Caches',
  tabConnectors: 'Connectors',
  tabDownloads: 'Downloads',
  tabHistory: 'History',
  tabPeople: 'People',
  tabPermissions: 'Permissions',
  tabProfiles: 'Profiles',
  tabRepositories: 'Repositories',
  tabRules: 'Rules',
  tabSettings: 'Settings',
  tabWebhooks: 'Webhooks',
  thisHour: 'this hour',
  time: 'Time',
  toolchains: 'Toolchains',
  turnOff: 'Turn off',
  turnOn: 'Turn on',
  typeLogin: 'Type a GitHub login.',
  typical: 'typical',
  used: 'Used',
  usedBy: 'Used by',
  usedFor: 'Used for',
  variables: 'runs-on variables set',
  version: 'Version',
  viewerRole: 'Viewer',
  waited: 'Waited',
  webhook: 'webhook',
  webhooks: 'webhooks',
  when: 'When',
  whichJobs: 'Which jobs',
  whichJobsText:
    'Only jobs that wait longer than the rule says, in repositories that allow it',
  wipe: 'Wipe',
  wipeQ: 'Wipe',
  wipeText: 'Jobs start cold once, then fill it again.',
  wiping: 'Wiping',
  working: 'working',
  yes: 'yes',
} as const;

/** LOOK218 (D349): the one time-of-day picker of the prototype (timepicker218.tsx, component 36 next-version). */
export const TIME_WORDS = {
  hours: 'Hours',
  minutes: 'Minutes',
  hour: 'Hour',
  minute: 'Minute',
  up: 'up',
  down: 'down',
  groupTail: 'hours and minutes',
  from: 'From',
  until: 'Until',
  backupAt: 'At',
} as const;

/** LOOK219 (D356): the words of the name suggestions, for the shared NameField part (Add a machine, Add runners). */
export const NAME_FIELD_WORDS: NameFieldLabels = { ...DEFAULT_NAME_FIELD_LABELS };

/** LOOK221 (D362): the folded phone filter bar (content.md "Filter bar phone words, LOOK221"). The shared FilterBar
 * draws these by default; listed here so the prototype's words stay in one place. */
export const FILTER_BAR_WORDS: FilterBarWords = { ...DEFAULT_FILTER_BAR_WORDS };

/** LOOK223 (D366): the sort of every table (content.md "Sort words, LOOK223"). The shared Table and GroupedTable draw
 * these by default; listed here so the prototype's words stay in one place. */
export const SORT_WORDS: TableSortWords = { ...DEFAULT_TABLE_SORT_WORDS };

/** LOOK219 (4b): Add runners, on the Runners page and on a machine's page. */
export const ADD_RUNNER_WORDS = {
  title: 'Add runners',
  lead: 'Pick the machine, how many runners and what to call them. crsp makes them, signs them in and keeps them clean after each job.',
  machine: 'Machine',
  machineFull: 'Full: it has the most runners it can take.',
  roomOn: (room: number) => `room for ${room} more`,
  slotsOn: (slots: number) => `${slots} slots`,
  count: 'How many runners',
  size: 'Size',
  type: 'Type',
  name: 'Name',
  nameHelp: 'How the runner is called in crsp.',
  nameFirst: 'Name of the first runner',
  nameOne: 'Name of the runner',
  labels: 'Labels',
  created: 'Created',
  seeIt: 'Open the machine',
  empty: 'No runner yet. Add the first one so jobs can run.',
  add: 'Add runners',
  back: 'Back to runners',
} as const;

/** LOOK219 (4c): the name of a new machine. */
export const MACHINE_NAME_WORDS = {
  name: 'Name',
  help: 'How the machine is called in crsp. The default is the name of the computer.',
} as const;

/** LOOK229 (D379): the Remove runner and Remove machine wizards opened by Remove on the one action bar. */
export const REMOVE_WORDS = {
  stepChoose: 'Choose',
  stepReview: 'Review',
  stepRemoving: 'Removing',
  stepDone: 'Done',
  next: 'Next',
  cancel: 'Cancel',
  runnerTitle: (runner: string) => `Remove ${runner}`,
  runnerLead: (machine: string) =>
    `The runner leaves the pool and GitHub. ${machine} and its other runners stay.`,
  machineTitle: (machine: string) => `Remove ${machine}`,
  machineLead:
    'Every runner of the machine leaves the pool and GitHub. Its job history stays.',
  chooseGuide: 'Pick what happens. Nothing changes until you press Remove on Review.',
  reviewGuide: 'This is what Remove does.',
  jobNow: (job: string, runner: string, ran: string) =>
    `${job} runs on ${runner} now, for ${ran}.`,
  noJob: (what: string) => `No job runs on ${what} now.`,
  jobsNow: (n: number, machine: string) =>
    `${n} ${n === 1 ? 'job runs' : 'jobs run'} on ${machine} now:`,
  jobChoice: (n: number) => (n === 1 ? 'Its running job' : 'Its running jobs'),
  jobWait: (n: number) => (n === 1 ? 'Wait for it to finish' : 'Wait for them to finish'),
  jobWaitDetail: 'Removing starts when the last one ends. New jobs go to other runners.',
  jobStop: 'Stop now',
  jobStopDetail: 'GitHub marks a stopped job cancelled. Run it again from GitHub.',
  crspChoice: (machine: string) => `crsp on ${machine}`,
  uninstall: 'Uninstall crsp from the machine',
  uninstallDetail: 'Removes the crsp service, its folders and its settings.',
  forget: 'Only forget it',
  forgetDetail: 'crsp stays installed and stopped. Add a machine brings it back.',
  offline: (machine: string) => `${machine} is offline: crsp can only forget it.`,
  diskChoice: 'Images and caches',
  keep: 'Keep them',
  keepDetail: (gb: string) => `${gb} stays on the disk.`,
  remove: (gb: string) => `Delete them, frees ${gb}`,
  removeDetail: (images: string, tools: string, work: string) =>
    `Runner images ${images}, tool cache ${tools}, work folders ${work}.`,
  // Review
  rDeregister: (runner: string) => `${runner} is deregistered from GitHub.`,
  rContainer: {
    docker: 'Its job container is removed.',
    tart: 'Its VM clone is removed.',
    host: 'Its runner service and work folder are removed.',
    native: 'Its runner service and work folder are removed.',
  },
  rSlot: (machine: string, left: number) =>
    `Its slot on ${machine} is free: ${left} ${left === 1 ? 'runner takes' : 'runners take'} jobs there after.`,
  rWaitJob: (job: string) => `${job} finishes first.`,
  rStopJob: (job: string) => `${job} is stopped now.`,
  rBack: 'Add runners brings it back.',
  mDeregister: (n: number, names: string) =>
    `${n} ${n === 1 ? 'runner is' : 'runners are'} deregistered from GitHub: ${names}.`,
  mSlots: (slots: number, left: number) =>
    `${slots} slots leave the pool; ${left} stay on your other machines.`,
  mWaitJobs: 'Running jobs finish first.',
  mStopJobs: (n: number) =>
    `${n} running ${n === 1 ? 'job is' : 'jobs are'} stopped now.`,
  mUninstall: (machine: string) => `crsp is uninstalled from ${machine}.`,
  mForget: (machine: string) =>
    `crsp stays installed on ${machine}, stopped. Add a machine brings it back.`,
  mKeep: (gb: string) => `Images and caches stay (${gb}).`,
  mDelete: (gb: string) => `Images and caches are deleted (${gb}).`,
  mStays: 'What stays: the job history, logs and analytics of the machine.',
  startRunner: (runner: string) => `Remove ${runner}`,
  startMachine: (machine: string) => `Remove ${machine}`,
  busy: 'Removing',
  // Work steps
  wWait: (n: number) =>
    n === 1 ? 'Let the running job finish' : 'Let the running jobs finish',
  wStop: (n: number) => (n === 1 ? 'Stop the running job' : 'Stop the running jobs'),
  wDeregister: (runner: string) => `Deregister ${runner}`,
  wContainer: {
    docker: 'Remove the container',
    tart: 'Remove the VM clone',
    host: 'Remove the runner service',
    native: 'Remove the runner service',
  },
  wSlot: 'Free the slot',
  wUninstall: 'Uninstall crsp',
  wForget: 'Stop crsp on the machine',
  wDisk: 'Delete images and caches',
  wPool: 'Take it off the pool',
  line: (step: string, n: number, of: number) => `${step}: ${n} of ${of}`,
  noStop: 'This last step cannot stop.',
  // End states
  paused: (what: string) =>
    `Waiting for ${what} to end. Removing goes on by itself when it does.`,
  pausedJob: 'the running job',
  pausedJobs: 'the running jobs',
  stopNow: 'Stop the job now',
  stopped: 'Stopped. What finished stays; Continue picks up where it stopped.',
  failedRunner:
    'GitHub did not answer (503). The runner is still registered; nothing else was changed.',
  failedMachine: (machine: string) =>
    `${machine} stopped answering while crsp was uninstalled. Its runners are off GitHub; Retry finishes the rest.`,
  continue: 'Continue',
  retry: 'Retry',
  doneRunner: (runner: string, machine: string) =>
    `${runner} is removed: off GitHub, its slot on ${machine} is free.`,
  doneMachine: (machine: string, n: number) =>
    `${machine} is removed: ${n} ${n === 1 ? 'runner' : 'runners'} off GitHub, its slots are off the pool.`,
  reloadNote: 'Finished earlier. This is what the log kept.',
  backRunners: 'Back to runners',
  backMachines: 'Back to machines',
  logEmpty: 'Nothing has started.',
} as const;
