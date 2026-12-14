// CRSP734 (prototype `SETUP_WORDS`): the words of Setup > Repositories and its two short wizards. Every word here is in
// `docs/design-system/next-version/content.md` ("Setup repositories words"); a new word is added to both.
export const SETUP_WORDS = {
  addTitle: 'Add a repository',
  addLead:
    'crsp opens a pull request that points its workflows at the pool. You merge it.',
  addRepo: 'Repository',
  addStart: 'Add repository',
  addNone: 'Every repository the crsp App sees is on the pool.',
  addGuide: 'Pick the repository. Nothing changes until you press Add.',
  addDone: 'is on the pool.',
  addMissing: 'Missing one?',
  removeTitle: 'Turn off a repository',
  removeLead:
    'Its jobs stop using your machines. You merge the pull request that puts its workflows back.',
  removeStart: 'Turn off repository',
  removeFacts:
    'Its jobs go back to GitHub-hosted runners. The pool keeps its other repositories. You can turn it on again.',
  removeGuide: 'Nothing changes until you press Turn off.',
  removeDone: 'is off the pool.',
  removeNotOn: 'This repository is not on the pool.',
  stoppedNote: 'Stopped. What finished stays; Continue picks up where it stopped.',
  failedNote: 'Nothing else was changed. Try again runs the work again.',
  pausedNote: 'Lost touch with crsp. Continue reads the work again.',
  reloadNote: 'Finished earlier. This is what the log kept.',
  cancel: 'Cancel',
  back: 'Back to repositories',
  continue: 'Continue',
  logEmpty: 'No log yet: nothing has started.',
  planStep: 'Plan the change',
  planLine: 'Reading the repository and planning what changes.',
  noPr: 'The pull request is not part of this log. Open it from the repository page.',
  // The list.
  listTitle: 'Repositories',
  search: 'Search repositories',
  stateNeeds: 'Needs you',
  stateUsing: 'Using the pool',
  stateOff: 'Not using the pool',
  fix: 'Fix',
  turnOn: 'Turn on',
  turnOff: 'Turn off',
  // LOOK370: tick several repositories that do not use the pool, then one Turn on opens the wizard at Review.
  tickTo: (name: string) => `Tick ${name} to turn it on`,
  selected: (n: number) => (n === 0 ? 'Nothing selected' : `${n} selected`),
  turnOnN: (n: number) => (n === 0 ? 'Turn on' : `Turn on ${n}`),
  turnOnReason: 'Tick at least one repository under Not using the pool.',
  accessLink: 'Give crsp access to more repositories',
  accessHint: 'A repository missing here: give the crsp GitHub App access to it.',
} as const;
