// LOOK329: the words of the Pool configuration page head and its tab row (listed in design-system next-version content).
export const POOL_WORDS = {
  title: 'Pool',
  lead: 'Where the jobs of your repositories run.',
  tabsLabel: 'Pool sections',
  tabPool: 'Pool',
  tabGithub: 'GitHub App',
  tabImages: 'Images',
  tabSizes: 'Job sizes',
  tabWhere: 'Where jobs run',
  tabHosted: 'GitHub-hosted runners',
  // LOOK428: kept until the AWS place and Other runners by label are ported (it is the only form for them).
  tabCloud: 'Cloud connectors',
  // LOOK447: the Note the GitHub-hosted page starts with while the place is off in Where jobs run.
  hostedOff: 'GitHub-hosted runners are off in Where jobs run, so no job goes to them.',
  openWhere: 'Open Where jobs run',
  // LOOK407 (D743): a place's tab is open only while that place is on in Where jobs run.
  tabOffWhy: (place: string) => `Turn on ${place} in Where jobs run to set it up.`,
  // LOOK416 (D772, D775, D782, D791)
  renameItem: 'Rename the pool',
  automatic:
    'crsp sets the timeout of each job, the order of the queue and the clean-up of each runner by itself, and shows its reason where it matters.',
} as const;
