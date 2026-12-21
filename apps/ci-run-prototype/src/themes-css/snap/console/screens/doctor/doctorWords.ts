// The words of the Doctor (CRSP745, port of the prototype's LOOK214 `DOCTOR_WORDS`). One source: the page, the problem
// table and the element pages that draw their problems with it read these. design-system next-version content.md
// "Doctor words (CRSP745)" lists each one.

export const DOCTOR_WORDS = {
  title: 'Doctor',
  toFix: 'To fix',
  fix: 'Fix',
  fixAll: (n: number) => `Fix all ${n}`,
  fixing: (n: number) => `Fixing ${n}`,
  safe: (n: number) => `${n} safe to fix at once.`,
  /** LOOK410 (D752): issues first (to fix = the red ones, then the warnings), then the checks that ran. */
  status: (fix: number, failed: number, warnings: number, passed: number) =>
    `${fix ? `${fix} to fix` : 'Nothing to fix'} · ${failed} failed · ${warnings} ${warnings === 1 ? 'warning' : 'warnings'} · ${passed} pass`,
  /** The line over the Checks table: its own counts of checks, not of issues. */
  checksCounts: (failed: number, warnings: number, passed: number) =>
    `${failed} failed · ${warnings} ${warnings === 1 ? 'warning' : 'warnings'} · ${passed} passed`,
  /** LOOK406: the two tabs, the label of each with its count after the name. */
  tabLabel: 'Doctor',
  tabToFix: (n: number) => (n > 0 ? `To fix ${n}` : 'To fix'),
  tabChecks: (n: number) => `Checks ${n}`,
  /** LOOK493: the four tabs after To fix, each a list of checks with its count. */
  tabFailed: (n: number) => `Failed ${n}`,
  tabWarnings: (n: number) => `Warnings ${n}`,
  tabOk: (n: number) => `OK ${n}`,
  noneFailed: 'No check failed.',
  noneWarning: 'No check gives a warning.',
  noneOk: 'No check passed yet.',
  colChecked: 'Last checked',
  failedCount: 'failed',
  passCount: 'pass',
  checksTabNote:
    'Every check crsp runs, each with its last status and the time it ran. While a run is going, each row shows its own state.',
  failedTabNote: 'The checks that failed, each with its own result. The To fix tab says what to do.',
  warningsTabNote: 'The checks that give a warning. Nothing stops, but each needs a look.',
  okTabNote: 'The checks that passed at the last run.',
  lastRun: (at: string) => (at ? `Last run ${at}` : 'Last run: none yet'),
  /** LOOK493: a problem that many repositories share is one row; the list of them opens under it. */
  repoCount: (n: number) => `${n} repositories`,
  affects: 'Repositories',
  openRepo: (name: string) => `Open ${name}`,
  openRunners: (machine: string) => `Open ${machine} runners`,
  checkNow: 'Check now',
  nothingToFix: 'Nothing to fix. Every check passes or only gives a note.',
  fromChecks: (n: number) => `(from ${n} checks)`,
  /** The Checks table. */
  checksCaption: 'All checks',
  colStatus: 'Status',
  colArea: 'Area',
  colItem: 'Machine or item',
  colIssue: 'Issue',
  seeIssue: 'See issue',
  checksNote:
    'Every check that ran, with its own result. Several failed checks can be one issue on the To fix tab; See issue opens it.',
  pass: 'pass',
  warn: 'warning',
  fail: 'failed',
  runAgain: 'Run checks again',
  runFirst: 'Run checks',
  checking: 'Checking',
  /** LOOK-doctor-checking: the checking state. The count is the button's busy word, the header of the progress and the status line. */
  checkingCount: (done: number, total: number) => `Checking ${done} of ${total}`,
  checkingStart: 'Starting the checks',
  stop: 'Stop checking',
  stopping: 'Stopping',
  /** The line that says why the button is locked and what the run waits for. */
  keepsOld: (at: string) =>
    at ? `Each check keeps its result of ${at} until its new result arrives.` : 'Each result appears as its check ends.',
  slowOne: (name: string, secs: number) => `Waiting on ${name} (${secs} s)`,
  slowMany: (first: string, secs: number, more: number) =>
    `Waiting on ${first} (${secs} s) and ${more} more`,
  stateWaiting: 'waiting',
  stateRunning: 'checking',
  stateOld: 'last result',
  progressLabel: 'Checks done',
  showChecks: 'Show the checks',
  stopped: (done: number, total: number, at: string) =>
    `Stopped after ${done} of ${total}. The other checks keep their result${at ? ` of ${at}` : ''}.`,
  finished: (total: number, at: string, secs: number) =>
    `Checked ${total} checks at ${at}, in ${secs} s.`,
  noResultYet: 'no result yet',
  noRun: 'No check has run yet.',
  check: 'What it checks',
  fact: 'Result',
  severity: 'Level',
  what: 'Problem',
  why: 'Why',
  does: 'Fix does',
  target: 'Target',
  admin: 'Needs an admin',
  adminYes: 'yes, on that machine',
  adminNo: 'no',
  command: 'Command',
  byHand: "I'll do it myself",
  checkAgain: 'Check again',
  ready: 'Get this machine ready',
  cause: 'Caused by',
  help: 'Help',
  guide: 'Open the guide',
  viewer: 'Admins only.',
  confirmCancel: 'Cancel',
  leftoverDone: (n: number) => `The ${n} leftovers are handled.`,
  /** The count words of the page header's title line. */
  toFixCount: 'to fix',
  checksCount: 'checks',
  warningCount: 'warnings',
  /** Messages the page shows above the table. */
  runError: (reason: string) => `Could not run the checks. ${reason} Try again.`,
  runFailed:
    'The checks failed to run. Run them again. If it fails again, look at the controller log.',
  fixFailed: (title: string, reason: string) => `${title}: the fix failed. ${reason}`,
  allStopped: (title: string, reason: string) => `Fix all stopped at ${title}. ${reason}`,
  /** The confirmation of a fix that removes or restarts something. */
  confirmText: (does: string) => `crsp will ${does}. This cannot be undone.`,
  removeGithubText: (name: string) =>
    `Remove the runner ${name} from GitHub? No machine runs it and crsp has no record of it, so no job uses it. It cannot be undone; the runner would have to register again.`,
  removeRecordText: (name: string) =>
    `Delete the crsp record of ${name}? GitHub has no runner of that name. The machine and its other runners are not touched.`,
  removeGithubDoes: 'Removes the runner from the GitHub runner list. Cannot be undone.',
  removeRecordDoes:
    'Deletes the crsp record only. The machine and its other runners are not touched.',
  removeLeftovers: (n: number) => `Remove ${n}`,
  removingLeftovers: (done: number, n: number) => `Removing ${done} of ${n}`,
  leftoversDoes:
    'Stops and deletes the services, deletes the folders. The runners that work now are not touched.',
  addMachine: 'Add a machine',
  open: 'Open',
  start: 'Start',
  starting: 'Starting',
  startDoes:
    'Gives the account the right to log on as a service again and starts the service.',
  removing: 'Removing',
  /** OPS124, LOOK493: the guided fix of "The App needs the new Actions permission". Two links, then crsp waits and checks by itself. */
  permFix: 'Give the App the permission',
  permTitle: 'Give the App the Actions permission',
  permLead: (owner: string) =>
    `crsp needs the permission "Actions: Read and write" on its GitHub App for ${owner}, to cancel and re-run jobs. GitHub asks for it in two places. Do step 1, then step 2. crsp checks GitHub by itself every few seconds and shows done here; you press nothing to check.`,
  permStep1: "1. Change the App's permission",
  permStep1Text:
    'On the App page open Permissions & events. Under Repository permissions set Actions to "Read and write". Press Save changes at the bottom.',
  permStep1Button: "Open the App's permissions page",
  permStep2: '2. Accept it on the installation',
  permStep2Text:
    'The installation page shows "Review request" from GitHub with the new permission. Press Review request, then Accept new permissions. This only works after step 1 is saved.',
  permStep2Button: 'Open the installation page',
  permNewTab: 'Opens GitHub in a new tab.',
  permClose: 'Close',
  permDone: 'done',
  permMissing: 'waiting',
  permNow: 'do this now',
  permLater: 'after step 1',
  /** The line that says what crsp waits on, and the button label of the row while it waits. */
  permWaiting1: 'Waiting for GitHub to show Actions: Read and write on the App (step 1).',
  permWaiting2: 'Waiting for GitHub to show the new permission accepted on the installation (step 2).',
  permWaitRow1: 'Waiting for step 1: App permission',
  permWaitRow2: 'Waiting for step 2: accept it',
  permChecking: 'Checking GitHub',
  permPassed: 'The App has the Actions permission. The issue is gone.',
  permCheckFailed: (why: string) => `Could not check GitHub. ${why} crsp tries again.`,
} as const;
