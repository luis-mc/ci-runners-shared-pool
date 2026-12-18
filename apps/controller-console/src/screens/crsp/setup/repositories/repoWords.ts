// LOOK397 (owner D726): the words of the repository page in tabs (Overview, Setup steps, Jobs, Image, Policy). Every word here is in
// `docs/design-system/next-version/content.md` ("Repository page words, LOOK397"); a new word is added to both.
export const REPO_TABS = ['overview', 'steps', 'jobs', 'image', 'policy'] as const;
export type RepoTab = (typeof REPO_TABS)[number];

export const REPO_TAB_WORDS = {
  label: 'Repository sections',
  overview: 'Overview',
  steps: 'Setup steps',
  jobs: 'Jobs',
  image: 'Image',
  policy: 'Policy',
} as const;

export const REPO_WORDS = {
  // Overview.
  nowTitle: 'Now',
  nextStep: (title: string) => `Next step: ${title}.`,
  allDone: 'Nothing is left to do.',
  topicsTitle: 'Topics',
  factsTitle: 'Facts',
  stepsTopic: (done: number, total: number, next: string | undefined) =>
    next
      ? `${done} of ${total} steps done. Next: ${next}.`
      : `All ${total} steps are done.`,
  jobsTopic: (jobs: number, set: number) =>
    jobs === 0
      ? 'No job is known yet. crsp learns them from the workflow files.'
      : `${jobs} ${jobs === 1 ? 'job' : 'jobs'} sized by crsp; ${set === 0 ? 'none' : set} set by hand.`,
  imageReading: 'Reading the image.',
  imageTopic: (layers: number) =>
    `${layers} ${layers === 1 ? 'layer' : 'layers'}, detected from the repository. Read only.`,
  policyAllDefault: 'Every setting is at its default.',
  policyChanged: (names: string[]) =>
    `${names.length} ${names.length === 1 ? 'setting differs' : 'settings differ'} from the default: ${names.join(', ')}.`,
  open: 'Open',
  // The sentence of the page, one source (stepsOf).
  offNow: 'Not using crsp yet: its jobs run on GitHub.',
  offLine:
    'Turn the pool on for this repository. A review shows every change before it is made.',
  notScannedNow: 'The pool is on, but crsp has not read the workflow files yet.',
  waitingNow: (n: number) =>
    n === 1
      ? '1 job cannot start on crsp yet: it waits for a runner.'
      : `${n} jobs cannot start on crsp yet: they wait for a runner.`,
  switchNow: 'Some workflows still send their jobs to GitHub.',
  // LOOK418 (F9, D779): an open issue is part of the one sentence; the pull request of Turn on has its own state.
  issuesNow: (what: readonly string[]) =>
    what.length === 1
      ? `1 thing needs you: ${what[0]}.`
      : `${what.length} things need you: ${what[0]} and ${what.length - 1} more.`,
  issueFix: 'Fix',
  // LOOK418 (F13, D776 to D781, D798, D799): the Policy tab says facts and keeps two overrides in a row menu.
  policyFair: 'Fair share',
  policyFact: 'Fact',
  policyFacts: 'How the jobs run',
  policyOverrideMenu: 'Override',
  policyMaxName: 'Maximum parallel jobs',
  policyPriorityName: 'Priority',
  policyOverrideMax: 'Override parallel jobs',
  policyOverridePriority: 'Override priority',
  policyMaxRow: (n: number, same: boolean) =>
    same
      ? 'Maximum parallel jobs: the pool shares its machines fairly between repositories.'
      : `Maximum parallel jobs: ${n} (your override).`,
  policyPriorityRow: (n: number, same: boolean) =>
    same
      ? 'Priority: the same as the other repositories.'
      : `Priority: ${n} (your override).`,
  factForks:
    'Pull requests from forks run on GitHub-hosted runners, never on your machines.',
  factDb: 'A database for each job: a job gets its own when its workflow asks for one.',
  factCaches: 'Caches: crsp keeps them for you where it is safe. Nothing to set.',
  factSecrets:
    'Secrets stay in GitHub. Each job receives them when it starts, and they are gone when it ends.',
  issueNext: 'Next step: fix what needs you.',
  stepsTopicIssues: (n: number) => `${n} ${n === 1 ? 'issue is' : 'issues are'} open.`,
  prOpenNow: (n: number) =>
    `Pull request #${n} is open: merge it on GitHub so its jobs reach crsp.`,
  prOpenLine: (n: number) =>
    `Pull request #${n} is open on GitHub. Merge it; crsp never merges.`,
  prMergedLine: (n: number) => `Pull request #${n} merged`,
  prMergedDetail: (n: number) =>
    `Pull request #${n} changed the runs-on lines to crsp's labels, and it is merged.`,
  prMergeTitle: 'Merge the pull request',
  prOpenOnGithub: 'Open it on GitHub',
  runsNow: (systems: string) => `crsp runs this repository's ${systems} jobs.`,
  runsNowAny: "crsp runs this repository's jobs.",
  // Setup steps (LOOK411): a done step is one line, only a step that needs the person is a box.
  allSet: 'Set up. Nothing to do.',
  show: 'Show',
  seeJobs: 'See jobs',
  tipLabel: '?',
  stateDone: 'done',
  stateNow: 'now',
  stateLater: 'later',
  poolDoneLine: 'Pool on',
  scanDoneLine: (jobs: number) =>
    jobs === 1
      ? '1 job, it has a runner'
      : jobs === 0
        ? 'No job asks for a runner'
        : `${jobs} jobs, all have a runner`,
  switchDoneLine: 'runs-on reaches crsp',
  poolTip:
    'crsp registers its runners with this repository and sets its runner variables. Press Turn on; a review shows every change before it is made.',
  scanTip:
    'crsp reads the workflow files and lists the runner each job asks for. Press Scan again after you change a workflow. Fix each row that is not ready: its next step is a button.',
  switchTip:
    'crsp opens one pull request that changes each routed runs-on line to its own runner label. Review and merge it on GitHub; crsp never merges.',
  poolTitle: 'Turn on the pool',
  poolDone: 'The pool is on for this repository.',
  poolNow: 'The pool is off for this repository.',
  scanTitle: 'Check what the jobs need',
  scanDone: 'Every job has a runner.',
  scanNever: 'Not read yet. Press Scan again below.',
  scanOpen: (n: number) =>
    n === 1
      ? '1 job waits for a runner. Its next step is in the row.'
      : `${n} jobs wait for runners. Each next step is in its row.`,
  scanPaneTitle: 'Jobs without a runner',
  needsTitle: 'What the jobs need',
  switchTitle: 'Switch to crsp runners',
  switchDone: 'Every runs-on line already reaches crsp. Nothing to change.',
  switchChecks: 'Workflow file checks to fix',
  switchChecksLead:
    'These checks of the workflow files fail. Fix them before you merge the pull request.',
  stepNeeds: 'Finish the steps above first.',
  // Jobs.
  sizesTitle: 'Job sizes',
  sizesLead:
    'crsp sizes each job by itself. Change a size from the menu on its row only when crsp is wrong; Automatic goes back to the size crsp finds.',
  sizeChange: 'Change size',
  sizeAuto: 'Automatic',
  sizeColumn: 'Size',
  jobColumn: 'Job',
  sizeNow: (size: string, cpu: number, mem: number, source: string) =>
    `${size} · CPU ${cpu}, memory ${mem} · ${source}`,
  sourceOverride: 'set here',
  sourceMeasured: 'measured from past runs',
  sourceScan: 'guessed from the workflow file',
  sourceScanLow: 'guessed from the workflow file, low confidence',
  sourceDefault: 'the default',
  alsoInFile: (size: string) => `also in .crsp.yml: ${size}`,
  costLink: 'Open the cost table',
  costLead: 'The cost table is the guess crsp starts from.',
  // Image (LOOK411, D765): read only, one row per layer.
  imageTitle: 'What the image holds',
  imageLead:
    'crsp detects these from the repository. When a job fails for a missing tool, crsp adds the package and reruns the job once by itself.',
  layerColumn: 'Layer',
  layerDetected: (profile: string) => `Detected from the repository: ${profile}.`,
  layerPicked: (profile: string) => `Picked profile: ${profile}.`,
  addsColumn: 'Adds',
  whyColumn: 'Why',
  historyTitle: 'History',
  historyWhen: 'When',
  historyWhat: 'What happened',
  // Policy.
  policyRouting: 'Which jobs and how many',
  policySafety: 'Safety',
  policyPerJob: 'For each job',
  policyHosted: 'When no crsp machine can take these jobs',
  openMachines: 'Open Machines',
  policyHostedPool:
    'Every repository follows the pool. Where jobs go, when, and how much money each place may spend is set once for all repositories.',
  policyHostedLink: 'Open Where jobs run',
  defaultScope: 'Default',
  labelsHelp:
    'Change it only if your workflows ask for other labels. Separate labels with commas.',
  groupsHelp: 'Fill it in when an organization runner group must hold the runners.',
  maxHelp: 'Lower it to keep one repository from taking every machine.',
  priorityHelp: 'Raise it for a repository whose jobs must start first when jobs wait.',
  forksHelp:
    'Leave it off unless you trust the people who open pull requests from forks.',
  dbHelp:
    'Turn it on only if the tests need their own database. It is removed when the job ends.',
  cachesHelp:
    'Turn it on to keep tools and build output between jobs. Only this repository uses that container.',
  none: 'none',
  off: 'Off',
  on: 'On',
} as const;

/** The address of one tab of a repository's page: `?tab=` names it, Overview has none. */
export const repoTabPath = (fullName: string, tab: RepoTab): string =>
  tab === 'overview'
    ? `/pool/repositories/${fullName}`
    : `/pool/repositories/${fullName}?tab=${tab}`;

/** The pool's page for where jobs run (D737). The Where jobs run tab (T2) is not built yet, so this is the pool configuration; it becomes `/pool/configuration/where` when that tab joins. */
export const WHERE_PATH = '/pool/configuration';
