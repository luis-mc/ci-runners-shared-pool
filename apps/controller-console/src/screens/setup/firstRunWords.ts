// LOOK416 (F1, F2, F5, owner D802), LOOK446 (owner feedback 414; D812, D813, D814): the words of the First run checklist and of its guide bar. Each one is in
// the design system's `next-version/content.md`, section "First run words, LOOK416" and "First run checklist and guide bar, LOOK446".
export const FIRST_RUN_WORDS = {
  consentTitle: 'Before you connect',
  usePc: 'Use this PC for CI too',
  usePcHelp: 'crsp uses part of this PC for CI. You can change the share on its page.',
  scan: 'Look for other computers on my network',
  scanHelp: 'crsp only looks. Nothing is installed on a computer until you pick it.',
  // LOOK446: the checklist, three lines.
  lineConnect: 'Connect GitHub',
  lineMachines: 'Add machines',
  lineRepo: 'Turn on a repository',
  stepNames: ['Connect GitHub', 'Add machines', 'Turn on a repository'],
  stepOf: (n: number, name: string) => `Step ${n} of 3: ${name}.`,
  allDone: 'All 3 steps are done. Your pool is ready.',
  waitsFor: (line: string) => `This waits for ${line}.`,
  signInLead: 'Sign in with GitHub to go on.',
  signIn: 'Sign in with GitHub',
  machinesLead:
    'Add the computers that run your jobs. This PC is in the list already, if you chose that.',
  addMachine: 'Add a machine',
  onlyThisPc: 'I only use this PC',
  saving: 'Saving',
  machinesDone: 'A machine is in the pool.',
  repoLead: 'Pick the repository whose jobs crsp runs.',
  turnOn: 'Turn on a repository',
  repoDone: 'The pool is on for the repositories you picked.',
  connectDone:
    'GitHub is connected. Pick the repositories crsp may see on GitHub’s page. All is fine; you turn each one on here.',
  goOn: 'Go on',
  // LOOK446: the guide bar on the pages of the app while First run is not finished.
  guide: (n: number, what: string) => `First run: step ${n} of 3, ${what}.`,
  guideConnect: 'connect GitHub',
  guideMachine: 'add a machine',
  guideRepo: 'turn on a repository',
  guideRepoWait: 'turn on a repository, when a machine is Ready',
  guideOpenChecklist: 'Open the checklist',
} as const;
