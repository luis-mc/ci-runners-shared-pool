// LOOK329: the words of the Pool configuration page head and its tab row (listed in design-system next-version content).
export const POOL_WORDS = {
  title: 'Pool',
  lead: 'Where the jobs of your repositories run.',
  tabsLabel: 'Pool sections',
  tabPool: 'Pool',
  tabGithub: 'GitHub App',
  tabImages: 'Images',
  tabWhere: 'Where jobs run',
  tabHosted: 'GitHub-hosted runners',
  tabAws: 'AWS',
  // LOOK407 (D743): a place's tab is open only while that place is on in Where jobs run.
  tabOffWhy: (place: string) => `Turn on ${place} in Where jobs run to set it up.`,
} as const;
