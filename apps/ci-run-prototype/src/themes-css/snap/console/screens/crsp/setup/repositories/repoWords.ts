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
    next ? `${done} of ${total} steps done. Next: ${next}.` : `All ${total} steps are done.`,
  stepsOptional: ' Rollout is optional.',
  jobsTopic: (jobs: number, set: number) =>
    jobs === 0
      ? 'No job is known yet. crsp learns them from the workflow files.'
      : `${jobs} ${jobs === 1 ? 'job' : 'jobs'} sized by crsp; ${set === 0 ? 'none' : set} set by hand.`,
  imageReading: 'Reading the image profile.',
  imageTopic: (profile: string, packages: number) =>
    packages === 0
      ? `${profile} profile, no extra packages.`
      : `${profile} profile, ${packages} extra ${packages === 1 ? 'package' : 'packages'}.`,
  policyAllDefault: 'Every setting is at its default.',
  policyChanged: (names: string[]) =>
    `${names.length} ${names.length === 1 ? 'setting differs' : 'settings differ'} from the default: ${names.join(', ')}.`,
  open: 'Open',
  // The sentence of the page, one source (stepsOf).
  offNow: 'Not using crsp yet: its jobs run on GitHub.',
  offLine: 'Turn the pool on for this repository. A review shows every change before it is made.',
  notScannedNow: 'The pool is on, but crsp has not read the workflow files yet.',
  waitingNow: (n: number) =>
    n === 1
      ? '1 job cannot start on crsp yet: it waits for a runner.'
      : `${n} jobs cannot start on crsp yet: they wait for a runner.`,
  switchNow: 'Some workflows still send their jobs to GitHub.',
  trialNow: (step: string) => `crsp is trying this repository. Rollout step: ${step}.`,
  runsNow: (systems: string) => `crsp runs this repository's ${systems} jobs.`,
  runsNowAny: "crsp runs this repository's jobs.",
  // Setup steps.
  stepsLead:
    'Do the steps in order. A step says what crsp does and what you do. A finished step stays here with its result.',
  stateDone: 'done',
  stateNow: 'now',
  stateLater: 'later',
  stateOptional: 'optional',
  poolTitle: 'Turn on the pool',
  poolWhat: 'crsp registers its runners with this repository and sets its runner variables.',
  poolYou: 'Press Turn on. A review shows every change before it is made.',
  poolDone: 'The pool is on for this repository.',
  poolNow: 'The pool is off for this repository.',
  scanTitle: 'Check what the jobs need',
  scanWhat: 'crsp reads the workflow files and lists the runner each job asks for.',
  scanYou:
    'Press Scan again after you change a workflow. Fix each row that is not ready: its next step is a button.',
  scanDone: 'Every job has a runner.',
  scanNever: 'Not read yet. Press Scan again below.',
  scanOpen: (n: number) =>
    n === 1 ? '1 job waits for a runner. Its next step is in the row.' : `${n} jobs wait for runners. Each next step is in its row.`,
  scanPaneTitle: 'What the scan found',
  switchTitle: 'Switch to crsp runners',
  switchWhat: 'crsp opens one pull request that changes each routed runs-on line to its own runner label.',
  switchYou: 'Open the pull request, then review and merge it on GitHub. crsp never merges.',
  switchDone: 'Every runs-on line already reaches crsp. Nothing to change.',
  switchChecks: 'Workflow file checks to fix',
  switchChecksLead: 'These checks of the workflow files fail. Fix them before you merge the pull request.',
  rolloutTitle: 'Roll out step by step',
  rolloutWhat: 'You move the repository one step at a time: Observe, Shadow, Canary, Live. Each move asks first.',
  rolloutYou: 'This step is optional. Press Go to Observe to try it, or leave it at No trial.',
  rolloutYouNow: 'Go on to the next step when it looks right, or go back.',
  rolloutNone: 'No rollout is under way. Jobs go where the workflows send them.',
  rolloutNow: 'A rollout is under way.',
  rolloutDone: 'Every job of this repository runs on the pool.',
  rolloutGuardrails: 'Guardrails to pass before Live',
  stepNeeds: 'Finish the steps above first.',
  // Jobs.
  howTitle: 'Where jobs run',
  sizesTitle: 'Job sizes',
  sizesLead:
    'crsp sizes each job by itself. Pick a size to override it; Automatic goes back to the size crsp finds.',
  sizeAuto: 'Automatic',
  sizeColumn: 'Size',
  jobColumn: 'Job',
  sizeNow: (size: string, cpu: number, mem: number, source: string) =>
    `${size}, CPU ${cpu}, memory ${mem}. ${source}`,
  sourceOverride: 'Set here.',
  sourceMeasured: 'Measured from past runs.',
  sourceScan: 'Guessed from the workflow file.',
  sourceScanLow: 'Guessed from the workflow file, low confidence.',
  sourceDefault: 'The default.',
  alsoInFile: (size: string) => `Also in .crsp.yml: ${size}.`,
  slotsTitle: 'Job slots',
  costLink: 'Open the cost table',
  costLead: 'The cost table is the guess crsp starts from.',
  // Image.
  profileTitle: 'Image profile',
  profileLead: 'The tools the pool image of this repository starts with.',
  profileDefault: 'Let crsp decide',
  profileNotice: (services: string) => services,
  packagesTitle: 'Extra packages',
  profileSaved: 'Image profile saved. The pool image builds again with its layers.',
  // Policy.
  policyRouting: 'Which jobs and how many',
  policySafety: 'Safety',
  policyPerJob: 'For each job',
  policyHosted: 'Hosted fallback',
  defaultScope: 'Default',
  labelsHelp: 'Change it only if your workflows ask for other labels. Separate labels with commas.',
  groupsHelp: 'Fill it in when an organization runner group must hold the runners.',
  maxHelp: 'Lower it to keep one repository from taking every machine.',
  priorityHelp: 'Raise it for a repository whose jobs must start first when jobs wait.',
  forksHelp: 'Leave it off unless you trust the people who open pull requests from forks.',
  dbHelp: 'Turn it on only if the tests need their own database. It is removed when the job ends.',
  cachesHelp: 'Turn it on to keep tools and build output between jobs. Only this repository uses that container.',
  hostedHelp: 'Waiting costs nothing. Choose GitHub-hosted only if a job must never wait.',
  capHelp: '0 means no cap. Once the cap is reached this month, jobs wait again.',
  none: 'none',
  off: 'Off',
  on: 'On',
  noCap: '0 (no cap)',
  waitDefault: 'Wait for a crsp machine',
  hostedLabelDefault: (os: string) => `${os}-latest`,
} as const;

/** The address of one tab of a repository's page: `?tab=` names it, Overview has none. */
export const repoTabPath = (fullName: string, tab: RepoTab): string =>
  tab === 'overview' ? `/pool/repositories/${fullName}` : `/pool/repositories/${fullName}?tab=${tab}`;
