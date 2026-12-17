// LOOK390 (D697 to D709): the words of the Sign in, Open on that computer, Review, Get ready and Check steps of Add a machine
// and of the page the join link opens (content.md, Add a machine join words).
import type { JoinTableLabels } from '@crsp/ui';
import type { OsName } from './addApi';

export const JOIN_WORDS = {
  // Steps
  stepSignIn: 'Sign in',
  stepOpen: 'Open on that computer',
  stepReady: 'Get ready',
  stepCheck: 'Check',
  guideSignIn: 'Sign in once so crsp can install its agent. Nothing is installed yet.',
  guideOpen: 'This machine has no remote sign-in. You open a short link on it. Nothing is installed yet.',
  guideReview: 'Check what crsp will do on the machine, then go on.',
  guideLink: 'crsp waits for the link to be opened on the machine and for its agent to join.',
  guideReady: 'crsp sets up what the runners need on the machine. It never restarts the machine by itself.',
  guideCheck: 'crsp proves the machine works: a self-test, then one real job from GitHub.',

  // Sign in (D697, D699)
  signInPane: 'Sign in over SSH',
  host: 'Host',
  hostHelp: 'The address of the machine. It is filled in from the scan.',
  user: 'User',
  userHelp: 'An account on the machine that may use sudo (an administrator on Windows).',
  userHelpProxmox: 'An account on the machine that may use sudo. On a Proxmox container this is usually root.',
  how: 'Sign in with',
  howPassword: 'User and password',
  howKey: 'Key file',
  password: 'Password',
  passwordOf: (user: string) => (user.trim() ? `Password of ${user.trim()}` : 'Password of this user'),
  passwordHelp: 'Kept in memory for this join only, used for sudo too, never stored.',
  sudoDifferent: 'Sudo asks for a different password',
  sudoPassword: 'Sudo password',
  sudoPasswordHelp: 'Only for this join. Never stored or logged.',
  port: 'SSH port',
  portHelp: '22 unless the machine uses another port.',
  keyHelp: 'Paste the content of the private key file. crsp uses it once for this join and never keeps it.',
  hostKeyChecked: 'crsp checked that this is the same computer it found (host key unchanged).',
  hostKeyChanged: (name: string) => `${name} answers with a different host key than when it was found. It may be another computer, or it was reinstalled. Nothing was sent to it.`,
  rescan: 'Rescan',
  rescanBusy: 'Scanning',
  signingIn: 'Signing in',
  problemUser: 'Enter the user name.',
  problemPassword: 'Type the password.',
  problemKey: 'Paste the key file.',
  problemSudo: 'Type the sudo password.',
  problemHost: 'Enter the host name or address.',
  problemName: 'Name the machine.',
  failedSsh: (why: string) => `Could not sign in over SSH. ${why}`,

  // Open on that computer (D698)
  openLead: (name: string) =>
    `Open a short link on ${name}. The page there gives you the installer; you run it and approve the administrator prompt once.`,
  nameLabel: 'Machine name',
  nameHelp: 'The name the machine will have in the pool. The page on it shows this name.',
  systemLabel: 'System',
  otherWays: 'Other ways',
  waysLabel: 'How it joins',
  waySsh: 'Sign in over SSH',
  wayLink: 'Open on that computer',
  wayCommand: 'Copy a command',
  wayInstaller: 'Installer file',

  // Review
  reviewMachine: 'Machine',
  reviewSystem: 'System',
  reviewInstaller: 'Installer',
  installerValue: (system: string, arch: string, version: string) => `crsp agent ${version} for ${system} ${arch}`,
  reviewHow: 'How it joins',
  reviewRunners: 'Runner types',
  reviewActions: 'What crsp does with admin rights',
  reviewController: 'Controller fingerprint',
  // LOOK423 (R3-8): no "as <user>" while the user is not typed yet.
  howSsh: (user: string, host: string) => (user.trim() ? `Over SSH as ${user.trim()} on ${host}` : `Over SSH on ${host}`),
  howLink: 'A short link you open on the machine',
  howCommand: 'A command you copy to the machine',
  howInstaller: 'An installer file you copy to the machine',
  leaves: (name: string) => `Nothing stays on ${name} but the crsp agent.`,
  // LOOK417 (D780, D781): Review is facts only, shown inside the sign-in step. crsp decides what the machine runs.
  reviewRuns: 'Runs',
  runsOf: (os: OsName): string =>
    os === 'windows'
      ? 'Windows jobs; Linux jobs in fresh containers (WSL 2)'
      : os === 'macos'
        ? 'macOS jobs in Tart VMs, 2 at a time'
        : 'Linux jobs in fresh containers',
  start: { ssh: 'Connect and install', link: 'Make the link', command: 'Get the command', installer: 'Download the installer' },

  // Open: waiting (D698, D708)
  linkPane: 'Link to open on the machine',
  linkLabel: 'Link',
  linkSteps: (name: string) => [
    `On ${name}, open the link in a browser. You can copy it and send it on.`,
    'The page offers the installer for that machine. Download it and run it.',
    'Approve the administrator prompt once.',
    'Wait. This page turns green by itself when the machine has joined.',
  ],
  waitsFor: 'Waiting for the machine',
  expires: 'Link works for',
  // LOOK423 (R3-1): how long the link or code lasts is said once, as a fact; no countdown that reads as a wait.
  lasts: '15 minutes, once',
  codeLasts: 'Works once, for 15 minutes',
  fingerprint: 'Controller fingerprint',
  fingerprintHelp: 'The installer checks this fingerprint. The same short form shows on the page you open on the machine, so you can compare them.',
  makingLink: 'Making the link.',
  fingerprintShort: (f: string) => f,

  // The page the link opens
  pageTitle: (name: string, controller: string) => `Add ${name} to the ${controller} pool`,
  pageLead: 'This page needs no sign-in. It gives you the installer for this computer.',
  pageDetected: (system: string) => `This computer looks like ${system}.`,
  pageDownload: (file: string) => `Download ${file}`,
  pageDownloaded: (file: string) => `${file} is saved. Run it and approve the administrator prompt once. The controller page moves on by itself.`,
  pageOther: 'Another system',
  pageOtherHelp: 'If the page read this computer wrongly, pick the right installer.',
  pageCert: 'Your browser may warn that this address has no trusted certificate. That is expected here: it is the controller on your own network. Go on once.',
  pageCheck: (fp: string) => `The installer checks the controller's fingerprint ${fp}. It is the same one the wizard shows.`,
  pageExpired: 'This link has expired. Make a new one in Add a machine on the controller.',
  pageGone: 'This link is not known to the controller.',
  pageWhat: 'What the installer does',

  // Done (LOOK391): what is set up by Get ready, and the one next step per system.
  doneSetBy: 'Set up by crsp',
  doneInstalled: (what: string) => what,
  // LOOK421 (N10): a Proxmox setting crsp only checks.
  doneChecklabel: 'Checked',
  doneCheckedVm: 'processor type host',
  doneCheckedContainer: 'Nesting and keyctl are on',
  // LOOK421 (N12): the container refuses root with a password.
  rootRefused: 'Root sign-in with a password is off in this container.',
  rootRefusedKey: 'Use a key file',
  rootRefusedLink: 'Open a link on it',
  // LOOK417 (F3): a machine that joined seconds ago has an estimate, never a measured budget.
  doneRuns: 'Runs',
  doneShare: 'Share for CI',
  // LOOK423 (R3-7): the same words and numbers as the CI budget column of Setup > Machines (one source: budgetText).
  doneShareValue: (budget: string) => `${budget}. An estimate until 24 hours of use`,
  doneShareHelp: 'You change the share on the machine page.',
  doneLinuxFresh: (name: string) =>
    `Linux jobs can run on ${name} now: each starts in a fresh container. There is nothing else to set up.`,
  doneLinuxKept: (name: string) => `1 Linux runner is ready on ${name}.`,
  openMachine: 'Open the machine',
  addAnother: 'Add another machine',

  // LOOK423 (R3-1, D807): the machines table of Add machines. Every machine goes on joining in the background; a row that needs the person
  // has its own button.
  tableCaption: 'Machines in the pool',
  colName: 'Machine',
  colState: 'State',
  colNow: 'What is happening',
  stateJoining: 'Joining',
  stateNeedsYou: 'Needs you',
  stateReady: 'Ready',
  rowThisPc: 'In the pool',
  rowReady: (name: string) => `${name} is in the pool and passed its check.`,
  rowJoining: (name: string) => `${name} is joining the pool.`,
  // LOOK425 (R4-1): while a link waits, the row says to open it now: the VM's own setup is the long part and goes on by itself.
  rowOpenLink: (name: string, url: string) =>
    `Open ${url} on ${name} now. Its setup takes about 5 minutes and goes on by itself. You can add the others and turn on repositories meanwhile.`,
  copyLink: 'Copy link',
  rowSetupFailed: 'The setup stopped.',
  rowLinkExpired: (name: string) => `The link ran out before ${name} joined. Add it again.`,
  rowCodeExpired: (name: string) => `The join code ran out before ${name} joined. Add it again.`,
  tableLead: 'Machines go on joining while you add the next one. A machine that needs you has its button in its row.',
  rowAction: 'Next step',

  // Get ready (D706)
  readyLead: (name: string) => `${name} needs a little setup before its runners can work.`,
  readyNone: (name: string) => `Nothing to set up on ${name}. Everything its runners need is there.`,
  readyTable: 'What the runners need',
  need: 'Needs',
  state: { ready: 'Ready', missing: 'Missing', installing: 'Installing', needs_restart: 'Needs a restart', failed: 'Failed' },
  // LOOK391: what each item installs, its steps with the time they took, the output, and a failure that names its step.
  fromLine: (from: string, version: string | undefined) => (version ? `${from}. Version ${version}.` : `${from}.`),
  stepDone: (s: number) => `Done, ${s} s`,
  stepRunning: (s: number) => `Running, ${s} s`,
  stepWaiting: 'Waiting',
  stepFailed: (s: number) => `Failed after ${s} s`,
  // LOOK423 (R3-1): no estimate of the time left until it is measured; only the seconds so far.
  timeLine: (elapsed: number) => `${elapsed} s so far.`,
  itemFailed: (step: string, reason: string) => `Stopped at "${step}". ${reason}`,
  tryAgain: 'Try again',
  tryAgainBusy: 'Trying again',
  showOutput: 'Show the output',
  outputLabel: 'The last lines of the install output',
  readyNothing: (name: string) => `Nothing needs installing on ${name}. Everything its jobs need is there.`,
  // LOOK391 (D711): the container question is asked on Review, before anything is installed.
  dockerToo: 'Install Docker too, for jobs that use containers',
  dockerTooHelp: 'Docker is optional when Linux jobs keep a runner on the machine. It stays off unless a job asks for it.',
  actionDocker: (os: OsName) =>
    os === 'windows'
      ? 'Install WSL 2 and Docker Engine in it, if they are not there. Get ready does this after the join.'
      : 'Install Docker Engine from download.docker.com, if it is not there. Get ready does this after the join.',
  runnersKept: 'A Linux runner on the machine',
  runnersNone: 'Windows jobs only',
  install: 'Install for me',
  installBusy: 'Installing…',
  notNow: 'Not now',
  restartNeeded: (name: string) => `${name} must restart to finish. crsp never restarts it by itself.`,
  signedIn: (who: string) => `${who} is signed in on it. A restart closes what they have open.`,
  restartNow: 'Restart now',
  restartBusy: 'Restarting',
  later: 'Later',
  restarting: (name: string) => `Restarting ${name}. This page goes on by itself when it is back.`,
  laterNote: (name: string) => `Restart ${name} when it suits you. Its Linux containers work only after that.`,
  skippedNote: (name: string) => `Not set up. ${name} joined the pool, but its runners may not work until the setup is done.`,
  installing: (name: string) => `Installing on ${name}`,
  stoppedAfterJoin: 'Stopped. The machine joined the pool. Its setup was left as it is.',

  // Check (D707)
  checkLead: 'crsp ran a short self-test on the machine. Then GitHub runs one real job on it.',
  checkRunning: (name: string) => `Checking ${name}`,
  checkAgent: 'The agent is connected',
  checkRunner: 'A runner is registered with GitHub',
  checkTiny: 'A tiny job ran on the machine',
  checkReal: 'A real GitHub job ran on the machine',
  checkJobLink: 'Open the job',
  checkJobWhy: (repo: string) => `crsp ran its check workflow in ${repo}. The job goes to the new machine only.`,
  checkFailed: (why: string) => `The check did not pass. ${why}`,
  checkAgain: 'Check again',
  // LOOK423 (R3-9): names for controls that had none.
  otherWaysName: 'Other ways to join',
  portName: 'SSH port',
  // LOOK417 (D801): the one Proxmox setting a guest needs, and the check that finds it missing.
  proxContainerItem: 'Docker can run in this container',
  proxContainerFix: 'Turn on Nesting and keyctl for this container in Proxmox (Options > Features), then press Check again.',
  proxVmItem: 'Windows can run virtual machines here',
  proxVmFix: "Set the VM's processor type to host in Proxmox (Hardware > Processors), restart the VM, then press Check again.",
  checkAgainBusy: 'Checking',
  checkPassed: 'The self-test and the GitHub job both passed.',

  // Done
  doneChecked: (name: string) => `${name} joined the pool and passed its check.`,
} as const;

export const OS_NAMES: Record<OsName, string> = { linux: 'Linux', macos: 'macOS', windows: 'Windows' };

/** The words of the shared JoinTable, "Machines in the pool" (D807). */
export const JOIN_TABLE_LABELS: JoinTableLabels = {
  caption: JOIN_WORDS.tableCaption,
  colName: JOIN_WORDS.colName,
  colState: JOIN_WORDS.colState,
  colNow: JOIN_WORDS.colNow,
  rowAction: JOIN_WORDS.rowAction,
  stateJoining: JOIN_WORDS.stateJoining,
  stateNeedsYou: JOIN_WORDS.stateNeedsYou,
  stateReady: JOIN_WORDS.stateReady,
  actions: {
    check_again: JOIN_WORDS.checkAgain,
    restart_now: JOIN_WORDS.restartNow,
    try_again: JOIN_WORDS.tryAgain,
    copy_link: JOIN_WORDS.copyLink,
  },
};
