// LOOK430 (D816, LOOK454, UX-61): the words of the machine page's tabs that `runnermodel/words.ts` does not hold. They are in
// docs/design-system/next-version/content.md, "Machine page tabs (LOOK430)". The words of the share, the pause control, the found
// list and Advanced stay in `MACHINE_ONE_WORDS`.
export const MACHINE_TABS_WORDS = {
  label: 'Machine sections',
  overview: 'Overview',
  runners: 'Runners',
  components: 'Components',
  settings: 'Settings',
  about: 'About',
  activity: 'Activity',
  issues: 'Issues',
  /** The Overview's first lines. */
  nowTitle: 'Now',
  nowRunnersNone: 'No persistent runner on this machine.',
  nowRunnersLine: (kept: number, busy: number) =>
    `${kept} persistent ${kept === 1 ? 'runner' : 'runners'}${busy > 0 ? `, ${busy} busy` : ', none busy'}`,
  nowShareTitle: 'Share of this PC for CI',
  nowShareLine: (pct: number) => `${pct}% of this PC is for CI · `,
  nowShareLink: 'Change it in Settings',
  issuesEmpty: (name: string) => `No issue on ${name} or its runners.`,
  eventsTitle: 'Events on this machine',
  eventsEmpty:
    'Nothing has been recorded for this machine yet. It is new: its first events show here.',
  eventsCaption: (name: string) => `Events on ${name}`,
  eventsWhen: 'When',
  eventsWhat: 'What',
  eventsWho: 'Who',
  pausedUntil: (when: string) => `Paused until ${when}.`,
  advDocker: 'Docker disk',
  advDockerAt: 'Compact the Docker disk above',
  advDockerIdle: 'Compact the Docker disk after idle',
  /** The CPU cap while the agent applies it, and when it could not (words of v5 content, Machine policy). */
  capApplying: 'Setting the CPU cap.',
  capFailed: (why?: string) => `The CPU cap was not set. ${why ?? ''}`.trim(),
  shareLimits: 'Jobs at once follow from the share and the sizes of your jobs.',
} as const;
