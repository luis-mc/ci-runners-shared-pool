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
  /** D756: the red issues are "to fix"; warnings follow on their own. */
  status: (fix: number, pass: number, warnings = 0) =>
    `${fix ? `${fix} to fix` : 'Nothing to fix'}${warnings ? `, ${warnings} ${warnings === 1 ? 'warning' : 'warnings'}` : ''}, ${pass} pass`,
  passing: 'Passing',
  suggestionsLine: (n: number, min: number) =>
    `${n} ${n === 1 ? 'suggestion' : 'suggestions'} could save ${min} min a week`,
  groupPass: (group: string, n: number) => `${group} ${n} pass`,
  runAgain: 'Run checks again',
  runFirst: 'Run checks',
  checking: 'Checking',
  noRun: 'No check has run yet.',
  check: 'What it checks',
  fact: 'Now',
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
  checkAgain: 'I did this, check again',
  ready: 'Get this machine ready',
  /** CRSP763 (prototype `ready6.tsx`): the Done primary of the wizard inside Doctor; the checks run again. */
  readyDone: 'Back to Doctor',
  cause: 'Caused by',
  help: 'Help',
  guide: 'Open the guide',
  viewer: 'Admins only.',
  confirmCancel: 'Cancel',
  lastCheck: 'Last full check',
  more: 'More',
  webhookAddress: 'Webhook address',
  webhookMode: 'Events',
  webhookOn: 'webhooks on, polling every 15 s as a fallback',
  webhookOff: 'webhooks off, polling every 15 s',
  webhookFailing: 'webhooks failing, polling every 15 s until they answer',
  notSet: 'not set',
  leftoverDone: (n: number) => `The ${n} leftovers are handled.`,
  /** The count words of the page header's title line. */
  toFixCount: 'to fix',
  passCount: 'pass',
  warningCount: (n: number) => (n === 1 ? 'warning' : 'warnings'),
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
    'Opens the page on GitHub where you allow the App this permission. You approve it there once; then check again.',
} as const;
