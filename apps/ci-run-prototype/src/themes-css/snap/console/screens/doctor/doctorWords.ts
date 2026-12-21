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
  status: (fix: number, warnings: number, checks: number) =>
    `${fix ? `${fix} to fix` : 'Nothing to fix'}${warnings ? ` · ${warnings} ${warnings === 1 ? 'warning' : 'warnings'}` : ''} · ${checks} checks`,
  /** The line over the Checks table: its own counts of checks, not of issues. */
  checksCounts: (failed: number, warnings: number, passed: number) =>
    `${failed} failed · ${warnings} ${warnings === 1 ? 'warning' : 'warnings'} · ${passed} passed`,
  /** LOOK406: the two tabs, the label of each with its count after the name. */
  tabLabel: 'Doctor',
  tabToFix: (n: number) => (n > 0 ? `To fix ${n}` : 'To fix'),
  tabChecks: (n: number) => `Checks ${n}`,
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
  checkAgain: 'I did this, check again',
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
  /** OPS124: the guided fix of "The App needs the new Actions permission". */
  permTitle: 'Give the App the Actions permission',
  permLead: (owner: string) =>
    `crsp needs the Actions permission, Read and write, on its GitHub App for ${owner}, to cancel and re-run jobs. GitHub asks for it in two places. Do step 1, then step 2, then check again. Nothing is lost if you stop in between.`,
  permStep1: "1. Change the App's permission",
  permStep1Text:
    'On the App page open Permissions & events. Under Repository permissions find Actions and choose Read and write. Press Save changes at the bottom.',
  permStep1Button: "Open the App's permissions",
  permStep2: '2. Accept it on the installation',
  permStep2Text:
    'The installation page shows a banner from GitHub: "Review request" with the App\'s new permission. Press Review request, then Accept new permissions.',
  permStep2Button: 'Open the installation',
  permStep3: '3. Check again',
  permStep3Text: 'crsp asks GitHub once more and tells you which step it still sees open.',
  permNewTab: 'Opens GitHub in a new tab.',
  permClose: 'Close',
  permDone: 'done',
  permMissing: 'open',
  permNotChanged:
    "GitHub still shows the App without Actions: Read and write. Step 1 is not done: on the App's permissions page choose Read and write for Actions and press Save changes.",
  permNotAccepted:
    'The App now asks for Actions, but the installation has not accepted it. Step 2 is not done: on the installation page press Review request, then Accept new permissions.',
  permPassed: 'The App has the Actions permission. The issue is gone.',
  permCheckFailed: (why: string) => `Could not check GitHub. ${why} Try again.`,
} as const;
