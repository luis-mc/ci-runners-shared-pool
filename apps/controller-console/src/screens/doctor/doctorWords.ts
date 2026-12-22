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
  /** LOOK493: issues first (to fix = the rows of the To fix tab), then the checks by their level; each equals its tab. */
  status: (fix: number, failed: number, warnings: number, passed: number, other = 0) =>
    `${fix ? `${fix} to fix` : 'Nothing to fix'} · ${failed} failed · ${warnings} ${warnings === 1 ? 'warning' : 'warnings'} · ${passed} pass${other > 0 ? ` · ${other} other` : ''}`,
  /** The line over a list of checks: its own counts of checks, not of issues. */
  checksCounts: (failed: number, warnings: number, passed: number) =>
    `${failed} failed · ${warnings} ${warnings === 1 ? 'warning' : 'warnings'} · ${passed} passed`,
  /** LOOK493: the five tabs, the label of each with its count after the name (To fix names its count only above 0). */
  tabLabel: 'Doctor',
  tabToFix: (n: number) => (n > 0 ? `To fix ${n}` : 'To fix'),
  tabChecks: (n: number) => `Checks ${n}`,
  tabFailed: (n: number) => `Failed ${n}`,
  tabWarnings: (n: number) => `Warnings ${n}`,
  tabOk: (n: number) => `OK ${n}`,
  noneFailed: 'No check failed.',
  noneWarning: 'No check gives a warning.',
  noneOk: 'No check passed yet.',
  nothingToFix: 'Nothing to fix. Every check passes or only gives a note.',
  colChecked: 'Last checked',
  colStatus: 'Status',
  colArea: 'Area',
  colItem: 'Machine or item',
  colIssue: 'Issue',
  seeIssue: 'See issue',
  checksCaption: 'All checks',
  checksTabNote:
    'Every check crsp runs, each with its last status and the time it ran. While a run is going, each row shows its own state.',
  failedTabNote:
    'The checks that failed, each with its own result. The To fix tab says what to do.',
  warningsTabNote:
    'The checks that give a warning. Nothing stops, but each needs a look.',
  okTabNote: 'The checks that passed at the last run.',
  lastRun: (at: string) => (at ? `Last run ${at}` : 'Last run: none yet'),
  pass: 'pass',
  warn: 'warning',
  fail: 'failed',
  failedCount: 'failed',
  runAgain: 'Run checks again',
  runFirst: 'Run checks',
  checking: 'Checking',
  /** LOOK492: the checking state. The count is the button's busy word, the header of the progress and the status line. */
  checkingCount: (done: number, total: number) => `Checking ${done} of ${total}`,
  checkingStart: 'Starting the checks',
  stop: 'Stop checking',
  stopping: 'Stopping',
  /** The line that says why the button is locked and what the run waits for. */
  keepsOld: (at: string) =>
    at
      ? `Each check keeps its result of ${at} until its new result arrives.`
      : 'Each result appears as its check ends.',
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
  /** LOOK496: one count, the findings: the sum of the header's counts and the number on the Checks tab. */
  finished: (results: number, at: string, secs: number) =>
    `Checked at ${at}, in ${secs} s: ${results} results.`,
  noResultYet: 'no result yet',
  noRun: 'No check has run yet.',
  check: 'What it checks',
  fact: 'Result',
  severity: 'Level',
  what: 'Problem',
  why: 'Why',
  does: 'Fix does',
  /** CRSP763 (CRSP760 `saw`): what crsp measured. */
  saw: 'crsp saw',
  /** CRSP763 (CRSP760 `affects`): the repositories a problem blocks. */
  blocks: 'Blocks',
  target: 'Target',
  admin: 'Needs an admin',
  adminYes: 'yes, on that machine',
  adminNo: 'no',
  command: 'Command',
  byHand: "I'll do it myself",
  checkAgain: 'Try again',
  checkNow: 'Try again',
  ready: 'Get this machine ready',
  /** CRSP763 (prototype `ready6.tsx`): the Done primary of the wizard inside Doctor; the checks run again. */
  readyDone: 'Back to Doctor',
  cause: 'Caused by',
  help: 'Help',
  guide: 'Open the guide',
  viewer: 'Admins only.',
  confirmCancel: 'Cancel',
  leftoverDone: (n: number) => `The ${n} leftovers are handled.`,
  /** The count words of the page header's title line. */
  toFixCount: 'to fix',
  passCount: 'pass',
  /** LOOK496: the notes and the checks that did not apply, so the header adds up to the Checks tab. */
  otherCount: 'other',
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
  /** LOOK237: the row of a group acts on all its members; a fix that is done leaves its result; a problem with no fix opens its place. */
  fixMany: (label: string, n: number) => `${label} ${n}`,
  fixDone: (title: string, message: string) =>
    message ? `${title}: fixed. ${message}` : `${title}: fixed.`,
  openPlace: (page: string) => `Open ${page}`,
  /** LOOK493: a problem that many repositories share is one row; the list of them opens under it. */
  affects: 'Repositories',
  openRunners: (machine: string) => `Open ${machine} runners`,
  members: 'Together',
  memberCount: (n: number) => `${n} problems in this row.`,
  /** LOOK241: a missing App permission is granted on GitHub; the row opens that page, then checks again. */
  allowPermission: (permissions: readonly { name: string; level: string }[]) => {
    const [one, ...rest] = permissions;
    if (!one) return 'Allow the permission';
    if (rest.length > 0) return `Allow ${permissions.length} permissions`;
    const words = one.name.replace(/_/g, ' ');
    return `Allow ${words.charAt(0).toUpperCase()}${words.slice(1)} ${one.level}`;
  },
  allowDoes:
    'Opens the two GitHub pages where you allow the App this permission. crsp checks GitHub by itself and shows done here.',
  /** OPS124, LOOK493: the guided fix of "The App needs the new Actions permission". Two steps, then crsp waits and checks by itself. */
  permFix: 'Give the App the permission',
  permTitle: 'Give the App the Actions permission',
  permLead: (owner: string) =>
    `crsp needs the permission "Actions: Read and write" on its GitHub App for ${owner}, to cancel and re-run jobs. GitHub asks for it in two places. Do step 1, then step 2. crsp checks GitHub by itself every few seconds and shows done here; you press nothing to check.`,
  permStep1: "1. Change the App's permission",
  permStep1Text:
    'On the App\'s Permissions page, expand "Repository permissions", set Actions to "Read and write", then press Save changes at the bottom.',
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
  permWaiting1: 'Waiting for GitHub to show Actions: Read and write on the App (step 1).',
  permWaiting2:
    'Waiting for GitHub to show the new permission accepted on the installation (step 2).',
  permWaitRow1: 'Waiting for step 1: App permission',
  permWaitRow2: 'Waiting for step 2: accept it',
  permChecking: 'Checking GitHub',
  permPassed: 'The App has the Actions permission. The issue is gone.',
  permCheckFailed: (why: string) => `Could not check GitHub. ${why} crsp tries again.`,
} as const;
