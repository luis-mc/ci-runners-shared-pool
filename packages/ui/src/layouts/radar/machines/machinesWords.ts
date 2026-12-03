// The words the Radar machines pages add to the console's own (CRSP508). The prototype's, unchanged.
export const WORDS = {
  /** The name of the map beside a page: where this page sits in the pool. */
  here: 'You are here',
  /** The position of a waiting job in the queue of a machine, as the console's wait text says it. */
  place: 'place',
  /** The name of the list that jumps to the sections of the page. */
  sections: 'Sections',
  /** The last lane of a machine's board: its jobs that have no runner yet. */
  /** The fold that holds the pool size card of each machine. */
  poolSize: 'Change the pool size',
  notOnRunner: 'Not on a runner yet',
  runner: {
    title: 'Runner',
    lead: 'The jobs of one runner, each in its step. Nothing to configure here.',
    health: 'Health, job stats and timeline of this machine',
  },
} as const;
